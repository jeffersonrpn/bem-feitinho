// Preferences com o limite de espaço da partição NVS padrão e com queda de energia
#pragma once
#include "Arduino.h"

struct Queda {};
struct Nvs {
  std::map<std::string, std::map<std::string, std::string>> dados;
  int cortarEm = -1;    // número de gravações até faltar energia; -1 = nunca
  int gravacoes = 0;
  bool falhar = false;  // toda gravação falha
  int maximo = 0;       // maior ocupação vista

  // Partição de 5 páginas com 126 entradas de 32 bytes, uma sempre livre.
  // Uma página fica para o Wi-Fi e a calibração do rádio
  static constexpr int LIMITE = 3 * 126;
  static int entradas(const std::string& v) { return 1 + (v.size() + 1 + 31) / 32; }
  int ocupadas() const {
    int n = 0;
    for (auto& ns : dados) for (auto& kv : ns.second) n += entradas(kv.second);
    return n;
  }
  bool gravar(const std::string& ns, const std::string& k, const std::string& v) {
    assert(k.size() <= 15 && v.size() < 4000);
    if (falhar) return false;
    antes();
    // O valor novo é escrito antes de o antigo ser apagado
    int uso = ocupadas() + entradas(v);
    if (uso > LIMITE) return false;
    if (uso > maximo) maximo = uso;
    dados[ns][k] = v;
    return true;
  }
  void apagar(const std::string& ns, const std::string& k) {
    if (!dados[ns].count(k)) return;
    antes();
    dados[ns].erase(k);
  }

 private:
  void antes() {
    if (cortarEm == 0) throw Queda();
    if (cortarEm > 0) cortarEm--;
    gravacoes++;
  }
};
inline Nvs nvs;

class Preferences {
  std::string ns;

 public:
  bool begin(const char* n, bool) { ns = n; return true; }
  bool isKey(const char* k) { return nvs.dados[ns].count(k) > 0; }
  String getString(const char* k, const char* d) { return isKey(k) ? String(nvs.dados[ns][k]) : String(d); }
  size_t putString(const char* k, const String& v) { return nvs.gravar(ns, k, v.v) ? v.length() : 0; }
  unsigned long getULong(const char* k, unsigned long d) { return isKey(k) ? std::stoul(nvs.dados[ns][k]) : d; }
  size_t putULong(const char* k, unsigned long v) { return nvs.gravar(ns, k, std::to_string(v)) ? 4 : 0; }
  bool remove(const char* k) { nvs.apagar(ns, k); return true; }
};
