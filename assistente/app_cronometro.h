// Cronômetro de trabalho. As sessões ficam na fila até app_site.h enviar
#pragma once
#include <Preferences.h>
#include <time.h>
#include "ui.h"

const int CRON_MAX = 40;  // sessões guardadas
const unsigned long CRON_LIMITE = 86400;  // segundos por sessão, limite do contrato
Preferences cronPrefs;
String cronFila;  // uma linha por sessão: "uuid,segundos[,fim]\n"
String cronId;    // uuid da sessão atual; vazio = nenhuma
bool cronRodando = false;
unsigned long cronAcumulado = 0, cronDesde = 0;  // ms
unsigned long cronFim = 0;  // fim do trabalho em segundos Unix; 0 = relógio sem acerto
unsigned long cronDesenhado = 0, cronQuadro = 0;
const char* cronAviso = "";  // falha ao guardar, até o próximo botão
unsigned int cronDesenhadoFila = 0;
bool cronDesenhadoRodando = false;

String cronUuid() {
  uint32_t a = esp_random(), b = esp_random(), c = esp_random(), d = esp_random();
  char s[37];
  snprintf(s, sizeof(s), "%08lx-%04lx-4%03lx-%04lx-%04lx%08lx", (unsigned long)a,
           (unsigned long)(b >> 16), (unsigned long)(b & 0xFFF),
           (unsigned long)(((c >> 16) & 0x3FFF) | 0x8000),
           (unsigned long)(c & 0xFFFF), (unsigned long)d);
  return String(s);
}
unsigned long cronSegundos() {
  unsigned long s = (cronAcumulado + (cronRodando ? millis() - cronDesde : 0)) / 1000;
  return s < CRON_LIMITE ? s : CRON_LIMITE;
}
int cronQuantas(unsigned long* total) {
  int n = 0;
  *total = 0;
  for (int i = 0; i < (int)cronFila.length();) {
    int v = cronFila.indexOf(',', i), f = cronFila.indexOf('\n', i);
    if (v < 0 || f < 0) break;
    *total += cronFila.substring(v + 1, f).toInt();
    n++;
    i = f + 1;
  }
  return n;
}
String cronPrimeira() { return cronFila.substring(0, cronFila.indexOf('\n')); }
void cronRemover(const String& id) {
  int i = cronFila.indexOf(id + ",");
  if (i < 0) return;
  cronFila.remove(i, cronFila.indexOf('\n', i) + 1 - i);
  // Se a gravação falhar, a sessão é reenviada depois e o site ignora a repetida
  if (cronFila.length()) cronPrefs.putString("fila", cronFila);
  else cronPrefs.remove("fila");
}
// Junta o tempo corrido ao acumulado e grava, para sobreviver a uma queda de energia
void cronGravar() {
  if (cronRodando) {
    unsigned long t = millis();
    cronAcumulado += t - cronDesde;
    cronDesde = t;
    time_t h = time(nullptr);
    cronFim = h > 1700000000 ? h : 0;  // antes disso o NTP ainda não respondeu
  }
  cronPrefs.putULong("ms", cronAcumulado);
  cronPrefs.putULong("fim", cronFim);
}
void cronZerar() {
  cronRodando = false;
  cronAcumulado = cronFim = 0;
  cronId = "";
  cronPrefs.remove("id");
  cronPrefs.remove("ms");
  cronPrefs.remove("fim");
}
void cronIniciar() {
  cronPrefs.begin("cronometro", false);
  cronFila = cronPrefs.getString("fila", "");
  cronId = cronPrefs.getString("id", "");
  cronAcumulado = cronPrefs.getULong("ms", 0);  // volta pausado
  cronFim = cronPrefs.getULong("fim", 0);
  // Desligou entre guardar a sessão e zerar: ela já está na fila
  if (cronId.length() && cronFila.indexOf(cronId) >= 0) cronZerar();
}
// Chamado sempre no loop: grava o tempo a cada minuto e pausa ao chegar em 24 h
void cronManter() {
  if (cronRodando && cronSegundos() >= CRON_LIMITE) { cronGravar(); cronRodando = false; }
  if (cronRodando && millis() - cronDesde >= 60000) cronGravar();
}

