#pragma once
#include <WiFi.h>
#include <Preferences.h>
#include "teclado.h"

enum TelaAj { AJ_MENU, AJ_WIFI, AJ_BUSCA, AJ_REDES, AJ_NOME, AJ_SENHA, AJ_CONECTA, AJ_AVISO };
TelaAj aj, depoisAviso;
int ajSel, nRedes;
String redes[21], ssid, senha, ssidSalvo, senhaSalva;
bool aberta[21], redeAberta;
unsigned long inicio, ultimaTentativa, ultimoPonto;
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
// Chamado sempre no loop: reconecta a rede salva a cada 30 s
void wifiManter(bool ocupado) {
  if (!ocupado && ssidSalvo.length() && WiFi.status() != WL_CONNECTED &&
      millis() - ultimaTentativa > 30000) wifiTentar(ssidSalvo, senhaSalva);
}
bool wifiOcupado() { return aj >= AJ_BUSCA && aj <= AJ_CONECTA; }

void aviso(const char* l1, const String& l2, uint16_t cor, TelaAj volta) {
  aj = AJ_AVISO;
  depoisAviso = volta;
  titulo("Wi-Fi");
  tft.fillCircle(64, 40, 12, cor);
  tft.setTextColor(cor);
  centralizado(l1, 64, 62);
  tft.setTextColor(ST77XX_WHITE);
  centralizado(l2.substring(0, 21).c_str(), 64, 80);
  rodape("", "VOLTA", "OK", "");
}
void esperando(const char* msg, const String& detalhe) {
  titulo("Wi-Fi");
  centralizado(msg, 64, 45);
  centralizado(detalhe.substring(0, 21).c_str(), 64, 62);
  rodape("", "CANCELA", "", "");
}
void ajDesenhar() {
  if (aj == AJ_MENU) {
    String it[] = {"Wi-Fi"};
    lista("Ajustes", it, 1, ajSel);
  } else if (aj == AJ_WIFI) {
    bool on = WiFi.status() == WL_CONNECTED;
    String it[] = {"Buscar redes", "Status", ssidSalvo.length() ? "Esquecer rede" : "(nenhuma salva)"};
    lista(on ? "Wi-Fi: conectado" : "Wi-Fi: desconectado", it, 3, ajSel);
  } else if (aj == AJ_REDES) lista("Escolha a rede", redes, nRedes, ajSel);
}
void ajIr(TelaAj t) { aj = t; ajSel = 0; ajDesenhar(); }
void ajEntrar() { ajIr(AJ_MENU); }

void buscar() {
  if (WiFi.status() != WL_CONNECTED) WiFi.disconnect();
  WiFi.scanDelete();
  aj = AJ_BUSCA;
  inicio = millis();
  esperando("Buscando redes", "");
  if (WiFi.scanNetworks(true) == WIFI_SCAN_FAILED)
    aviso("Falha na busca", "Tente novamente", ST77XX_RED, AJ_WIFI);
}
void conectar() {
  aj = AJ_CONECTA;
  esperando("Conectando", ssid);
  wifiTentar(ssid, senha);
}
void pedirSenha() {
  aj = AJ_SENHA;
  tecladoAbrir("Senha: " + ssid, 63);
}

