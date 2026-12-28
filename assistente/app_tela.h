#pragma once
#include "ui.h"

// Teste de tela
void telaTeste() {
  const int L = tft.width(), A = tft.height();
  tft.fillScreen(ST77XX_BLACK);
  // Barras: branco, amarelo, ciano, verde, magenta, vermelho, azul
  uint16_t cores[7] = {ST77XX_WHITE, ST77XX_YELLOW, ST77XX_CYAN, ST77XX_GREEN,
                       ST77XX_MAGENTA, ST77XX_RED, ST77XX_BLUE};
  for (int i = 0; i < 7; i++) {
    int x0 = i * L / 7, x1 = (i + 1) * L / 7;
    tft.fillRect(x0, 0, x1 - x0, 96, cores[i]);
  }
  // Escala de cinza
  for (int i = 0; i < 8; i++) {
    int v = i * 255 / 7;
    tft.fillRect(i * L / 8, 96, L / 8, A - 96, painelSt.color565(v, v, v));
  }
  // Cruz central (contorno preto para aparecer sobre qualquer cor)
  int cx = L / 2, cy = A / 2;
  tft.fillRect(cx - 11, cy - 1, 23, 3, ST77XX_BLACK);
  tft.fillRect(cx - 1, cy - 11, 3, 23, ST77XX_BLACK);
  tft.drawFastHLine(cx - 10, cy, 21, ST77XX_WHITE);
  tft.drawFastVLine(cx, cy - 10, 21, ST77XX_WHITE);
  // Limites: linha vermelha no pixel mais externo, branca logo dentro
  tft.drawRect(0, 0, L, A, ST77XX_RED);
  tft.drawRect(1, 1, L - 2, A - 2, ST77XX_WHITE);
}
