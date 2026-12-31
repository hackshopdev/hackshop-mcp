// Sticky Calendar - MIT licence, see LICENSE.
// A 1-bit framebuffer in the panel's own layout: 800 x 480, one bit per
// pixel, most significant bit first, 1 = white, 0 = black. No Arduino
// dependencies, so the host tests draw with the same code as the device.
#pragma once
#include <stddef.h>
#include <stdint.h>

struct Glyph {
  uint16_t codepoint;
  uint32_t offset;  // into the font's bitmap
  uint8_t width, height;
  int8_t xOffset, yOffset;  // yOffset is from the baseline, negative = above
  uint8_t advance;
};

struct Font {
  const uint8_t* bitmap;
  const Glyph* glyphs;  // sorted by codepoint
  uint16_t count;
  uint8_t lineHeight;
  uint8_t ascent;
};

enum Color : uint8_t { BLACK = 0, WHITE = 1 };

class Canvas {
 public:
  static const int W = 800, H = 480;
  static const size_t BYTES = W / 8 * H;

  uint8_t buf[BYTES];

  void clear(Color c = WHITE);
  void pixel(int x, int y, Color c);
  bool get(int x, int y) const;  // true = white
  void fillRect(int x, int y, int w, int h, Color c);
  void hline(int x, int y, int w, Color c, int thickness = 1) { fillRect(x, y, w, thickness, c); }
  void vline(int x, int y, int h, Color c, int thickness = 1) { fillRect(x, y, thickness, h, c); }

  // UTF-8 text on a baseline. Returns the advance in pixels.
  int text(const Font& f, int x, int baseline, const char* utf8, Color c = BLACK);
  static int textWidth(const Font& f, const char* utf8, bool largeJapanese = false);
  // Like text(), but cuts the string with an ellipsis to fit maxWidth.
  // The wall title can double just the Japanese bitmap glyphs.
  int textFit(const Font& f, int x, int baseline, int maxWidth, const char* utf8, Color c = BLACK,
              bool largeJapanese = false);
  int textRight(const Font& f, int right, int baseline, const char* utf8, Color c = BLACK) {
    return text(f, right - textWidth(f, utf8), baseline, utf8, c);
  }
  // Word-wrapped paragraph. Returns the baseline after the last line.
  int paragraph(const Font& f, int x, int baseline, int maxWidth, const char* utf8, Color c = BLACK);

  void rotate180();
};

// Decodes one UTF-8 code point and advances *s. Invalid bytes become '?'.
uint32_t nextCodepoint(const char** s);
