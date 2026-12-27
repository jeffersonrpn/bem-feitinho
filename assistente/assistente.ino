// Assistente pessoal v0.5
#include "ui.h"
#include "botoes.h"
#include "icones.h"
#include "app_ajustes.h"
#include "app_cronometro.h"
#include "app_site.h"
#include "app_tela.h"

const int BUZZER = 27, TFT_BLK = 4;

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
  {"Cron\x93metro", iconeCronometro, cronEntrar, cronEvento, cronAtualizar},
  {"Site",       iconeSite,    siteEntrar, siteEvento, siteAtualizar},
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
  if (cronRodando) tft.fillCircle(6, 6, 3, ST77XX_YELLOW);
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
  botoesIniciar();
  tft.initR(INITR_144GREENTAB);
  tft.setRotation(3);
  tft.cp437(true);
  wifiIniciar();
  cronIniciar();
  siteIniciar();
  irParaMenu();
}

void loop() {
  cronManter();
  siteManter();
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
