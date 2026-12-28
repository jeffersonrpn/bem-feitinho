// Pedidos HTTPS ao site, em uma tarefa separada para não travar os botões
#pragma once
#include <atomic>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>

const char* const API_SITE = "https://bem-feitinho.vercel.app";

enum ApiEstado { API_LIVRE, API_OCUPADA, API_PRONTA };
std::atomic<int> apiEstado{API_LIVRE};
// Só a tarefa usa estes campos enquanto o estado for API_OCUPADA
String apiCaminho, apiCorpo, apiToken, apiResposta;
int apiStatus;  // código HTTP; negativo = sem conexão

void apiTarefa(void*) {
  {
    WiFiClientSecure cliente;
    cliente.useBuiltinCACertBundle();
    cliente.setHandshakeTimeout(15);
    HTTPClient http;
    http.setReuse(false);
    http.setConnectTimeout(10000);
    http.setTimeout(15000);
    apiStatus = -1;
    apiResposta = "";
    if (http.begin(cliente, String(API_SITE) + apiCaminho)) {
      const char* cab[] = {"Content-Type"};
      http.collectHeaders(cab, 1);
      http.addHeader("Content-Type", "application/json");
      if (apiToken.length()) http.addHeader("Authorization", "Bearer " + apiToken);
      apiStatus = apiCorpo.length() ? http.POST(apiCorpo) : http.GET();
      // Páginas de erro em HTML podem ser grandes: só interessa JSON
      if (apiStatus > 0 && http.header("Content-Type").startsWith("application/json"))
        apiResposta = http.getString();
      http.end();
    }
  }
  apiEstado = API_PRONTA;
  vTaskDelete(NULL);
}
// Um pedido por vez; sem corpo é GET. Quem chamou lê apiStatus e apiResposta e devolve o estado a API_LIVRE
void apiEnviar(const String& caminho, const String& corpo, const String& token) {
  apiCaminho = caminho;
  apiCorpo = corpo;
  apiToken = token;
  apiEstado = API_OCUPADA;
  if (xTaskCreate(apiTarefa, "api", 12288, NULL, 1, NULL) != pdPASS) {
    apiStatus = -1;
    apiResposta = "";
    apiEstado = API_PRONTA;
  }
}
// ---------- Leitor de JSON ----------
// Suficiente para as respostas do contrato: objetos com textos, números e null, e uma lista deles
struct Json {
  const String& s;
  int i = 0;
  bool ok = true;
  Json(const String& texto) : s(texto) {}
  char ver() {
    while (i < (int)s.length() && (s[i] == ' ' || s[i] == '\n' || s[i] == '\r' || s[i] == '\t')) i++;
    return i < (int)s.length() ? s[i] : 0;
  }
  bool come(char c) {
    if (ver() != c) return false;
    i++;
    return true;
  }
  void exige(char c) { if (!come(c)) ok = false; }
  // O contrato só envia ASCII, sem aspas nem barras; o resto é aceito, mas vira '?'
  String texto() {
    String r = "";
    exige('"');
    while (ok) {
      if (i >= (int)s.length()) { ok = false; break; }
      char c = s[i++];
      if (c == '"') break;
      if (c == '\\') {
        if (i < (int)s.length() && s[i++] == 'u') i += 4;
        c = '?';
      }
      r += c >= 0x20 && c < 0x7F ? c : '?';
    }
    return r;
  }
  // Texto, número, true, false ou null, como texto
  String valor() {
    if (ver() == '"') return texto();
    String r = "";
    while (i < (int)s.length() && (isalnum(s[i]) || s[i] == '-' || s[i] == '+' || s[i] == '.')) r += s[i++];
    if (!r.length()) ok = false;
    return r;
  }
  // Próxima chave de um objeto já aberto; false no fim dele
  bool chave(String* nome) {
    if (!ok || come('}')) return false;
    come(',');
    *nome = texto();
    exige(':');
    return ok;
  }
};
// Lê um campo do objeto da resposta; "" se não existir, for null ou a resposta vier cortada
String apiCampo(const char* nome) {
  Json j(apiResposta);
  String k, r = "";
  j.exige('{');
  while (j.chave(&k)) {
    String v = j.valor();
    if (k == nome && v != "null") r = v;
  }
  return j.ok ? r : String("");
}
