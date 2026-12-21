// Sticky Calendar - MIT licence, see LICENSE.
#include "gfx.h"

#include <string.h>

void Canvas::clear(Color c) { memset(buf, c == WHITE ? 0xFF : 0x00, BYTES); }

void Canvas::pixel(int x, int y, Color c) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  uint8_t& b = buf[y * (W / 8) + x / 8];
  const uint8_t bit = 0x80 >> (x & 7);
  if (c == WHITE) b |= bit;
  else b &= ~bit;
}

bool Canvas::get(int x, int y) const { return buf[y * (W / 8) + x / 8] & (0x80 >> (x & 7)); }

void Canvas::fillRect(int x, int y, int w, int h, Color c) {
  if (x < 0) { w += x; x = 0; }
  if (y < 0) { h += y; y = 0; }
  if (x + w > W) w = W - x;
  if (y + h > H) h = H - y;
  for (int yy = y; yy < y + h; yy++)
    for (int xx = x; xx < x + w; xx++) pixel(xx, yy, c);
}

uint32_t nextCodepoint(const char** s) {
  const uint8_t* p = (const uint8_t*)*s;
  uint32_t cp = p[0];
  int extra = 0;
  if (cp < 0x80) extra = 0;
  else if ((cp & 0xE0) == 0xC0) { cp &= 0x1F; extra = 1; }
  else if ((cp & 0xF0) == 0xE0) { cp &= 0x0F; extra = 2; }
  else if ((cp & 0xF8) == 0xF0) { cp &= 0x07; extra = 3; }
  else { *s += 1; return '?'; }
  for (int i = 1; i <= extra; i++) {
    if ((p[i] & 0xC0) != 0x80) { *s += i; return '?'; }
    cp = (cp << 6) | (p[i] & 0x3F);
  }
  *s += 1 + extra;
  return cp;
}

static const Glyph* findGlyph(const Font& f, uint32_t cp) {
  int lo = 0, hi = f.count - 1;
  while (lo <= hi) {
    const int mid = (lo + hi) / 2;
    if (f.glyphs[mid].codepoint == cp) return &f.glyphs[mid];
    if (f.glyphs[mid].codepoint < cp) lo = mid + 1;
    else hi = mid - 1;
  }
  return nullptr;
}

static const Glyph* glyphOrFallback(const Font& f, uint32_t cp) {
  if (cp == 0xA0) cp = ' ';
  const Glyph* g = findGlyph(f, cp);
  return g ? g : findGlyph(f, '?');
}

int Canvas::textWidth(const Font& f, const char* s) {
  int w = 0;
  while (*s) {
    const Glyph* g = glyphOrFallback(f, nextCodepoint(&s));
    if (g) w += g->advance;
  }
  return w;
}

int Canvas::text(const Font& f, int x, int baseline, const char* s, Color c) {
  const int start = x;
  while (*s) {
    const Glyph* g = glyphOrFallback(f, nextCodepoint(&s));
    if (!g) continue;
    const uint8_t* bits = f.bitmap + g->offset;
    for (int i = 0; i < g->width * g->height; i++) {
      if (bits[i / 8] & (0x80 >> (i % 8)))
        pixel(x + g->xOffset + i % g->width, baseline + g->yOffset + i / g->width, c);
    }
    x += g->advance;
  }
  return x - start;
}

int Canvas::textFit(const Font& f, int x, int baseline, int maxWidth, const char* s, Color c) {
  if (textWidth(f, s) <= maxWidth) return text(f, x, baseline, s, c);
  const char* ellipsis = "\xE2\x80\xA6";
  const int room = maxWidth - textWidth(f, ellipsis);
  char cut[160];
  size_t n = 0;
  const char* p = s;
  while (*p) {
    const char* before = p;
    nextCodepoint(&p);
    const size_t len = p - before;
    if (n + len >= sizeof(cut)) break;
    memcpy(cut + n, before, len);
    cut[n + len] = 0;
    if (textWidth(f, cut) > room) break;
    n += len;
  }
  while (n > 0 && cut[n - 1] == ' ') n--;
  cut[n] = 0;
  int w = text(f, x, baseline, cut, c);
  return w + text(f, x + w, baseline, ellipsis, c);
}

int Canvas::paragraph(const Font& f, int x, int baseline, int maxWidth, const char* s, Color c) {
  char line[200];
  size_t n = 0;
  while (*s) {
    // Take the next word, including its trailing space.
    const char* end = s;
    while (*end && *end != ' ') end++;
    while (*end == ' ') end++;
    const size_t len = end - s;
    char trial[200];
    if (n + len >= sizeof(trial)) break;
    memcpy(trial, line, n);
    memcpy(trial + n, s, len);
    trial[n + len] = 0;
    if (n > 0 && textWidth(f, trial) > maxWidth) {
      line[n] = 0;
      text(f, x, baseline, line, c);
      baseline += f.lineHeight;
      n = 0;
      continue;  // retry the word on a fresh line
    }
    memcpy(line, trial, n + len + 1);
    n += len;
    s = end;
  }
  if (n) {
    line[n] = 0;
    text(f, x, baseline, line, c);
    baseline += f.lineHeight;
  }
  return baseline;
}

static uint8_t reverseBits(uint8_t b) {
  b = (b & 0xF0) >> 4 | (b & 0x0F) << 4;
  b = (b & 0xCC) >> 2 | (b & 0x33) << 2;
  return (b & 0xAA) >> 1 | (b & 0x55) << 1;
}

void Canvas::rotate180() {
  for (size_t i = 0, j = BYTES - 1; i < j; i++, j--) {
    const uint8_t a = reverseBits(buf[i]);
    buf[i] = reverseBits(buf[j]);
    buf[j] = a;
  }
}
