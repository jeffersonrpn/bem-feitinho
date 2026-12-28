// Conexão Wi-Fi, sem telas. Não renomear para wifi.h: no Windows conflita com WiFi.h
#pragma once
#include <WiFi.h>
#include <Preferences.h>

String ssidSalvo, senhaSalva;
unsigned long inicio, ultimaTentativa;
volatile int motivo = 0;  // motivo da última queda
Preferences prefs;

void wifiTentar(const String& s, const String& p) {
  WiFi.disconnect();
  delay(100);
  motivo = 0;
  if (p.length()) WiFi.begin(s.c_str(), p.c_str());
  else WiFi.begin(s.c_str());
  inicio = ultimaTentativa = millis();
}
void wifiIniciar() {
  prefs.begin("wifi", false);
  ssidSalvo = prefs.getString("ssid", "");
  senhaSalva = prefs.getString("senha", "");
  WiFi.persistent(false);
  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(false);  // reconexão controlada por nós
  WiFi.onEvent([](arduino_event_id_t ev, arduino_event_info_t info) {
    if (ev == ARDUINO_EVENT_WIFI_STA_DISCONNECTED)
      motivo = info.wifi_sta_disconnected.reason;
  });
  if (ssidSalvo.length()) wifiTentar(ssidSalvo, senhaSalva);
}
// Chamado sempre no loop: reconecta a rede salva a cada 30 s, ou 5 min com a tela apagada.
// Cada tentativa gasta energia e segura o loop por 100 ms
void wifiManter(bool ocupado, bool descanso) {
  if (!ocupado && ssidSalvo.length() && WiFi.status() != WL_CONNECTED &&
      millis() - ultimaTentativa > (descanso ? 300000 : 30000)) wifiTentar(ssidSalvo, senhaSalva);
}
