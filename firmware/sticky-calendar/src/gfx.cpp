// Sticky Calendar - MIT licence, see LICENSE.
#include "gfx.h"

#include <string.h>

#include "japanese-font.h"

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

// Advance over a kana and its combining voicing mark as a unit. Keep the
// UTF-8 decoder independent of font selection and general Unicode shaping.
static uint32_t nextSymbol(const char** s) {
  const uint32_t cp = nextCodepoint(s);
  if (cp < 0x3041 || cp > 0x30FF || (uint8_t)**s != 0xE3) return cp;
  const char* after = *s;
  const uint32_t mark = nextCodepoint(&after);
  if (mark == 0x3099 || mark == 0x309A) {
    for (const auto& pair : JP_COMPOSE) {
      if (pair[0] == cp && pair[1] == mark) {
        *s = after;
        return pair[2];
      }
    }
  }
  return cp;
}

template <size_t N, size_t Bytes>
static const uint8_t* japaneseBitmap(uint32_t cp, const uint16_t (&codes)[N], const uint8_t (&bits)[N][Bytes]) {
  if (cp < codes[0] || cp > codes[N - 1]) return nullptr;
  size_t lo = 0, hi = N;
  while (lo < hi) {
    const size_t mid = (lo + hi) / 2;
    if (codes[mid] == cp) return bits[mid];
    if (codes[mid] < cp) lo = mid + 1;
    else hi = mid;
  }
  return nullptr;
}

// Share one fixed-size Japanese font across all Geist sizes and weights.
// The upstream bitmap baseline is 14 pixels from the top, with 2 below.
struct ResolvedGlyph {
  const Glyph* metrics;
  const uint8_t* bits;
  int scale;
  int advance() const { return metrics ? scale * metrics->advance : 0; }
};

static ResolvedGlyph glyphOrFallback(const Font& f, uint32_t cp, bool largeJapanese) {
  if (cp == 0xA0) cp = ' ';
  const Glyph* g = findGlyph(f, cp);
  if (!g) {
    static const Glyph wide = {0, 0, 16, 16, 0, -14, 16};
    static const Glyph narrow = {0, 0, 8, 16, 0, -14, 8};
    const int scale = largeJapanese ? 2 : 1;
    if (const uint8_t* bits = japaneseBitmap(cp, JP_WIDE_CODES, JP_WIDE_BITS)) return {&wide, bits, scale};
    if (const uint8_t* bits = japaneseBitmap(cp, JP_NARROW_CODES, JP_NARROW_BITS)) return {&narrow, bits, scale};
    g = findGlyph(f, '?');
  }
  return {g, g ? f.bitmap + g->offset : nullptr, 1};
}

int Canvas::textWidth(const Font& f, const char* s, bool largeJapanese) {
  int w = 0;
  while (*s) w += glyphOrFallback(f, nextSymbol(&s), largeJapanese).advance();
  return w;
}

static int drawText(Canvas& canvas, const Font& f, int x, int baseline, const char* s, const char* end, Color c,
                    bool largeJapanese = false) {
  const int start = x;
  while (s != end && *s) {
    const ResolvedGlyph glyph = glyphOrFallback(f, nextSymbol(&s), largeJapanese);
    const Glyph* g = glyph.metrics;
    if (!g) continue;
    for (int i = 0; i < g->width * g->height; i++) {
      if (!(glyph.bits[i / 8] & (0x80 >> (i % 8)))) continue;
      const int px = x + (g->xOffset + i % g->width) * glyph.scale;
      const int py = baseline + (g->yOffset + i / g->width) * glyph.scale;
      if (glyph.scale == 2) canvas.fillRect(px, py, 2, 2, c);
      else canvas.pixel(px, py, c);
    }
    x += glyph.advance();
  }
  return x - start;
}

int Canvas::text(const Font& f, int x, int baseline, const char* s, Color c) {
  return drawText(*this, f, x, baseline, s, nullptr, c);
}

int Canvas::textFit(const Font& f, int x, int baseline, int maxWidth, const char* s, Color c, bool largeJapanese) {
  if (textWidth(f, s, largeJapanese) <= maxWidth)
    return drawText(*this, f, x, baseline, s, nullptr, c, largeJapanese);
  const char* ellipsis = "\xE2\x80\xA6";
  int room = maxWidth - textWidth(f, ellipsis);
  if (room < 0) return 0;
  const char* p = s;
  const char* end = s;
  while (*p) {
    const uint32_t cp = nextSymbol(&p);
    room -= glyphOrFallback(f, cp, largeJapanese).advance();
    if (room < 0) break;
    if (cp != ' ' && cp != 0x3000) end = p;
  }
  const int w = drawText(*this, f, x, baseline, s, end, c, largeJapanese);
  return w + text(f, x + w, baseline, ellipsis, c);
}

int Canvas::paragraph(const Font& f, int x, int baseline, int maxWidth, const char* s, Color c) {
  char line[200];
  size_t n = 0;
  while (*s) {
    // Japanese text usually has no spaces. Allow breaks between symbols,
    // keeping Latin words and composed kana intact.
    const char* end = s;
    while (*end && *end != ' ') {
      const char* next = end;
      if (nextSymbol(&next) >= 0x3000) {
        if (end == s) end = next;
        break;
      }
      end = next;
    }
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