void cronDesenhar() {
  unsigned long s = cronDesenhado = cronSegundos();
  bool pausado = !cronRodando && cronId.length();
  cronDesenhadoRodando = cronRodando;
  cronDesenhadoFila = cronFila.length();
  cronQuadro = millis() / 250;
  cena("Hora do Croch\x88", 62);
  const uint8_t* passos[4] = {CROCHE_0, CROCHE_1, CROCHE_2, CROCHE_1};
  gato(pausado ? CROCHE_PAUSA : passos[cronRodando ? cronQuadro % 4 : 0], 35, 33);
  if (pausado) {
    tft.setTextColor(ROXO);
    centralizado("z", 92, 45);
    centralizado("Z", 99, 39);
  }
  // Tempo, com o sinal de rodando ou pausado ao lado
  char t[24];
  snprintf(t, sizeof(t), "%02lu:%02lu:%02lu", s / 3600, s / 60 % 60, s % 60);
  painel(2, 17, 124, 20, PAPEL);
  if (cronRodando) tft.fillTriangle(6, 23, 6, 31, 11, 27, VERDE);
  else if (pausado) { tft.fillRect(6, 23, 2, 9, AMBAR); tft.fillRect(10, 23, 2, 9, AMBAR); }
  tft.setTextSize(2);
  tft.setTextColor(cronRodando ? VERDE : TINTA);
  tft.setCursor(65 - (int)strlen(t) * 6, 20);
  tft.print(t);
  tft.setTextSize(1);
  tft.setTextColor(TINTA);
  if (cronAviso[0]) {
    tft.setTextColor(VERMELHO);
    centralizado(cronAviso, 64, 90);
    tft.setTextColor(TINTA);
  } else if (cronRodando) centralizado("Crochetando...", 64, 90);
  else if (pausado) {
    centralizado("Segure OK: guardar", 64, 86);
    centralizado("Segure VOLTA: apagar", 64, 95);
  } else centralizado("OK para iniciar", 64, 90);
  unsigned long total;
  int n = cronQuantas(&total);
  snprintf(t, sizeof(t), "Na fila: %d (%luh%02lu)", n, total / 3600, total / 60 % 60);
  centralizado(t, 64, 104);
  rodape("", "VOLTA", cronRodando ? "PAUSA" : "OK", "");
}
void cronEntrar() { cronDesenhar(); }

void cronGuardar() {
  unsigned long total;
  if (cronQuantas(&total) >= CRON_MAX) {
    cronAviso = "Memoria cheia";
    cronDesenhar();
    return;
  }
  String nova = cronFila + cronId + "," + String(cronSegundos()) +
                (cronFim ? "," + String(cronFim) : String("")) + "\n";
  if (cronPrefs.putString("fila", nova) == 0) {
    cronAviso = "Falha ao guardar";
    cronDesenhar();
    return;
  }
  cronFila = nova;
  cronZerar();
  cronDesenhar();
}
// Retorna false para sair do app; o tempo continua correndo fora dele
bool cronEvento(Evento e) {
  cronAviso = "";
  if (e.b == VOLTAR) {
    if (!e.longo) return false;
    if (!cronRodando && cronId.length()) { cronZerar(); cronDesenhar(); }
  } else if (e.b == CONFIRMAR && e.longo) {
    if (cronRodando) { cronGravar(); cronRodando = false; }
    if (cronSegundos() > 0) cronGuardar();
    else cronDesenhar();
  } else if (e.b == CONFIRMAR) {
    if (cronRodando) { cronGravar(); cronRodando = false; }
    else {
      if (!cronId.length()) { cronId = cronUuid(); cronPrefs.putString("id", cronId); }
      cronDesde = millis();
      cronRodando = true;
    }
    cronDesenhar();
  }
  return true;
}
void cronAtualizar() {
  if (cronRodando != cronDesenhadoRodando || cronFila.length() != cronDesenhadoFila) cronDesenhar();
  else if (cronRodando && (cronSegundos() != cronDesenhado || millis() / 250 != cronQuadro)) cronDesenhar();
}
