// Arduino mínimo para rodar o sketch no computador
#pragma once
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <ctime>
#include <deque>
#include <string>
#include <vector>

#define PROGMEM
#define F(x) x
#define pgm_read_byte(p) (*(const uint8_t*)(p))
#define pgm_read_word(p) (*(const uint16_t*)(p))
#define pgm_read_dword(p) (*(const uint32_t*)(p))
#define radians(g) ((g) * 3.14159265 / 180)
#define INPUT_PULLUP 2
#define OUTPUT 1
#define HIGH 1
#define LOW 0
class __FlashStringHelper;
typedef bool boolean;

struct String : std::string {
  String() {}
  String(const std::string& s) : std::string(s) {}
  String(const char* s) : std::string(s ? s : "") {}
  String(char c) : std::string(1, c) {}
  String(int v) : std::string(std::to_string(v)) {}
  String(unsigned v) : std::string(std::to_string(v)) {}
  String(long v) : std::string(std::to_string(v)) {}
  String(unsigned long v) : std::string(std::to_string(v)) {}
  int achar(size_t p) const { return p == npos ? -1 : (int)p; }
  int indexOf(char c, int i = 0) const { return achar(find(c, i)); }
  int indexOf(const String& s, int i = 0) const { return achar(find(s, i)); }
  bool startsWith(const String& s) const { return rfind(s, 0) == 0; }
  void remove(int i, int n) { if (i < (int)size()) erase(i, n); }
  void remove(int i) { if (i < (int)size()) erase(i); }
  String substring(int a, int b) const { return a >= (int)size() || b <= a ? String() : String(substr(a, b - a)); }
  String substring(int a) const { return a >= (int)size() ? String() : String(substr(a)); }
  long toInt() const { return atol(c_str()); }
};
inline String operator+(const String& a, const String& b) { return String((const std::string&)a + (const std::string&)b); }

struct Print {
  virtual size_t write(uint8_t) = 0;
  void print(const char* s) { while (*s) write(*s++); }
  void print(char c) { write(c); }
  void print(const String& s) { print(s.c_str()); }
};

// O teste controla o relógio e os pinos
inline unsigned long relogio = 1000;
inline int pinos[40];
inline unsigned long millis() { return relogio; }
inline void delay(int ms) { relogio += ms; }
inline void yield() {}
inline uint32_t esp_random() { return rand() * 2u + 1; }
inline void pinMode(int, int) {}
inline int saidas[40];
inline void digitalWrite(int p, int v) { saidas[p] = v; }
inline int digitalRead(int p) { return pinos[p]; }
inline int apitos = 0;
inline void tone(int, int, int ms) { if (ms > 100) apitos++; }  // os toques duram 30 ms

struct SerialFalso {
  void begin(int) {}
  template <class... A> void printf(A...) {}
  template <class A> void println(A) {}
  int available() { return entrada.size(); }
  int read() { int c = entrada[0]; entrada.erase(0, 1); return c; }
  std::string entrada;  // o que a pessoa digitou no Monitor Serial
};
inline SerialFalso Serial;
struct EspFalso {
  int getFreeHeap() { return 0; }
  int getMinFreeHeap() { return 0; }
  int getMaxAllocHeap() { return 0; }
};
inline EspFalso ESP;
inline int esp_reset_reason() { return 1; }

// Fila do FreeRTOS. O teste chama botoesLer(), no lugar da tarefa
struct Fila { size_t bytes, max; std::deque<std::vector<char>> itens; };
typedef Fila* QueueHandle_t;
#define pdTRUE 1
#define pdPASS 1
#define pdMS_TO_TICKS(x) (x)
inline Fila* xQueueCreate(int max, size_t bytes) { return new Fila{bytes, (size_t)max, {}}; }
inline int xQueueSend(Fila* f, const void* p, int) {
  if (f->itens.size() >= f->max) return 0;
  f->itens.emplace_back((const char*)p, (const char*)p + f->bytes);
  return 1;
}
inline int xQueueReceive(Fila* f, void* p, int) {
  if (f->itens.empty()) return 0;
  memcpy(p, f->itens.front().data(), f->bytes);
  f->itens.pop_front();
  return 1;
}
inline int xQueuePeek(Fila* f, void*, int) { return !f->itens.empty(); }
inline int cpuMhz = 240;
inline bool setCpuFrequencyMhz(int m) { cpuMhz = m; return true; }
inline int getCpuFrequencyMhz() { return cpuMhz; }
inline void vTaskDelay(int) {}
inline void vTaskDelete(void*) {}
// A tarefa de rede não roda sozinha: o teste a executa em responderRede()
inline void (*tarefaApi)(void*) = nullptr;
inline int xTaskCreate(void (*f)(void*), const char* nome, int, void*, int, void*) {
  if (!strcmp(nome, "api")) tarefaApi = f;
  return pdPASS;
}
