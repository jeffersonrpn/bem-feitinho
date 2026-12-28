// Painel falso: guarda em `painelImagem` o que a tela física mostraria
#pragma once
#include <Adafruit_GFX.h>
#define INITR_144GREENTAB 1
#define ST77XX_SLPOUT 0x11
#define ST77XX_NORON 0x13
#define ST77XX_DISPON 0x29
#define ST77XX_COLMOD 0x3A
#define ST77XX_BLACK 0x0000
#define ST77XX_WHITE 0xffff
#define ST77XX_RED 0xf800
#define ST77XX_GREEN 0x07e0
#define ST77XX_BLUE 0x001f
#define ST77XX_CYAN 0x07ff
#define ST77XX_MAGENTA 0xf81f
#define ST77XX_YELLOW 0xffe0
inline uint16_t painelImagem[128 * 128];
struct Adafruit_ST7735 {
  Adafruit_ST7735(int, int, int) {}
  void initR(int) {}
  void setRotation(int) {}
  void setSPISpeed(uint32_t) {}
  void sendCommand(uint8_t, const uint8_t* = 0, uint8_t = 0) {}
  uint16_t color565(uint8_t r, uint8_t g, uint8_t b) { return (r & 0xf8) << 8 | (g & 0xfc) << 3 | b >> 3; }
  void drawRGBBitmap(int, int y, uint16_t* p, int l, int a) { memcpy(painelImagem + y * 128, p, l * a * 2); }
};
