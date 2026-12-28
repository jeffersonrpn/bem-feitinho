// Assistente pessoal v0.8.0
#include "ui.h"
#include "botoes.h"
#include "standby.h"
#include "trabalho.h"
#include "sincronia.h"
#include "estresse.h"
#include "app_ajustes.h"
#include "app_cronometro.h"
#include "app_site.h"
#include "app_tela.h"

const int BUZZER = 27;

// ---------- Apps ----------
struct App {
  const char* nome;
  const uint8_t* icone;    // 16x16, na barra do menu
  const uint8_t* gato[2];  // persona do gatinho no menu
  void (*entrar)();
  bool (*evento)(Evento);  // false = sair; nullptr = VOLTA sai
  void (*atualizar)();
};
App apps[] = {
  {"Hora do Croch\x88", ICONE_CROCHE, {CROCHE_0, CROCHE_1}, cronEntrar, cronEvento, cronAtualizar},
  {"Sync",    ICONE_SYNC,    {SYNC_0, SYNC_1},       siteEntrar, siteEvento, siteAtualizar},
  {"Tela",    ICONE_TELA,    {TELA_0, TELA_1},       telaTeste,  nullptr,    nullptr},
  {"Ajustes", ICONE_AJUSTES, {AJUSTES_0, AJUSTES_1}, ajEntrar,   ajEvento,   ajAtualizar},
};
const int TOTAL = sizeof(apps) / sizeof(apps[0]);
const int AJUSTES = TOTAL - 1;  // sempre o último, à direita
int selecionado = 0, aberto = -1;
unsigned long menuQuadro = 0;
bool conectadoAntes = false;

void sinalWifi() {
  bool on = WiFi.status() == WL_CONNECTED;
  for (int i = 0; i < 3; i++) tft.fillRect(113 + i * 3, 10 - i * 2, 2, 2 + i * 2, on ? VERDE : CHAO);
  if (on) return;
  for (int i = 0; i < 2; i++) {
    tft.drawLine(113 + i, 5, 119 + i, 11, VERMELHO);
    tft.drawLine(113 + i, 11, 119 + i, 5, VERMELHO);
  }
}
void desenharMenu() {
  menuQuadro = millis() / 500;
  desenho(SALA, 0, 0, 128, 128, PALETA_SALA, false);
  gato(apps[selecionado].gato[menuQuadro % 2], 35, 47);
  painel(2, 2, 124, 15, PAPEL);
  tft.setTextColor(TINTA);
  nome(apps[selecionado].nome, 64, 6);
  sinalWifi();
  if (trabEstado() == RODANDO) tft.fillTriangle(7, 6, 7, 12, 11, 9, VERDE);  // o tempo está correndo
  for (int i = 0; i < TOTAL; i++) {
    bool sel = i == selecionado;
    int x = 2 + i * 32, y = sel ? 99 : 102;
    painel(x, y, 28, 24, sel ? AMARELO : PAPEL);
    if (sel) tft.drawRoundRect(x + 1, y + 1, 26, 22, 2, TINTA);
    desenho(apps[i].icone, x + 6, y + 4, 16, 16);
  }
}
void abrirApp() { aberto = selecionado; apps[aberto].entrar(); }
void irParaMenu() { aberto = -1; desenharMenu(); }

// Cronômetro esquecido: a pergunta cobre qualquer app e, com ou sem resposta, termina em Hora do Crochê
bool perguntando = false;
void perguntaManter() {
  bool apito = trabApito();
  if (apito) tone(BUZZER, 1500, 400);
  if (trabPergunta()) cronDesenharPergunta();
  else if (perguntando) {
    selecionado = aberto = 0;
    cronAbrirTempo();
  }
  perguntando = trabPergunta();
  if (apito) standbyAcordar();  // já com a pergunta desenhada
}

// Estado no Monitor Serial (115200) a cada 5 s, para investigar travamentos
void diagnostico() {
  static unsigned long antes = 0;
  if (millis() - antes < 5000) return;
  antes = millis();
  Serial.printf("[%lus] app=%d wifi=%d api=%d livre=%u minimo=%u maior=%u mhz=%u volta=%lu tempo=%lu\n",
                antes / 1000, aberto, (int)WiFi.status(), (int)apiEstado, (unsigned)ESP.getFreeHeap(),
                (unsigned)ESP.getMinFreeHeap(), (unsigned)ESP.getMaxAllocHeap(),
                (unsigned)getCpuFrequencyMhz(), est.volta, trabSegundos());
}

void setup() {
  Serial.begin(115200);
  Serial.printf("\nAssistente v0.8.0, motivo do reinicio: %d\n", (int)esp_reset_reason());
  pinMode(TFT_BLK, OUTPUT);
  digitalWrite(TFT_BLK, HIGH);
  botoesIniciar();
  painelIniciar();
  tft.cp437(true);
  standbyIniciar();
  wifiIniciar();
  trabIniciar();
  estIniciar();
  sincIniciar();
  irParaMenu();
  mostrar();
}

void tratarBotao(Evento e) {
  tone(BUZZER, 2000, 30);
  trabTocou();
  if (perguntando) {
    if (e.b == CONFIRMAR || e.b == VOLTAR) trabResponder(e.b == CONFIRMAR);
    perguntaManter();
    return;
  }
  if (aberto < 0) {
    if (e.b == DIREITA)        { selecionado = (selecionado + 1) % TOTAL; desenharMenu(); }
    else if (e.b == ESQUERDA)  { selecionado = (selecionado + TOTAL - 1) % TOTAL; desenharMenu(); }
    else if (e.b == CONFIRMAR) abrirApp();
  } else if (apps[aberto].evento) {
    if (!apps[aberto].evento(e)) irParaMenu();
  } else if (e.b == VOLTAR) irParaMenu();
}

// Com a tela apagada, 80 MHz e 10 voltas por segundo bastam. O pedido ao site usa a velocidade toda
void descansar() {
  static int mhz = 0;
  int quer = telaApagada && apiEstado == API_LIVRE ? 80 : 240;
  if (quer != mhz && setCpuFrequencyMhz(quer)) mhz = quer;
  esperarToque(telaApagada ? 100 : 5);
}

void loop() {
  trabManter();
  sincManter();
  wifiManter(wifiOcupado() && aberto == AJUSTES, telaApagada);
  bool on = WiFi.status() == WL_CONNECTED;
  estManter(on);
  if (on != conectadoAntes) {
    conectadoAntes = on;
    if (perguntando) {}  // a pergunta continua na frente
    else if (aberto < 0) desenharMenu();
    else if (aberto == AJUSTES && aj == AJ_WIFI) ajDesenhar();
  }
  perguntaManter();
  if (perguntando) {}
  else if (aberto >= 0) { if (apps[aberto].atualizar) apps[aberto].atualizar(); }
  else if (millis() / 500 != menuQuadro) desenharMenu();
  // Trata todos os toques antes de enviar a tela: só a última aparece
  Evento e;
  while (proximoEvento(&e)) {
    if (standbyTocou(e)) trabPresente();
    else tratarBotao(e);
  }
  standbyManter();
  mostrar();
  diagnostico();
  descansar();
}
