#pragma once
#include "ui.h"

// Ícones do menu (centro cx, cy)
void iconeAjustes(int cx, int cy) {
  for (int i = 0; i < 8; i++) {
    float a = i * PI / 4;
    tft.fillCircle(cx + cos(a) * 17, cy + sin(a) * 17, 5, ST77XX_WHITE);
  }
  tft.fillCircle(cx, cy, 16, ST77XX_WHITE);
  tft.fillCircle(cx, cy, 7, ST77XX_BLACK);
}
void iconeMonstro(int cx, int cy) {
  tft.fillTriangle(cx - 18, cy - 8, cx - 15, cy - 24, cx - 5, cy - 16, ST77XX_GREEN);
  tft.fillTriangle(cx + 18, cy - 8, cx + 15, cy - 24, cx + 5, cy - 16, ST77XX_GREEN);
  tft.fillRoundRect(cx - 20, cy - 18, 40, 38, 14, ST77XX_GREEN);
  tft.fillCircle(cx - 8, cy - 4, 5, ST77XX_WHITE);
  tft.fillCircle(cx + 8, cy - 4, 5, ST77XX_WHITE);
  tft.fillCircle(cx - 8, cy - 3, 2, ST77XX_BLACK);
  tft.fillCircle(cx + 8, cy - 3, 2, ST77XX_BLACK);
  tft.drawFastHLine(cx - 7, cy + 9, 14, ST77XX_BLACK);
}
void iconeNotas(int cx, int cy) {
  tft.fillRoundRect(cx - 17, cy - 22, 34, 44, 4, ST77XX_YELLOW);
  for (int y = -12; y <= 12; y += 8)
    tft.drawFastHLine(cx - 11, cy + y, 22, ST77XX_BLACK);
}
void iconeRelogio(int cx, int cy) {
  tft.fillCircle(cx, cy, 22, ST77XX_CYAN);
  tft.fillCircle(cx, cy, 18, ST77XX_BLACK);
  tft.drawLine(cx, cy, cx, cy - 13, ST77XX_WHITE);
  tft.drawLine(cx, cy, cx + 9, cy, ST77XX_WHITE);
}

void iconeTela(int cx, int cy) {
  uint16_t c[5] = {ST77XX_WHITE, ST77XX_YELLOW, ST77XX_GREEN, ST77XX_RED, ST77XX_BLUE};
  for (int i = 0; i < 5; i++) tft.fillRect(cx - 20 + i * 8, cy - 18, 8, 36, c[i]);
}
void iconeCronometro(int cx, int cy) {
  tft.fillRect(cx - 4, cy - 26, 8, 6, ST77XX_WHITE);
  tft.fillCircle(cx, cy + 2, 21, ST77XX_WHITE);
  tft.fillCircle(cx, cy + 2, 17, ST77XX_BLACK);
  tft.drawLine(cx, cy + 2, cx + 8, cy - 8, ST77XX_YELLOW);
  tft.fillCircle(cx, cy + 2, 2, ST77XX_YELLOW);
}
void iconeSite(int cx, int cy) {
  tft.drawCircle(cx, cy, 21, ST77XX_CYAN);
  tft.drawCircle(cx, cy, 20, ST77XX_CYAN);
  tft.drawRoundRect(cx - 9, cy - 21, 19, 43, 9, ST77XX_CYAN);
  tft.drawFastVLine(cx, cy - 20, 41, ST77XX_CYAN);
  tft.drawFastHLine(cx - 20, cy, 41, ST77XX_CYAN);
}
