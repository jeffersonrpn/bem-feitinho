// Botões, rede e falhas ao acaso, para achar travamento, memória inválida e texto cortado
#include "simulador.h"

Resposta qualquer(const std::string& metodo, const std::string& caminho, const std::string& corpo) {
  size_t i = corpo.find("\"id\":\"");
  std::string id = i == std::string::npos ? "" : corpo.substr(i + 6, 36);
  switch (rand() % 7) {
    case 0: return {500, ""};
    case 1: return {-1, ""};
    case 2: return {401, "{\"erro\":\"token_invalido\"}"};
    case 3: return {400, "{\"erro\":\"requisicao_invalida\"}"};
    case 4: return {200, "{\"projetos\":[{\"id\":\"cortad"};
  }
  if (caminho == "/api/dispositivo/parear") return {201, "{\"token\":\"token-de-teste\"}"};
  if (metodo == "GET") {
    std::string s;
    for (int n = rand() % 21, k = 0; k < n; k++) {
      char p[160];
      snprintf(p, sizeof(p), "%s{\"id\":\"00000000-0000-4000-8000-0000000000%02d\",\"nome\":\"%s %d\",\"segundos\":%ld}",
               k ? "," : "", rand() % 90 + 10, rand() % 2 ? "Manta" : "WWWWWWWWWWWWWWWWWWWWWWWWWW", k, (long)rand() % 5000000);
      s += p;
    }
    return {200, "{\"projetos\":[" + s + "]}"};
  }
  return {rand() % 2 ? 200 : 201, "{\"id\":\"" + id + "\",\"projeto\":null,\"total\":null}"};
}
int main(int, char** v) {
  int semente = atoi(v[1]);
  srand(semente);
  alarm(100);
  site = qualquer;
  setup();
  for (int i = 0; i < 6000 && !erros; i++) {
    int r = rand() % 100;
    if (r < 86) apertar((Botao)(rand() % 4), rand() % 6 == 0);
    else if (r < 90) WiFi.estado = WiFi.estado ? 0 : WL_CONNECTED;
    else if (r < 92) WiFi.busca = rand() % 9 - 2;
    else if (r < 94) memoriaFalha = !memoriaFalha;
    else if (r < 96) relogio += rand() % 20000000;
    else andar(rand() % 3000);
    if (rand() % 3 == 0) responderRede();
    if (luz() == telaApagada) { erros++; puts("ERRO luz diferente do standby"); }
    if (luz() && !painelIgual()) { erros++; puts("ERRO painel diferente da memoria"); }
  }
  // No fim, os botões ainda levam ao menu?
  memoriaFalha = false;
  for (int i = 0; i < 60 && aberto >= 0; i++) { apertar(VOLTAR, i % 2); responderRede(); }
  if (aberto >= 0) { erros++; printf("ERRO nao voltou ao menu\n"); }
  printf("semente %d: %s\n", semente, erros ? "FALHOU" : "ok");
  return erros > 0;
}
