// Tela do cronômetro. O tempo, os projetos e a fila ficam em trabalho.h
#pragma once
#include "ui.h"
#include "trabalho.h"
#include "sincronia.h"

unsigned long cronDesenhado = 0, cronQuadro = 0;
unsigned int cronVersao = 0;

void cronDesenhar() {
  unsigned long s = trabSegundos();
  bool rodando = trabEstado() == RODANDO, pausado = trabEstado() == PAUSADO;
  cronVersao = trabVersao();
  cronDesenhado = s;
  cronQuadro = millis() / 250;
  cena("Hora do Croch\x88", 62);
  const uint8_t* passos[4] = {CROCHE_0, CROCHE_1, CROCHE_2, CROCHE_1};
  gato(pausado ? CROCHE_PAUSA : passos[rodando ? cronQuadro % 4 : 0], 35, 33);
  if (pausado) {
    tft.setTextColor(ROXO);
    centralizado("z", 92, 45);
    centralizado("Z", 99, 39);
  }
  // Tempo, com o sinal de rodando ou pausado ao lado
  char t[24];
  snprintf(t, sizeof(t), "%02lu:%02lu:%02lu", s / 3600, s / 60 % 60, s % 60);
  painel(2, 17, 124, 20, PAPEL);
  if (rodando) tft.fillTriangle(6, 23, 6, 31, 11, 27, VERDE);
  else if (pausado) { tft.fillRect(6, 23, 2, 9, AMBAR); tft.fillRect(10, 23, 2, 9, AMBAR); }
  tft.setTextSize(2);
  tft.setTextColor(rodando ? VERDE : TINTA);
  tft.setCursor(65 - (int)strlen(t) * 6, 20);
  tft.print(t);
  tft.setTextSize(1);
  tft.setTextColor(TINTA);
  if (trabAviso()[0]) {
    tft.setTextColor(VERMELHO);
    centralizado(trabAviso(), 64, 90);
    tft.setTextColor(TINTA);
  } else if (rodando) centralizado("Crochetando...", 64, 90);
  else if (pausado) {
    centralizado("Segure OK: guardar", 64, 86);
    centralizado("Segure VOLTA: apagar", 64, 95);
  } else centralizado("OK para iniciar", 64, 90);
  unsigned long total = filaSegundosTodos();
  int n = filaQuantas();
  snprintf(t, sizeof(t), "Na fila: %d (%luh%02lu)", n, total / 3600, total / 60 % 60);
  centralizado(t, 64, 104);
  rodape("", "VOLTA", rodando ? "PAUSA" : "OK", "");
}
void cronEntrar() {
  sincAbrirApp();
  cronDesenhar();
}

// Retorna false para sair do app; o tempo continua correndo fora dele
bool cronEvento(Evento e) {
  if (e.b == VOLTAR) {
    if (!e.longo) return false;
    trabDescartar();
  } else if (e.b == CONFIRMAR && e.longo) trabGuardar();
  else if (e.b == CONFIRMAR) trabAlternar();
  cronDesenhar();
  return true;
}
void cronAtualizar() {
  if (trabVersao() != cronVersao ||
      (trabEstado() == RODANDO && (trabSegundos() != cronDesenhado || millis() / 250 != cronQuadro))) cronDesenhar();
}
