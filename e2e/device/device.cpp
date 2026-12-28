// The assistant's real logic (assistente/trabalho.h, sincronia.h and api.h) as
// a program: it reads one command per line and answers with its state in JSON.
#include <chrono>
#include <iostream>
#include <random>
#include <sstream>
#include "Arduino.h"
#include "HTTPClient.h"
#include "../../assistente/sincronia.h"

// What setup() does, with the RAM empty and the flash memory kept
void turnOn() {
  for (int i = 0; i < PROJ_MAX; i++) projetos[i] = Projeto();
  sincPedido = PED_NENHUM;
  sincItem = sincCodigo = "";
  recuoEnvio = recuoLista = Recuo();
  sincPareamento = PAREAR_NADA;
  apiEstado = API_LIVRE;
  tarefa = nullptr;
  trabIniciar();
  sincIniciar();
}
void loopOnce() {
  trabManter();
  sincManter();
}
// Runs until there is nothing else to send
bool settle() {
  for (int i = 0; i < 500; i++) {
    loopOnce();
    if (!rodarTarefa() && apiEstado == API_LIVRE) return true;
  }
  return false;
}
bool run(const std::string& name, const std::string& value) {
  if (name == "wifi") WiFi.ligado = value == "on";
  else if (name == "lose") lostReplies = value;
  else if (name == "pair") sincParear(String(value));
  else if (name == "open") sincAbrirApp();
  else if (name == "retry") sincAgora();
  else if (name == "restart") turnOn();
  else if (name == "create") return projCriar();
  else if (name == "finish") return projConcluir();
  else if (name == "rename") return projRenomear(projEscolhido, String(value));
  else if (name == "store") return trabGuardar();
  else if (name == "select") {
    for (int i = 0; i < projQuantos(); i++)
      if (projNome(i) == String(value)) return trabEscolher(i);
    return value.empty() && trabEscolher(-1);
  } else if (name == "work") {  // starts the timer and lets it run
    trabAlternar();
    for (int s = atoi(value.c_str()); s > 0; s--) {
      agoraMs += 1000;
      loopOnce();
    }
  } else return false;
  return true;
}
std::string quote(const String& s) { return "\"" + s.v + "\""; }
void answer(bool ok) {
  std::ostringstream o;
  o << "{\"ok\":" << (ok ? "true" : "false") << ",\"paired\":" << (sincPareado() ? "true" : "false")
    << ",\"current\":" << quote(trabNome()) << ",\"total\":" << trabTotal()
    << ",\"queued\":" << filaSegundosTodos() << ",\"pending\":" << (trabPendente() ? "true" : "false")
    << ",\"projects\":[";
  for (int i = 0; i < projQuantos(); i++)
    o << (i ? "," : "") << "{\"id\":" << quote(projId(i)) << ",\"name\":" << quote(projNome(i))
      << ",\"seconds\":" << projSegundos(i) << "}";
  o << "],\"requests\":[";
  for (size_t i = 0; i < requests.size(); i++) o << (i ? "," : "") << quote(String(requests[i]));
  std::cout << o.str() << "]}" << std::endl;
  requests.clear();
}

int main() {
  srand(std::random_device{}());
  turnOn();
  for (std::string line; std::getline(std::cin, line);) {
    agoraUnix = std::chrono::system_clock::to_time_t(std::chrono::system_clock::now());
    size_t space = line.find(' ');
    bool ok = run(line.substr(0, space), space == std::string::npos ? "" : line.substr(space + 1));
    answer(settle() && ok);
  }
}
