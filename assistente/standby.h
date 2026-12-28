// Standby: apaga a luz da tela depois de um tempo sem toque. Só a tela para; o resto continua no loop
#pragma once
#include <Preferences.h>
#include "ui.h"
#include "botoes.h"

const int STANDBY_N = 5;
const unsigned int STANDBY_SEG[STANDBY_N] = {5, 10, 30, 60, 0};  // 0 = nunca
const char* const STANDBY_NOME[STANDBY_N] = {"5 seg", "10 seg", "30 seg", "60 seg", "Nunca"};
int standbyOpcao = 2;  // 30 seg, até a pessoa escolher outro
unsigned long standbyDesde = 0;
Preferences standbyPrefs;

void standbyIniciar() {
  standbyPrefs.begin("standby", false);
  unsigned int seg = standbyPrefs.getUInt("seg", STANDBY_SEG[standbyOpcao]);
  for (int i = 0; i < STANDBY_N; i++) if (STANDBY_SEG[i] == seg) standbyOpcao = i;
  standbyDesde = millis();
}
// Se não conseguir gravar, devolve false e nada muda
bool standbyEscolher(int i) {
  if (i == standbyOpcao) return true;
  if (standbyPrefs.putUInt("seg", STANDBY_SEG[i]) == 0) return false;
  standbyOpcao = i;
  return true;
}
// Acende a tela, se estiver apagada, e reinicia a conta
void standbyAcordar() {
  standbyDesde = millis();
  telaAcender();
}
// Chamar a cada evento dos botões. Verdadeiro se o toque só serviu para acordar a tela
bool standbyTocou(Evento e) {
  bool acordou = telaApagada || e.b == ACORDAR;
  standbyAcordar();
  return acordou;
}
// Chamar sempre no loop, depois de tratar os toques
void standbyManter() {
  if (telaApagada) return;
  if (botaoApertado()) standbyDesde = millis();  // não apaga no meio de um toque longo
  unsigned long seg = STANDBY_SEG[standbyOpcao];
  if (seg && millis() - standbyDesde >= seg * 1000) telaApagar();
}
