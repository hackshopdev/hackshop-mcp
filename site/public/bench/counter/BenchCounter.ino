// M5Stack StopWatch C152. Arduino board: M5StopWatch. Requires M5Unified and M5GFX.
// A counts one item; B undoes one. A fresh boot starts a new batch.
#include <M5Unified.h>

int tally = 0;

void drawTally() {
  auto& screen = M5.Display;
  const int centerX = screen.width() / 2;
  const int centerY = screen.height() / 2;
  screen.fillScreen(TFT_BLACK);
  screen.setTextDatum(lgfx::textdatum_t::middle_center);
  for (int mark = 0; mark < 60; ++mark) {
    const float angle = (mark * 6 - 90) * DEG_TO_RAD;
    const int outer = min(centerX, centerY) - 12;
    const int inner = outer - (mark % 5 == 0 ? 12 : 4);
    screen.drawLine(centerX + inner * cosf(angle), centerY + inner * sinf(angle),
                    centerX + outer * cosf(angle), centerY + outer * sinf(angle),
                    mark % 5 == 0 ? TFT_CYAN : TFT_DARKGREY);
  }
  screen.setTextColor(TFT_CYAN, TFT_BLACK);
  screen.setTextSize(3);
  screen.drawString("T A L L Y", centerX, centerY - 85);
  screen.setTextColor(TFT_WHITE, TFT_BLACK);
  screen.setTextSize(8);
  screen.drawString(String(tally), centerX, centerY);
  screen.setTextSize(2);
  screen.drawString("A +1     B -1", centerX, centerY + 85);
}

void setup() {
  auto config = M5.config();
  M5.begin(config);
  drawTally();
}

void loop() {
  M5.update();
  const bool up = M5.BtnA.wasPressed();
  const bool down = M5.BtnB.wasPressed();
  if (up != down) {
    const int next = constrain(tally + (up ? 1 : -1), 0, 9999);
    if (next != tally) {
      tally = next;
      drawTally();
    }
  }
  delay(5);
}
