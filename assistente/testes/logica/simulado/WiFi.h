#pragma once
enum { WL_CONNECTED = 3, WL_DISCONNECTED = 6 };
struct WiFiSimulado {
  bool ligado = true;
  int status() { return ligado ? WL_CONNECTED : WL_DISCONNECTED; }
};
inline WiFiSimulado WiFi;
