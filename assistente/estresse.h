// Teste de estresse e diário da placa, sem telas. Comandos no Monitor Serial (115200):
// "teste" começa, "fim" termina, "relatorio" mostra as últimas vezes em que a placa ligou
#pragma once
#include <Preferences.h>
#include "trabalho.h"

const int EST_MAX = 6;  // vezes guardadas; a mais antiga dá lugar à nova
const unsigned long EST_GRAVAR_MS = 600000, EST_GRAVAR_TESTE_MS = 60000;

// Um registro para cada vez que a placa ligou. Os números são o que existia na última gravação
struct EstRegistro {
  unsigned long n = 0;        // 1, 2, 3...; 0 = lugar vazio
  unsigned long motivo = 0;   // esp_reset_reason(): por que ligou, ou seja, como a vez anterior terminou
  unsigned long ligado = 0;   // segundos desde que ligou
  unsigned long parte = 0;    // segundos no cronômetro
  unsigned long livre = 0;    // menor memória livre desde que ligou
  unsigned long bloco = 0;    // menor "maior bloco livre" visto
  unsigned long volta = 0;    // maior intervalo entre duas voltas do loop, em ms
  unsigned long quedas = 0;   // vezes que o Wi-Fi caiu
  unsigned long sozinho = 0;  // vezes que o tempo pausou por falta de resposta (UC-22)
  unsigned long teste = 0;    // 1 = houve teste de estresse nesta vez
};
Preferences estPrefs;
EstRegistro est;
bool estTeste = false, estParteVista = false, estWifi = false;
unsigned long estGravado = 0, estVolta = 0, estSozinhoAntes = 0;
String estLinha;  // comando sendo digitado

String estTexto(const EstRegistro& r) {
  char s[112];
  snprintf(s, sizeof(s), "%lu,%lu,%lu,%lu,%lu,%lu,%lu,%lu,%lu,%lu", r.n, r.motivo, r.ligado, r.parte,
           r.livre, r.bloco, r.volta, r.quedas, r.sozinho, r.teste);
  return String(s);
}
EstRegistro estLer(int i) {
  String s = estPrefs.getString(chave(i).c_str(), "");
  EstRegistro r;
  unsigned long* c[] = {&r.n, &r.motivo, &r.ligado, &r.parte, &r.livre, &r.bloco, &r.volta, &r.quedas, &r.sozinho, &r.teste};
  if (s.length()) for (int k = 0; k < 10; k++) *c[k] = strtoul(campo(s, k).c_str(), nullptr, 10);
  return r;
}
void estGravar() {
  estGravado = millis();
  est.ligado = estGravado / 1000;
  est.parte = trabSegundos();
  est.livre = ESP.getMinFreeHeap();
  unsigned long b = ESP.getMaxAllocHeap();
  if (!est.bloco || b < est.bloco) est.bloco = b;
  estPrefs.putString(chave(est.n % EST_MAX).c_str(), estTexto(est));
}

// ---------- Teste ----------
// O teste usa o cronômetro de verdade e só desliga a pergunta "Ainda crochetando?".
// Fica gravado, para continuar depois de trocar o cabo do PC pelo carregador ou pela bateria
void estLigar(bool ligar) {
  estTeste = trabSemPergunta = ligar;
  estParteVista = trabEstado() != PARADO;
  if (ligar) {
    est.teste = 1;
    estPrefs.putULong("teste", 1);
  } else {
    estPrefs.remove("teste");
    trabPresente();  // a conta de 1 hora sem toque recomeça agora
  }
  estGravar();
}

// ---------- Relatório ----------
const char* estMotivo(unsigned long m) {
  switch (m) {
    case 1: return "faltou energia, ou a placa foi reiniciada pelo USB ou pelo botao EN";
    case 3: return "o programa reiniciou a placa";
    case 4: return "ERRO no programa";
    case 5: case 6: case 7: return "TRAVOU, e a placa se reiniciou";
    case 9: return "TENSAO BAIXA: fonte, cabo ou bateria";
  }
  return "motivo desconhecido";
}
void estRelatorio() {
  estGravar();
  Serial.printf("\n===== RELATORIO =====\n");
  for (unsigned long n = est.n > EST_MAX ? est.n - EST_MAX + 1 : 1; n <= est.n; n++) {
    EstRegistro r = estLer(n % EST_MAX), depois = n < est.n ? estLer((n + 1) % EST_MAX) : EstRegistro();
    if (r.n != n) continue;
    Serial.printf("Vez %lu%s\n", n, r.teste ? " (teste de estresse)" : "");
    Serial.printf("  ligado: %02lu:%02lu:%02lu   cronometro: %02lu:%02lu:%02lu (%lu s)\n", r.ligado / 3600,
                  r.ligado / 60 % 60, r.ligado % 60, r.parte / 3600, r.parte / 60 % 60, r.parte % 60, r.parte);
    Serial.printf("  memoria livre minima: %lu   menor bloco: %lu   maior pausa do loop: %lu ms\n", r.livre, r.bloco, r.volta);
    Serial.printf("  quedas do Wi-Fi: %lu   pausou sozinho: %lu\n", r.quedas, r.sozinho);
    if (n == est.n) Serial.printf("  terminou: ainda ligado\n");
    else Serial.printf("  terminou: %s\n", depois.n == n + 1 ? estMotivo(depois.motivo) : "sem registro");
  }
  Serial.printf("Teste de estresse: %s\n=====================\n", estTeste ? "LIGADO" : "desligado");
}
void estComando(const String& c) {
  if (c == "teste") {
    estLigar(true);
    Serial.printf("Teste LIGADO: inicie o cronometro no aparelho. Termina ao guardar ou apagar o tempo, ou com \"fim\".\n");
  } else if (c == "fim") {
    estLigar(false);
    Serial.printf("Teste desligado.\n");
  } else if (c == "relatorio") estRelatorio();
  else Serial.printf("Comandos: teste, fim, relatorio\n");
}

// ---------- Sempre ----------
// Chamar no setup, depois de trabIniciar()
void estIniciar() {
  estPrefs.begin("estresse", false);
  est = EstRegistro();
  for (int i = 0; i < EST_MAX; i++) {
    unsigned long n = estLer(i).n;
    if (n > est.n) est.n = n;
  }
  est.n++;
  est.motivo = esp_reset_reason();
  estWifi = false;
  estVolta = 0;
  estLinha = "";
  estSozinhoAntes = trabSozinho;
  estTeste = trabSemPergunta = estPrefs.getULong("teste", 0);
  est.teste = estTeste;
  estParteVista = trabEstado() != PARADO;
  estGravar();
}
// Chamar sempre no loop, uma vez por volta
void estManter(bool wifi) {
  unsigned long t = millis();
  if (estVolta && t - estVolta > est.volta) est.volta = t - estVolta;
  estVolta = t;
  if (estWifi && !wifi) est.quedas++;
  estWifi = wifi;
  if (trabEstado() != PARADO) estParteVista = true;
  else if (estTeste && estParteVista) estLigar(false);  // a parte do teste foi guardada ou apagada
  if (trabSozinho != estSozinhoAntes) {
    est.sozinho += trabSozinho - estSozinhoAntes;
    estSozinhoAntes = trabSozinho;
    estGravar();
  }
  if (t - estGravado >= (estTeste ? EST_GRAVAR_TESTE_MS : EST_GRAVAR_MS)) estGravar();
  while (Serial.available()) {
    char c = Serial.read();
    if (c > ' ') { if (estLinha.length() < 20) estLinha += c; }
    else if (estLinha.length()) {
      estComando(estLinha);
      estLinha = "";
    }
  }
}
