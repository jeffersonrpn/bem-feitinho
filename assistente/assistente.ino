// Assistente pessoal v0.3
#include "ui.h"
#include "app_ajustes.h"

const int BUZZER = 27, TFT_BLK = 4;
const int PINOS[4] = {32, 33, 25, 26};  // K1..K4
int repouso[4];
bool estavel[4], leitura[4], longoFeito[4];
unsigned long mudou[4], apertou[4], repetiu[4];

// K1/K4 repetem ao segurar; K2/K3 distinguem toque curto e longo
Evento lerEvento() {
  for (int i = 0; i < 4; i++) {
    unsigned long t = millis();
    bool agora = digitalRead(PINOS[i]) != repouso[i];
    bool seta = i == 0 || i == 3;
    if (agora != leitura[i]) { leitura[i] = agora; mudou[i] = t; }
    if (t - mudou[i] > 25 && agora != estavel[i]) {
      estavel[i] = agora;
      if (agora) {
        apertou[i] = repetiu[i] = t;
        longoFeito[i] = false;
        if (seta) return {(Botao)i, false};
      } else if (!seta && !longoFeito[i]) return {(Botao)i, false};
    }
    if (estavel[i] && t - apertou[i] > 600) {
      if (seta && t - repetiu[i] > 140) { repetiu[i] = t; return {(Botao)i, false}; }
      if (!seta && !longoFeito[i]) { longoFeito[i] = true; return {(Botao)i, true}; }
    }
  }
  return {NENHUM, false};
}

// ---------- Ícones (centro cx, cy) ----------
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

// ---------- Teste de tela ----------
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
    tft.fillRect(i * L / 8, 96, L / 8, A - 96, tft.color565(v, v, v));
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

// ---------- Apps ----------
struct App {
  const char* nome;
  void (*icone)(int, int);
  void (*entrar)();        // nullptr = placeholder
  bool (*evento)(Evento);  // false = sair
  void (*atualizar)();
};
App apps[] = {
  {"Ajustes",    iconeAjustes, ajEntrar,  ajEvento, ajAtualizar},
  {"Monstrinho", iconeMonstro, nullptr,   nullptr,  nullptr},
  {"Notas",      iconeNotas,   nullptr,   nullptr,  nullptr},
  {"Rel\xA2gio", iconeRelogio, nullptr,   nullptr,  nullptr},
  {"Tela",       iconeTela,    telaTeste, nullptr,  nullptr},
};
const int TOTAL = sizeof(apps) / sizeof(apps[0]);
int selecionado = 0, aberto = -1;
bool conectadoAntes = false;

void pontoWifi() {
  tft.fillCircle(121, 6, 3, WiFi.status() == WL_CONNECTED ? ST77XX_GREEN : ST77XX_RED);
}
void desenharMenu() {
  titulo("MENU");
  pontoWifi();
  apps[selecionado].icone(64, 50);
  centralizado(apps[selecionado].nome, 64, 84);
  for (int i = 0; i < TOTAL; i++) {
    int x = 64 - (TOTAL - 1) * 6 + i * 12;
    if (i == selecionado) tft.fillCircle(x, 102, 3, ST77XX_WHITE);
    else tft.drawCircle(x, 102, 3, ST77XX_WHITE);
  }
  rodape("<", "", "OK", ">");
}
void abrirApp() {
  aberto = selecionado;
  if (apps[aberto].entrar) { apps[aberto].entrar(); return; }
  titulo(apps[aberto].nome);
  apps[aberto].icone(64, 62);
  rodape("", "VOLTA", "", "");
}
void irParaMenu() { aberto = -1; desenharMenu(); }

void setup() {
  pinMode(TFT_BLK, OUTPUT);
  digitalWrite(TFT_BLK, HIGH);
  for (int i = 0; i < 4; i++) pinMode(PINOS[i], INPUT_PULLUP);
  delay(100);
  // Não aperte nenhum botão enquanto a placa liga
  for (int i = 0; i < 4; i++) repouso[i] = digitalRead(PINOS[i]);
  tft.initR(INITR_144GREENTAB);
  tft.setRotation(3);
  tft.cp437(true);
  wifiIniciar();
  irParaMenu();
}

void loop() {
  wifiManter(wifiOcupado() && aberto == 0);
  bool on = WiFi.status() == WL_CONNECTED;
  if (on != conectadoAntes) { conectadoAntes = on; if (aberto < 0) pontoWifi(); else if (aberto == 0 && aj == AJ_WIFI) ajDesenhar(); }
  if (aberto >= 0 && apps[aberto].atualizar) apps[aberto].atualizar();

  Evento e = lerEvento();
  if (e.b == NENHUM) return;
  tone(BUZZER, 2000, 30);
  if (aberto < 0) {
    if (e.b == DIREITA)        { selecionado = (selecionado + 1) % TOTAL; desenharMenu(); }
    else if (e.b == ESQUERDA)  { selecionado = (selecionado + TOTAL - 1) % TOTAL; desenharMenu(); }
    else if (e.b == CONFIRMAR) abrirApp();
  } else if (apps[aberto].evento) {
    if (!apps[aberto].evento(e)) irParaMenu();
  } else if (e.b == VOLTAR) irParaMenu();
}
