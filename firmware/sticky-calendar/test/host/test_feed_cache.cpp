// Sticky Calendar - MIT licence, see LICENSE.
// All data, transfers, short writes and FAT-style renames stay in memory.
#include <algorithm>
#include <cstdio>
#include <cstring>
#include <map>
#include <string>

#include "../../src/feed_cache.h"

using namespace feed_cache;
using std::string;

static int checks = 0, failures = 0;
#define CHECK(condition) do { ++checks; if (!(condition)) { \
  ++failures; printf("FAIL %d: %s\n", __LINE__, #condition); } } while (0)

struct MemoryFS {
  std::map<string, string> files;
  string failOpen, failRemove;
  bool failWrite = false, shortHeader = false, truncateOnClose = false, shortRead = false;
  unsigned renameFailures = 0, renameCalls = 0;

  struct File {
    MemoryFS* fs;
    string* data;
    bool writing;
    size_t cursor = 0;
    explicit operator bool() const { return data != nullptr; }
    size_t size() const { return data->size(); }
    bool seek(size_t pos) { cursor = pos; return pos <= size(); }
    size_t read(uint8_t* out, size_t n) {
      n = std::min(n, size() - cursor);
      if (fs->shortRead && cursor) return 0;
      memcpy(out, data->data() + cursor, n);
      cursor += n;
      return n;
    }
    size_t write(const uint8_t* buf, size_t n) {
      if (fs->shortHeader && data->empty()) return 0;
      data->append(reinterpret_cast<const char*>(buf), n);
      return n;
    }
    int getWriteError() const { return fs->failWrite; }
    void flush() {}
    void close() {
      if (data && writing && fs->truncateOnClose && !data->empty()) data->pop_back();
      data = nullptr;
    }
  };
  bool exists(const char* name) const { return files.count(name) != 0; }
  File open(const char* name, const char* mode) {
    const bool writing = mode[0] == 'w';
    if (name == failOpen || (!writing && !exists(name))) return {this, nullptr, false};
    if (writing) files[name].clear();
    return {this, &files[name], writing};
  }
  bool remove(const char* name) { return name != failRemove && files.erase(name); }
  bool rename(const char* src, const char* dst) {
    ++renameCalls;
    if ((renameFailures & (1u << (renameCalls - 1))) || !exists(src) || exists(dst)) return false;
    files[dst] = files[src];
    files.erase(src);
    return true;
  }
};

// Synthetic 32-byte identities differ only at the last byte.
static Key first = {}, second = {};
static const string header = "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Test//EN\r\n";
static const string endLine = "END:VCALENDAR\r\n";
static const string oldFeed = header + "BEGIN:VEVENT\r\nSUMMARY:Previous\r\nEND:VEVENT\r\n" + endLine;
static const string newFeed = header + "BEGIN:VEVENT\r\nSUMMARY:Changed\r\nEND:VEVENT\r\n" + endLine;

static Save put(MemoryFS& fs, const Key& key, const string& content, int expected = -1, bool broken = false) {
  fs.renameCalls = 0;
  return save(fs, 0, key, expected, [&](MemoryFS::File& file) {
    for (size_t i = 0; i < content.size(); i += 7) {
      file.write(reinterpret_cast<const uint8_t*>(content.data() + i), std::min<size_t>(7, content.size() - i));
    }
    return broken ? -1 : static_cast<int>(content.size());
  });
}

static string get(MemoryFS& fs, const Key& key, int index = 0) {
  string result;
  auto f = openFeed(fs, index, key);
  if (f) {
    CHECK(stream(f, [&](const char* data, size_t n) { result.append(data, n); return true; }));
    f.close();
  }
  return result;
}

int main() {
  second.bytes[31] = 1;
  MemoryFS fs;
  const Paths paths(0);
  fs.files["/sticky-calendar/cache-0.ics"] = oldFeed;
  CHECK(get(fs, first).empty());  // legacy files have no identity
  CHECK(put(fs, first, oldFeed, oldFeed.size()) == Save::Committed);
  CHECK(get(fs, first) == oldFeed);
  CHECK(get(fs, second).empty());  // same index after changing or removing the first feed
  CHECK(get(fs, first, 1).empty());
  CHECK(put(fs, second, "<html>sign in</html>") == Save::Invalid);
  CHECK(get(fs, second).empty());
  CHECK(get(fs, first) == oldFeed);
  CHECK(!fs.exists(paths.temp));

  for (const string& bad : {
        header, header + "BEGIN:VEVENT\r\nSUMMARY:Partial", header + "BEGIN:VEVENT\n" + endLine,
        header + "BEGIN:VEVENT\nEND:VTODO\n" + endLine, header + "not an event\n" + endLine,
        header + "BEGIN:VCALENDAR\n" + endLine + endLine, oldFeed + "error", "<html>\n" + oldFeed,
        header + "SUMMARY:" + string(1, '\0') + "\n" + endLine,
      }) {
    CHECK(put(fs, first, bad) == Save::Invalid);
    CHECK(get(fs, first) == oldFeed);
  }
  CHECK(put(fs, first, newFeed, newFeed.size() + 1) == Save::Interrupted);
  CHECK(put(fs, first, newFeed, -1, true) == Save::Interrupted);
  CHECK(put(fs, first, "") != Save::Committed);
  CHECK(get(fs, first) == oldFeed);

  for (int failure = 0; failure < 8; ++failure) {
    MemoryFS broken = fs;
    if (failure == 0) broken.failOpen = paths.temp;
    if (failure == 1) broken.shortHeader = true;
    if (failure == 2) broken.failWrite = true;
    if (failure == 3) broken.truncateOnClose = true;
    if (failure == 4) broken.shortRead = true;
    if (failure == 5) broken.renameFailures = 1;  // live -> backup
    if (failure == 6) broken.renameFailures = 2;  // temp -> live
    if (failure == 7) broken.renameFailures = 6;  // publish and rollback both fail
    CHECK(put(broken, first, newFeed) != Save::Committed);
    broken.shortRead = false;
    CHECK(get(broken, first) == oldFeed);
    CHECK(get(broken, second).empty());
    CHECK(!broken.exists(paths.temp));
    if (failure == 7) {
      broken.renameFailures = 0;
      CHECK(put(broken, first, newFeed) == Save::Committed);
      CHECK(get(broken, first) == newFeed);
    }
  }

  fs.files[paths.backup] = fs.files[paths.live];
  fs.failRemove = paths.backup;
  CHECK(put(fs, first, newFeed) != Save::Committed);
  CHECK(get(fs, first) == oldFeed);
  fs.failRemove.clear();
  const string nested = header + "BEGIN:VEVENT\nDESCRIPTION:" + string(10000, 'x') +
    "\n continuation\nBEGIN:VALARM\nACTION:DISPLAY\nEND:VALARM\nEND:VEVENT\nEND:VCALENDAR";
  CHECK(put(fs, second, nested) == Save::Committed);
  CHECK(get(fs, second) == nested);
  CHECK(get(fs, first).empty());
  CHECK(put(fs, second, header + endLine) == Save::Committed);  // legitimately empty
  fs.files[paths.live].resize(sizeof(Key) + 18);
  CHECK(get(fs, second).empty());

  // A committed download counts as fresh only after it has been read too.
  Refresh refresh(3);
  char warning[64] = {};
  CHECK(!refresh.complete());
  refresh.loaded(false);
  refresh.warning(warning, sizeof(warning));
  CHECK(strstr(warning, "Offline") && strstr(warning, "1/3"));
  refresh.loaded(true);
  refresh.warning(warning, sizeof(warning));
  CHECK(!refresh.complete() && strstr(warning, "Partial") && strstr(warning, "2/3"));
  refresh.loaded(true);
  refresh.warning(warning, sizeof(warning));
  CHECK(!refresh.complete() && strstr(warning, "2/3 fresh"));
  Refresh offline(1);
  offline.loaded(false);
  offline.warning(warning, sizeof(warning));
  CHECK(!offline.complete() && strstr(warning, "Offline"));
  Refresh all(2);
  all.loaded(true);
  CHECK(!all.complete());
  all.loaded(true);
  all.warning(warning, sizeof(warning));
  CHECK(all.complete() && !warning[0]);

  printf("Feed cache: %d checks, %d failed\n", checks, failures);
  return failures ? 1 : 0;
}
