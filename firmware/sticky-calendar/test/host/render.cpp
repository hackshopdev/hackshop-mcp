// Sticky Calendar - MIT licence, see LICENSE.
// Host render: parses test/host/demo.ics with the firmware's own parser and
// draws it with the firmware's own layout code, then writes 1-bit PNGs.
// This is what the screen should show; it is not a photo of a real Sticky.
//
//   sh test/host/run.sh            (builds, runs the tests, then this)
//   render <demo.ics> <out-dir>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "../../src/caltime.h"
#include "../../src/gfx.h"
#include "../../src/ics.h"
#include "../../src/layout.h"

// --- Minimal PNG writer (stored deflate, no dependencies) ------------------

static uint32_t crcTable[256];
static void initCrc() {
  for (uint32_t n = 0; n < 256; n++) {
    uint32_t c = n;
    for (int k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320u ^ (c >> 1) : c >> 1;
    crcTable[n] = c;
  }
}
static uint32_t crc(const uint8_t* p, size_t n, uint32_t c = 0xFFFFFFFFu) {
  for (size_t i = 0; i < n; i++) c = crcTable[(c ^ p[i]) & 0xFF] ^ (c >> 8);
  return c;
}
static void be32(uint8_t* p, uint32_t v) {
  p[0] = v >> 24; p[1] = v >> 16; p[2] = v >> 8; p[3] = v;
}
static void chunk(FILE* f, const char* type, const uint8_t* data, uint32_t len) {
  uint8_t head[8];
  be32(head, len);
  memcpy(head + 4, type, 4);
  fwrite(head, 1, 8, f);
  if (len) fwrite(data, 1, len, f);
  uint32_t c = crc((const uint8_t*)type, 4);
  c = crc(data, len, c) ^ 0xFFFFFFFFu;
  uint8_t tail[4];
  be32(tail, c);
  fwrite(tail, 1, 4, f);
}

static bool writePng(const char* path, const Canvas& c) {
  const int rowBytes = Canvas::W / 8 + 1;  // filter byte + 100 bytes
  const size_t rawLen = (size_t)rowBytes * Canvas::H;
  uint8_t* raw = (uint8_t*)malloc(rawLen);
  for (int y = 0; y < Canvas::H; y++) {
    raw[y * rowBytes] = 0;
    memcpy(raw + y * rowBytes + 1, c.buf + y * (Canvas::W / 8), Canvas::W / 8);
  }
  // zlib stream of stored blocks.
  const size_t blocks = (rawLen + 65534) / 65535;
  const size_t zLen = 2 + rawLen + blocks * 5 + 4;
  uint8_t* z = (uint8_t*)malloc(zLen);
  size_t o = 0;
  z[o++] = 0x78;
  z[o++] = 0x01;
  uint32_t a = 1, b = 0;
  for (size_t i = 0; i < rawLen; i++) {
    a = (a + raw[i]) % 65521;
    b = (b + a) % 65521;
  }
  for (size_t off = 0; off < rawLen; off += 65535) {
    const uint16_t n = (uint16_t)(rawLen - off < 65535 ? rawLen - off : 65535);
    z[o++] = off + n >= rawLen ? 1 : 0;
    z[o++] = n & 0xFF;
    z[o++] = n >> 8;
    z[o++] = ~n & 0xFF;
    z[o++] = (~n >> 8) & 0xFF;
    memcpy(z + o, raw + off, n);
    o += n;
  }
  be32(z + o, (b << 16) | a);
  o += 4;

  FILE* f = fopen(path, "wb");
  if (!f) return false;
  static const uint8_t sig[8] = {0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n'};
  fwrite(sig, 1, 8, f);
  uint8_t ihdr[13];
  be32(ihdr, Canvas::W);
  be32(ihdr + 4, Canvas::H);
  ihdr[8] = 1;   // bit depth
  ihdr[9] = 0;   // greyscale: 0 = black, 1 = white, same as the framebuffer
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  chunk(f, "IHDR", ihdr, 13);
  chunk(f, "IDAT", z, (uint32_t)o);
  chunk(f, "IEND", nullptr, 0);
  fclose(f);
  free(raw);
  free(z);
  return true;
}

// --- Render ------------------------------------------------------------------

static char* readFile(const char* path, size_t* len) {
  FILE* f = fopen(path, "rb");
  if (!f) return nullptr;
  fseek(f, 0, SEEK_END);
  *len = (size_t)ftell(f);
  fseek(f, 0, SEEK_SET);
  char* data = (char*)malloc(*len + 1);
  *len = fread(data, 1, *len, f);
  data[*len] = 0;
  fclose(f);
  return data;
}

int main(int argc, char** argv) {
  if (argc < 3) {
    fprintf(stderr, "usage: %s demo.ics out-dir [tokyo]\n", argv[0]);
    return 2;
  }
  initCrc();
  size_t len;
  char* ics = readFile(argv[1], &len);
  if (!ics) {
    fprintf(stderr, "cannot read %s\n", argv[1]);
    return 1;
  }

  // A fixed moment so the picture never changes: Monday 11 January 2027,
  // 7:30 am in the selected zone.
  const bool tokyo = argc > 3 && !strcmp(argv[3], "tokyo");
  View v;
  v.title = tokyo ? "家族の予定" : "Family calendar";
  v.clock24 = tokyo;
  v.japanese = tokyo;
  resolveTimeZone(tokyo ? "Asia/Tokyo" : "America/Los_Angeles", &v.zone);
  v.today = daysFromCivil(2027, 1, 11);
  v.now = localToUtc(v.zone, v.today * 86400 + 7 * 3600 + 30 * 60);
  v.days = 4;
  v.updated = v.now;
  v.nextUpdate = v.now + 30 * 60;
  v.battery = 82;

  static Event events[96];
  IcsParser parser(v.zone, v.today, v.days, events, 96);
  parser.beginCalendar(0);
  for (size_t i = 0; i < len; i += 512) parser.feed(ics + i, len - i < 512 ? len - i : 512);
  parser.finish();
  v.events = events;
  v.count = parser.count();
  printf("%s: %d VEVENTs, %d occurrences in the window\n", argv[1], parser.stats().vevents, parser.count());

  static Canvas canvas;
  char path[512];
  renderCalendar(canvas, v);
  snprintf(path, sizeof(path), "%s/host-render%s.png", argv[2], tokyo ? "-ja" : "");
  if (!writePng(path, canvas)) return 1;
  printf("wrote %s\n", path);

  if (tokyo) {
    free(ics);
    return 0;
  }
  View e = v;
  e.updated = 0;
  e.battery = 82;
  renderMessage(canvas, e, "Can't find the Wi-Fi network",
                "No network called \"Home Wi-Fi\" is in range. The Sticky only joins 2.4 GHz networks. Check "
                "wifi_ssid in sticky-calendar/config.txt on the microSD card, then press any button to try again.");
  snprintf(path, sizeof(path), "%s/host-render-error.png", argv[2]);
  if (!writePng(path, canvas)) return 1;
  printf("wrote %s\n", path);
  free(ics);
  return 0;
}
