#pragma once
#include <SPI.h>
#include <Adafruit_GFX.h>
#include <Adafruit_ST7735.h>
#include "desenhos.h"

// Tudo é desenhado em `tft`, na memória. `mostrar()` envia ao painel só as linhas
// que mudaram, para a animação não piscar.
Adafruit_ST7735 painelSt(5, 16, 17);  // CS, DC, RES
GFXcanvas16 tft(128, 128);
enum Botao { DIREITA, CONFIRMAR, VOLTAR, ESQUERDA, NENHUM, ACORDAR };  // K1..K4; ACORDAR = toque com a tela apagada
struct Evento { Botao b; bool longo; };

constexpr uint16_t cor(uint8_t r, uint8_t g, uint8_t b) { return (r >> 3) << 11 | (g >> 2) << 5 | b >> 3; }
const uint16_t TINTA = cor(0x2c, 0x18, 0x3c), PAPEL = cor(0xff, 0xfa, 0xf2), CREME = cor(0xfd, 0xf0, 0xda),
               CHAO = cor(0xfd, 0xc7, 0x85), MADEIRA = cor(0xb8, 0x6c, 0x48), TAPETE = cor(0xbc, 0xd8, 0x7c),
               BORDA_TAPETE = cor(0x5c, 0xa4, 0x80), AMARELO = cor(0xfd, 0xce, 0x4a), FEIXE = cor(0xb0, 0xe2, 0xfa),
               AZUL = cor(0x1c, 0x6c, 0xc4), VERDE = cor(0x20, 0x78, 0x38), VERMELHO = cor(0xc0, 0x28, 0x40),
               AMBAR = cor(0xa0, 0x54, 0x00), ROXO = cor(0x70, 0x50, 0xc0);

// O ST7735 aceita até 15 MHz na escrita. O padrão da biblioteca é 32 MHz, e com a
// animação contínua um erro no fio pode deixar o painel parado.
const uint32_t PAINEL_HZ = 15000000;
void painelIniciar() {
  painelSt.initR(INITR_144GREENTAB);
  painelSt.setSPISpeed(PAINEL_HZ);
  painelSt.setRotation(3);
}
// Repete os comandos básicos, sem apagar a imagem, para o painel se recuperar sozinho
void painelReanimar() {
  uint8_t cor16 = 0x05;
  painelSt.sendCommand(ST77XX_SLPOUT);
  delay(5);
  painelSt.sendCommand(ST77XX_COLMOD, &cor16, 1);
  painelSt.setRotation(3);
  painelSt.sendCommand(ST77XX_NORON);
  painelSt.sendCommand(ST77XX_DISPON);
}

const int TFT_BLK = 4;             // luz da tela
volatile bool telaApagada = false;  // standby; a tarefa dos botões também lê

void mostrar(bool tudo = false) {
  if (telaApagada) return;
  static uint32_t antes[128];
  static unsigned long reanimado = 0;
  bool primeira = tudo || millis() - reanimado > 3000 || reanimado == 0;
  if (primeira) { painelReanimar(); reanimado = millis(); }
  uint16_t* p = tft.getBuffer();
  int ini = -1;
  for (int y = 0; y <= 128; y++) {
    bool mudou = false;
    if (y < 128) {
      uint32_t h = 2166136261u;
      for (int x = 0; x < 128; x++) h = (h ^ p[y * 128 + x]) * 16777619u;
      mudou = primeira || h != antes[y];
      antes[y] = h;
    }
    if (mudou && ini < 0) ini = y;
    if (!mudou && ini >= 0) { painelSt.drawRGBBitmap(0, ini, p + ini * 128, 128, y - ini); ini = -1; }
  }
}

// Os apps continuam desenhando em `tft` com a tela apagada, então a imagem já está atual ao acender
void telaApagar() {
  telaApagada = true;
  digitalWrite(TFT_BLK, LOW);
}
void telaAcender() {
  if (!telaApagada) return;
  telaApagada = false;
  mostrar(true);  // a imagem antes da luz, para a tela velha não aparecer
  digitalWrite(TFT_BLK, HIGH);
}

