// Sticky Calendar - MIT licence, see LICENSE.
// Arduino File/FS operations are templated so the same code can be exercised
// with an in-memory card and transfer on a host.
#pragma once

#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include <strings.h>

namespace feed_cache {

// New files start with the SHA-256 of the complete configured URL. Neither
// this fingerprint nor any part of the URL goes in a filename or diagnostic.
struct Key { uint8_t bytes[32]; };
struct Paths {
  char live[40], temp[40], backup[40];
  explicit Paths(int slot) {
    snprintf(live, sizeof(live), "/sticky-calendar/feed-%d.bin", slot);
    snprintf(temp, sizeof(temp), "/sticky-calendar/feed-%d.tmp", slot);
    snprintf(backup, sizeof(backup), "/sticky-calendar/feed-%d.bak", slot);
  }
};

// Validate framing without storing events or whole lines. In particular,
// a 200 response can be a login page or a calendar cut off inside a VEVENT.
class Envelope {
 public:
  bool feed(const char* bytes, size_t n) {
    for (size_t i = 0; i < n; ++i) {
      const char c = bytes[i];
      if (c == '\r' || c == '\n') {
        if (!endLine()) return false;
      } else {
        if (closed || !c) return false;
        if (c == ':') colon = true;
        if (len < sizeof(line) - 1) line[len++] = c;
      }
    }
    return true;
  }

  bool finish() { return endLine() && closed; }

 private:
  char components[8][32], line[40];
  size_t len = 0, depth = 0;
  bool closed = false, colon = false, foldable = false;

  bool endLine() {
    if (!len) return true;
    line[len] = 0;
    len = 0;
    const bool property = colon;
    colon = false;
    if (line[0] == ' ' || line[0] == '\t') return foldable;
    foldable = false;
    if (!strncasecmp(line, "BEGIN:", 6)) {
      const char* name = line + 6;
      if (!*name || strlen(name) >= sizeof(components[0]) || depth >= 8) return false;
      if ((depth == 0) != (strcmp(name, "VCALENDAR") == 0)) return false;
      strcpy(components[depth++], name);
    } else if (!strncasecmp(line, "END:", 4)) {
      if (!depth || strcmp(components[depth - 1], line + 4)) return false;
      closed = --depth == 0;
    } else {
      if (!depth || !property || line[0] == ':') return false;
      foldable = true;
    }
    return true;
  }
};

// The header has already been read. Treat short reads as a failed transfer,
// even if the bytes seen so far happen to end with END:VCALENDAR.
template <class File, class Sink>
bool stream(File& file, Sink sink) {
  const size_t size = file.size();
  if (size <= sizeof(Key)) return false;
  size_t left = size - sizeof(Key);
  char chunk[512];
  while (left) {
    const size_t n = left < sizeof(chunk) ? left : sizeof(chunk);
    if (file.read((uint8_t*)chunk, n) != n || !sink(chunk, n)) return false;
    left -= n;
  }
  return true;
}

template <class File>
bool valid(File& file, const Key& key) {
  Key stored;
  if (file.read(stored.bytes, sizeof(stored)) != sizeof(stored) || memcmp(&stored, &key, sizeof(key))) return false;
  Envelope check;
  return stream(file, [&](const char* bytes, size_t n) { return check.feed(bytes, n); }) && check.finish();
}

template <class FS>
auto openFeed(FS& fs, int slot, const Key& key) -> decltype(fs.open(static_cast<const char*>(nullptr), static_cast<const char*>(nullptr))) {
  const Paths paths(slot);
  // A reset between renames or a failed rollback can leave only the backup.
  // Never fall through from a different live identity to an older backup.
  auto file = fs.open(fs.exists(paths.live) ? paths.live : paths.backup, "r");
  if (file && (!valid(file, key) || !file.seek(sizeof(Key)))) file.close();
  return file;
}

enum class Save { Committed, Interrupted, Invalid, Storage };

struct Refresh {
  explicit Refresh(int count) : total(count) {}
  const int total;
  int parsed = 0, fresh = 0;

  void loaded(bool committed) { ++parsed; if (committed) ++fresh; }
  bool complete() const { return fresh == total && total > 0; }
  void warning(char* text, size_t cap) const {
    if (complete()) {
      if (cap) text[0] = 0;
    } else if (parsed < total) {
      snprintf(text, cap, "%s \xC2\xB7 %d/%d feeds", fresh ? "Partial" : "Offline", parsed, total);
    } else if (fresh) {
      snprintf(text, cap, "Partial \xC2\xB7 %d/%d fresh", fresh, total);
    } else {
      snprintf(text, cap, "Offline \xC2\xB7 saved copy");
    }
  }
};

template <class FS, class Transfer>
Save save(FS& fs, int slot, const Key& key, int expected, Transfer transfer) {
  const Paths paths(slot);
  auto out = fs.open(paths.temp, "w");
  if (!out) return Save::Storage;
  const auto discard = [&](Save result) {
    fs.remove(paths.temp);
    return result;
  };
  const bool header = out.write(key.bytes, sizeof(key)) == sizeof(key);
  const int received = header ? transfer(out) : -1;
  out.flush();
  const bool error = !header || out.getWriteError();
  out.close();
  if (error) return discard(Save::Storage);
  if (received <= 0 || (expected >= 0 && received != expected)) return discard(Save::Interrupted);

  // Reopen the card file, not the network stream. flush()/close() have no
  // success result on Arduino, so check that the entire payload reached disk.
  auto staged = fs.open(paths.temp, "r");
  const bool entire = staged && staged.size() == sizeof(key) + (size_t)received;
  const bool calendar = entire && valid(staged, key);
  staged.close();
  if (!entire) return discard(Save::Storage);
  if (!calendar) return discard(Save::Invalid);

  // FAT cannot be assumed to replace an existing destination. Keep a
  // recoverable copy until the new file has actually taken its place.
  const bool rotate = fs.exists(paths.live);
  if (rotate) {
    if (fs.exists(paths.backup) && !fs.remove(paths.backup)) return discard(Save::Storage);
    if (!fs.rename(paths.live, paths.backup)) return discard(Save::Storage);
  }
  if (!fs.rename(paths.temp, paths.live)) {
    if (rotate) fs.rename(paths.backup, paths.live);  // openFeed handles a failed restore
    return discard(Save::Storage);
  }
  if (fs.exists(paths.backup)) fs.remove(paths.backup);
  return Save::Committed;
}

}  // namespace feed_cache
