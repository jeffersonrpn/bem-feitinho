#pragma once
#include "ui.h"

const int PINOS[4] = {32, 33, 25, 26};  // K1..K4
int repouso[4];
bool estavel[4], leitura[4], longoFeito[4], descartar[4];
unsigned long mudou[4], apertou[4], repetiu[4];

QueueHandle_t filaBotoes;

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
        // Com a tela apagada, o toque só acorda: nada mais sai deste botão até ele ser solto
        descartar[i] = telaApagada;
        if (descartar[i]) return {ACORDAR, false};
        if (seta) return {(Botao)i, false};
      } else if (!seta && !longoFeito[i] && !descartar[i]) return {(Botao)i, false};
    }
    if (estavel[i] && !descartar[i] && t - apertou[i] > 600) {
      if (seta && t - repetiu[i] > 140) { repetiu[i] = t; return {(Botao)i, false}; }
      if (!seta && !longoFeito[i]) { longoFeito[i] = true; return {(Botao)i, true}; }
    }
  }
  return {NENHUM, false};
}

bool botaoApertado() { return estavel[0] || estavel[1] || estavel[2] || estavel[3]; }

// Lê os botões a cada 5 ms em uma tarefa própria. Assim, um toque rápido não se perde
// enquanto o loop desenha a tela ou espera o Wi-Fi
void botoesLer() {
  Evento e = lerEvento();
  if (e.b != NENHUM) xQueueSend(filaBotoes, &e, 0);
}
void botoesTarefa(void*) {
  for (;;) { botoesLer(); vTaskDelay(pdMS_TO_TICKS(5)); }
}
bool proximoEvento(Evento* e) { return xQueueReceive(filaBotoes, e, 0) == pdTRUE; }
// Descansa o processador por até `ms`, ou até o próximo toque, que continua na fila
void esperarToque(int ms) {
  Evento e;
  xQueuePeek(filaBotoes, &e, pdMS_TO_TICKS(ms));
}

void botoesIniciar() {
  for (int i = 0; i < 4; i++) pinMode(PINOS[i], INPUT_PULLUP);
  delay(100);
  // Não aperte nenhum botão enquanto a placa liga
  for (int i = 0; i < 4; i++) repouso[i] = digitalRead(PINOS[i]);
  filaBotoes = xQueueCreate(16, sizeof(Evento));
  xTaskCreate(botoesTarefa, "botoes", 2048, NULL, 2, NULL);
}
