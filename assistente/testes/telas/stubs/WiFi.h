#pragma once
#include "Arduino.h"
enum { WL_CONNECTED = 3, WIFI_STA = 1, WIFI_SCAN_FAILED = -2, WIFI_AUTH_OPEN = 0 };
enum arduino_event_id_t { ARDUINO_EVENT_WIFI_STA_DISCONNECTED };
struct arduino_event_info_t { struct { int reason; } wifi_sta_disconnected; };
struct IPAddress { String toString() { return "192.168.0.42"; } };
struct WiFiFalso {
  int estado = 0, busca = -1;  // controlados pelo teste
  int status() { return estado; }
  void disconnect() { estado = 0; }
  void begin(const char*, const char* = 0) {}
  void persistent(bool) {}
  void mode(int) {}
  void setAutoReconnect(bool) {}
  template <class F> void onEvent(F) {}
  void scanDelete() {}
  int scanNetworks(bool) { return -1; }
  int scanComplete() { return busca; }
  String SSID() { return "Rede da oficina"; }
  String SSID(int i) {
    const char* n[] = {"Rede da oficina", "Casa_5G", "Vizinho com nome bem comprido", "Cafe", "Fibra", "Loja"};
    return n[i % 6];
  }
  int encryptionType(int) { return 3; }
  IPAddress localIP() { return IPAddress(); }
};
inline WiFiFalso WiFi;
inline void configTime(int, int, const char*, const char*) {}