// ---------- Desenhos de desenhos.h ----------
void desenho(const uint8_t* d, int x, int y, int l, int a, const uint16_t* paleta = PALETA, bool transparente = true) {
  uint16_t* tela = tft.getBuffer();
  for (int j = 0; j < a; j++)
    for (int i = 0; i < l; i++) {
      uint8_t v = d[(j * l + i) / 2];
      v = i % 2 ? v & 15 : v >> 4;
      int px = x + i, py = y + j;
      if ((v || !transparente) && px >= 0 && px < 128 && py >= 0 && py < 128) tela[py * 128 + px] = paleta[v];
    }
}
void gato(const uint8_t* quadro, int x, int y, int altura = GATO_A) { desenho(quadro, x, y, GATO_L, altura); }

// ---------- Peças das telas ----------
void centralizado(const char* s, int cx, int y) {
  tft.setCursor(cx - (int)strlen(s) * 3, y);
  tft.print(s);
}
// Títulos: aceita \x88 (ê), com um circunflexo mais legível que o da fonte
void nome(const char* s, int cx, int y) {
  String t = s;
  int x = cx - (int)t.length() * 3, i = t.indexOf('\x88');
  if (i >= 0) {
    t = t.substring(0, i) + "e" + t.substring(i + 1);
    x += i * 6;
    tft.drawPixel(x + 2, y - 1, TINTA);
    tft.drawPixel(x + 1, y, TINTA);
    tft.drawPixel(x + 3, y, TINTA);
  }
  centralizado(t.c_str(), cx, y);
}
void painel(int x, int y, int l, int a, uint16_t fundo) {
  tft.fillRoundRect(x, y, l, a, 3, fundo);
  tft.drawRoundRect(x, y, l, a, 3, TINTA);
}
// 'v' = certo; qualquer outro caractere aparece em tamanho 2
void sinalizar(char c, int cx, int cy, uint16_t cor) {
  if (c == 'v') {
    for (int i = 0; i < 3; i++) {
      tft.drawLine(cx - 5, cy - 1 + i, cx - 2, cy + 2 + i, cor);
      tft.drawLine(cx - 2, cy + 2 + i, cx + 5, cy - 5 + i, cor);
    }
    return;
  }
  tft.setTextSize(2);
  tft.setTextColor(cor);
  tft.setCursor(cx - 5, cy - 7);
  tft.print(c);
  tft.setTextSize(1);
  tft.setTextColor(TINTA);
}
void rodape(const char* k4, const char* k3, const char* k2, const char* k1) {
  const char* k[4] = {k4, k3, k2, k1};
  tft.fillRect(0, 113, 128, 15, CHAO);
  tft.setTextColor(TINTA);
  for (int i = 0; i < 4; i++) {
    int n = strlen(k[i]), cx = 16 + i * 32 + (i == 1 ? -1 : i == 2 ? 1 : 0);
    if (!n) continue;
    int l = n < 3 ? 22 : n * 6 + 4;
    painel(cx - l / 2, 114, l, 13, PAPEL);
    centralizado(k[i], cx, 117);
  }
}
void titulo(const char* s) {
  tft.fillScreen(CREME);
  painel(2, 1, 124, 14, PAPEL);
  tft.setTextColor(TINTA);
  nome(s, 64, 4);
}
// Título, parede, chão a partir de `chao` e o tapete do gato
void cena(const char* nome, int chao) {
  titulo(nome);
  tft.fillRect(0, chao, 128, 128 - chao, CHAO);
  tft.drawFastHLine(0, chao, 128, MADEIRA);
  tft.fillRoundRect(10, chao + 6, 108, 16, 8, BORDA_TAPETE);
  tft.fillRoundRect(11, chao + 6, 106, 14, 7, TAPETE);
}
void item(int y, const char* s, bool escolhido) {
  painel(2, y, 124, 18, escolhido ? AMARELO : PAPEL);
  tft.setTextColor(TINTA);
  tft.setCursor(8, y + 5);
  tft.print(s);
}
// Lista vertical com rolagem (5 linhas visíveis)
void lista(const char* nome, const String* itens, int n, int sel) {
  titulo(nome);
  int ini = sel < 5 ? 0 : sel - 4;
  for (int i = ini; i < n && i < ini + 5; i++)
    item(16 + (i - ini) * 19, itens[i].substring(0, 19).c_str(), i == sel);
  rodape("^", "VOLTA", "OK", "v");
}