// Retorna false para sair do app
bool ajEvento(Evento e) {
  if (aj == AJ_NOME || aj == AJ_SENHA) {
    TecladoEstado r = tecladoEvento(e);
    if (r == TEC_CANCELADO) ajIr(AJ_WIFI);
    else if (r == TEC_OK && aj == AJ_NOME) {
      if (tecTexto.length() == 0) return true;
      ssid = tecTexto;
      redeAberta = false;
      pedirSenha();
    } else if (r == TEC_OK) {
      senha = tecTexto;
      // em "Outra rede", senha vazia significa rede aberta
      if (senha.length() > 0 && senha.length() < 8)
        aviso("Senha invalida", "Minimo 8 caracteres", ST77XX_RED, AJ_SENHA);
      else conectar();
    }
    return true;
  }
  if (aj == AJ_AVISO) {
    if (e.b == CONFIRMAR && depoisAviso == AJ_SENHA) pedirSenha();
    else if (e.b == CONFIRMAR || e.b == VOLTAR) ajIr(AJ_WIFI);
    return true;
  }
  if (aj == AJ_BUSCA || aj == AJ_CONECTA) {
    if (e.b == VOLTAR) {
      if (aj == AJ_CONECTA) WiFi.disconnect();
      ajIr(AJ_WIFI);
    }
    return true;
  }
  int n = aj == AJ_MENU ? 1 : aj == AJ_WIFI ? 3 : nRedes;
  if (e.b == DIREITA || e.b == ESQUERDA) {
    ajSel = (ajSel + (e.b == DIREITA ? 1 : n - 1)) % n;
    ajDesenhar();
  } else if (e.b == VOLTAR) {
    if (aj == AJ_MENU) return false;
    ajIr(aj == AJ_WIFI ? AJ_MENU : AJ_WIFI);
  } else if (e.b == CONFIRMAR) {
    if (aj == AJ_MENU) ajIr(AJ_WIFI);
    else if (aj == AJ_WIFI && ajSel == 0) buscar();
    else if (aj == AJ_WIFI && ajSel == 1) {
      if (WiFi.status() == WL_CONNECTED)
        aviso(WiFi.SSID().substring(0, 21).c_str(), WiFi.localIP().toString(), ST77XX_GREEN, AJ_WIFI);
      else aviso("Desconectado", ssidSalvo.length() ? "Salva: " + ssidSalvo : String("Nenhuma rede salva"), ST77XX_YELLOW, AJ_WIFI);
    } else if (aj == AJ_WIFI && ssidSalvo.length()) {
      prefs.clear();
      ssidSalvo = senhaSalva = "";
      WiFi.disconnect();
      aviso("Rede esquecida", "", ST77XX_GREEN, AJ_WIFI);
    } else if (aj == AJ_REDES) {
      if (ajSel == nRedes - 1) { aj = AJ_NOME; tecladoAbrir("Nome da rede", 32); return true; }
      ssid = redes[ajSel];
      redeAberta = aberta[ajSel];
      senha = "";
      if (ssid == ssidSalvo) { senha = senhaSalva; conectar(); }
      else if (redeAberta) conectar();
      else pedirSenha();
    }
  }
  return true;
}
void ajAtualizar() {
  if (aj == AJ_BUSCA) {
    int q = WiFi.scanComplete();
    if (q >= 0) {
      nRedes = 0;
      for (int i = 0; i < q && nRedes < 20; i++) {
        String s = WiFi.SSID(i);
        bool repetida = s.length() == 0;
        for (int j = 0; j < nRedes; j++) if (redes[j] == s) repetida = true;
        if (repetida) continue;
        redes[nRedes] = s;
        aberta[nRedes++] = WiFi.encryptionType(i) == WIFI_AUTH_OPEN;
      }
      redes[nRedes++] = "Outra rede...";
      ajIr(AJ_REDES);
    } else if (q == WIFI_SCAN_FAILED || millis() - inicio > 15000)
      aviso("Falha na busca", "Tente novamente", ST77XX_RED, AJ_WIFI);
  } else if (aj == AJ_CONECTA) {
    if (WiFi.status() == WL_CONNECTED) {
      ssidSalvo = ssid;
      senhaSalva = senha;
      bool ok = prefs.putString("ssid", ssid) > 0;
      prefs.putString("senha", senha);
      aviso("Conectado!", ok ? ssid : String("Mas nao foi salva"), ST77XX_GREEN, AJ_WIFI);
      return;
    }
    int m = motivo;
    bool senhaRuim = !redeAberta && (m == 15 || m == 202 || m == 204);
    bool sumiu = m == 201;
    if (senhaRuim || (millis() - inicio > 3000 && sumiu) || millis() - inicio > 15000) {
      WiFi.disconnect();
      if (senhaRuim) aviso("Senha invalida?", "OK: digitar de novo", ST77XX_RED, AJ_SENHA);
      else if (sumiu) aviso("Rede nao encontrada", "Verifique o sinal 2.4G", ST77XX_RED, AJ_WIFI);
      else aviso("Nao conectou", "Tempo esgotado", ST77XX_RED, AJ_WIFI);
    } else if (millis() - ultimoPonto > 250) {
      ultimoPonto = millis();
      int p = (millis() / 250) % 5;
      for (int i = 0; i < 5; i++)
        tft.fillCircle(40 + i * 12, 86, 3, i == p ? ST77XX_CYAN : ST77XX_BLUE);
    }
  }
}
