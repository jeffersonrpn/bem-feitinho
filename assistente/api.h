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
      apiStatus = http.POST(apiCorpo);
      // Páginas de erro em HTML podem ser grandes: só interessa JSON
      if (apiStatus > 0 && http.header("Content-Type").startsWith("application/json"))
        apiResposta = http.getString();
      http.end();
    }
  }
  apiEstado = API_PRONTA;
  vTaskDelete(NULL);
}
// Um pedido por vez. Quem chamou lê apiStatus e apiResposta e devolve o estado a API_LIVRE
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
// Lê um campo de texto de um JSON simples; "" se não existir
String apiCampo(const char* nome) {
  int i = apiResposta.indexOf("\"" + String(nome) + "\"");
  if (i < 0) return "";
  i = apiResposta.indexOf(':', i);
  int a = i < 0 ? -1 : apiResposta.indexOf('"', i);
  int b = a < 0 ? -1 : apiResposta.indexOf('"', a + 1);
  return b < 0 ? String("") : apiResposta.substring(a + 1, b);
}
