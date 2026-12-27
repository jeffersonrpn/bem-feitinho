#pragma once
#include <SPI.h>
#include <Adafruit_GFX.h>
#include <Adafruit_ST7735.h>

Adafruit_ST7735 tft(5, 16, 17);  // CS, DC, RES
enum Botao { DIREITA, CONFIRMAR, VOLTAR, ESQUERDA, NENHUM };  // K1..K4
struct Evento { Botao b; bool longo; };

void centralizado(const char* s, int cx, int y) {
  tft.setCursor(cx - (int)strlen(s) * 3, y);
  tft.print(s);
}
void rodape(const char* k4, const char* k3, const char* k2, const char* k1) {
  tft.fillRect(0, 113, 128, 15, ST77XX_BLACK);
  tft.drawFastHLine(0, 113, 128, ST77XX_BLUE);
  tft.setTextColor(ST77XX_WHITE);
  centralizado(k4, 16, 118); centralizado(k3, 48, 118);
  centralizado(k2, 80, 118); centralizado(k1, 112, 118);
}
void titulo(const char* s) {
  tft.fillScreen(ST77XX_BLACK);
  tft.setTextColor(ST77XX_CYAN);
  centralizado(s, 64, 3);
  tft.setTextColor(ST77XX_WHITE);
}
// Lista vertical com rolagem (5 linhas visíveis)
void lista(const char* nome, const String* itens, int n, int sel) {
  titulo(nome);
  int ini = sel < 5 ? 0 : sel - 4;
  for (int i = ini; i < n && i < ini + 5; i++) {
    int y = 16 + (i - ini) * 19;
    if (i == sel) tft.fillRect(0, y, 128, 17, ST77XX_BLUE);
    tft.setCursor(4, y + 5);
    tft.print(itens[i].substring(0, 20));
  }
  rodape("^", "VOLTA", "OK", "v");
}
