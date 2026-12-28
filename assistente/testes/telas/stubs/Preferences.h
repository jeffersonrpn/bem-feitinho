#pragma once
#include <map>
#include "Arduino.h"
inline std::map<std::string, std::string> memoria;
inline bool memoriaFalha = false;  // simula a memória cheia
struct Preferences {
  std::string p;
  void begin(const char* nome, bool) { p = std::string(nome) + "/"; }
  bool isKey(const char* k) { return memoria.count(p + k); }
  String getString(const char* k, const String& d = "") { return isKey(k) ? String(memoria[p + k]) : d; }
  size_t putString(const char* k, const String& v) {
    if (memoriaFalha) return 0;
    memoria[p + k] = v;
    return v.size();
  }
  unsigned long getULong(const char* k, unsigned long d = 0) { return isKey(k) ? std::stoul(memoria[p + k]) : d; }
  size_t putULong(const char* k, unsigned long v) { return putString(k, String(v)) ? 4 : 0; }
  uint32_t getUInt(const char* k, uint32_t d = 0) { return getULong(k, d); }
  size_t putUInt(const char* k, uint32_t v) { return putULong(k, v); }
  bool remove(const char* k) { return memoria.erase(p + k); }
  void clear() {
    for (auto i = memoria.begin(); i != memoria.end();) i = i->first.rfind(p, 0) == 0 ? memoria.erase(i) : std::next(i);
  }
};
