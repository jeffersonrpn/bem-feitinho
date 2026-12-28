// Pedidos ao site falso, definido pelo teste em `site`
#pragma once
#include <functional>
#include "Arduino.h"
#include "WiFiClientSecure.h"
struct Resposta { int status; std::string corpo; };
inline std::function<Resposta(const std::string& metodo, const std::string& caminho, const std::string& corpo)> site;
struct HTTPClient {
  std::string caminho;
  Resposta r;
  void setReuse(bool) {}
  void setConnectTimeout(int) {}
  void setTimeout(int) {}
  bool begin(WiFiClientSecure&, const String& url) { caminho = url.substr(url.find("/api/")); return true; }
  void collectHeaders(const char**, int) {}
  void addHeader(const String&, const String&) {}
  int POST(const String& c) { r = site("POST", caminho, c); return r.status; }
  int GET() { r = site("GET", caminho, ""); return r.status; }
  String header(const char*) { return "application/json"; }
  int getSize() { return r.corpo.size(); }
  String getString() { return r.corpo; }
  void end() {}
};
