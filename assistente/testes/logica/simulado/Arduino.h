// O mínimo do ESP32 para rodar trabalho.h, sincronia.h e api.h no computador
#pragma once
#include <cassert>
#include <cctype>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <ctime>
#include <functional>
#include <map>
#include <string>
#include <vector>

struct String {
  std::string v;
  String(const char* s = "") : v(s) {}
  String(const std::string& s) : v(s) {}
  explicit String(char c) : v(1, c) {}
  explicit String(int n) : v(std::to_string(n)) {}
  explicit String(unsigned long n) : v(std::to_string(n)) {}
  unsigned int length() const { return v.size(); }
  const char* c_str() const { return v.c_str(); }
  char operator[](unsigned int i) const { return i < v.size() ? v[i] : 0; }
  int indexOf(char c, unsigned int i = 0) const { return posicao(v.find(c, i)); }
  int indexOf(const String& s, unsigned int i = 0) const { return posicao(v.find(s.v, i)); }
  String substring(unsigned int a) const { return a >= v.size() ? String() : String(v.substr(a)); }
  String substring(unsigned int a, unsigned int b) const {
    if (b > v.size()) b = v.size();
    return a >= b ? String() : String(v.substr(a, b - a));
  }
  bool startsWith(const String& s) const { return v.rfind(s.v, 0) == 0; }
  long toInt() const { return atol(v.c_str()); }
  String& operator+=(const String& s) { v += s.v; return *this; }
  String& operator+=(char c) { v += c; return *this; }
  bool operator==(const String& s) const { return v == s.v; }
  bool operator!=(const String& s) const { return v != s.v; }

 private:
  static int posicao(size_t p) { return p == std::string::npos ? -1 : (int)p; }
};
inline String operator+(const String& a, const String& b) { return String(a.v + b.v); }
inline String operator+(const char* a, const String& b) { return String(a + b.v); }
inline String operator+(const String& a, const char* b) { return String(a.v + b); }

// Relógios controlados pelo teste
inline unsigned long agoraMs = 1000;
inline time_t agoraUnix = 5;  // 5 = NTP ainda não respondeu
inline unsigned long millis() { return agoraMs; }
inline time_t relogioSimulado(time_t*) { return agoraUnix; }
#define time relogioSimulado
inline uint32_t esp_random() { return (uint32_t)rand() * 2u + (rand() & 1); }
inline void configTime(long, int, const char*, const char* = nullptr) {}

// Placa: motivo do reinício, memória e Monitor Serial
inline int motivoReinicio = 1;
inline int esp_reset_reason() { return motivoReinicio; }
struct EspSimulado {
  unsigned long livre = 180000, bloco = 100000;
  unsigned long getMinFreeHeap() { return livre; }
  unsigned long getMaxAllocHeap() { return bloco; }
};
inline EspSimulado ESP;
struct SerialSimulado {
  std::string entrada, saida;
  int available() { return entrada.size(); }
  int read() { int c = entrada[0]; entrada.erase(0, 1); return c; }
  template <class... A> void printf(const char* f, A... a) {
    char s[400];
    snprintf(s, sizeof(s), f, a...);
    saida += s;
  }
  void printf(const char* s) { saida += s; }
};
inline SerialSimulado Serial;

// FreeRTOS: a tarefa fica pendente até o teste chamar rodarTarefa()
enum { pdPASS = 1 };
inline std::function<void()> tarefa;
inline void vTaskDelete(void*) {}
template <class F> int xTaskCreate(F f, const char*, int, void*, int, void*) {
  tarefa = [f] { f(nullptr); };
  return pdPASS;
}
inline bool rodarTarefa() {
  if (!tarefa) return false;
  auto t = tarefa;
  tarefa = nullptr;
  t();
  return true;
}
