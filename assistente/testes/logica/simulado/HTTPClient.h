// Entrega cada pedido ao site simulado em site.h
#pragma once
#include "Arduino.h"
#include "WiFiClientSecure.h"

struct Resposta { int status; std::string corpo; std::string tipo = "application/json"; };
Resposta siteResponde(const std::string& metodo, const std::string& caminho, const std::string& corpo,
                      const std::string& autorizacao);

class HTTPClient {
  std::string url, autorizacao;
  Resposta r;
  int pedir(const char* metodo, const std::string& corpo) {
    const std::string site = "https://bem-feitinho.vercel.app";
    assert(url.rfind(site, 0) == 0);
    r = siteResponde(metodo, url.substr(site.size()), corpo, autorizacao);
    return r.status;
  }

 public:
  void setReuse(bool) {}
  void setConnectTimeout(int) {}
  void setTimeout(int) {}
  void collectHeaders(const char**, int) {}
  bool begin(WiFiClientSecure&, const String& u) { url = u.v; return true; }
  void addHeader(const String& k, const String& v) { if (k == "Authorization") autorizacao = v.v; }
  int POST(const String& corpo) { return pedir("POST", corpo.v); }
  int GET() { return pedir("GET", ""); }
  String header(const char*) { return String(r.tipo); }
  String getString() { return String(r.corpo); }
  void end() {}
};
