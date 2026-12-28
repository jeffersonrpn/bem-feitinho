#pragma once
#include "rede.h"
#include "teclado.h"
#include "standby.h"
#include "app_site.h"

enum { OPCAO_WIFI, OPCAO_SYNC, OPCAO_STANDBY, OPCAO_PERGUNTA, OPCOES };  // linhas do menu de Ajustes
enum TelaAj { AJ_MENU, AJ_SYNC, AJ_STANDBY, AJ_PERGUNTA, AJ_WIFI, AJ_BUSCA, AJ_REDES, AJ_NOME, AJ_SENHA, AJ_CONECTA, AJ_AVISO };
TelaAj aj, depoisAviso;
int ajSel, nRedes;
String redes[21], ssid, senha;
bool aberta[21], redeAberta;
unsigned long ultimoPonto;

bool wifiOcupado() { return aj >= AJ_BUSCA && aj <= AJ_CONECTA; }

// Gato com um balão ao lado e o texto embaixo
void ajCena(uint16_t cor, const char* nome = "Wi-Fi") {
  cena(nome, CENARIO_CONVERSA);
  gato(GATO_AJUSTES_1, 4, 23);
  painel(72, 27, 50, 30, cor);
  tft.fillTriangle(66, 52, 73, 44, 73, 51, cor);
  tft.drawLine(66, 52, 72, 44, TINTA);
  tft.drawLine(66, 52, 72, 51, TINTA);
  caixa();
}
void ajPontos() {
  int p = (millis() / 250) % 4;
  for (int i = 0; i < 4; i++) tft.fillCircle(82 + i * 10, 42, 3, i == p ? AZUL : FEIXE);
}

void aviso(const char* l1, const String& l2, uint16_t cor, TelaAj volta) {
  aj = AJ_AVISO;
  depoisAviso = volta;
  ajCena(cor, volta == AJ_STANDBY ? "Standby" : volta == AJ_PERGUNTA ? "Pergunta" : "Wi-Fi");
  sinalizar(cor == VERDE ? 'v' : '!', 97, 42, PAPEL);
  tft.setTextColor(cor);
  centralizado(l1, 64, 88);
  tft.setTextColor(TINTA);
  centralizado(l2.substring(0, 20).c_str(), 64, 104);
}
void esperando(const char* msg, const String& detalhe) {
  ajCena(PAPEL);
  ajPontos();
  centralizado(msg, 64, 88);
  centralizado(detalhe.substring(0, 20).c_str(), 64, 104);
}
void ajDesenhar() {
  if (aj == AJ_MENU) {
    String it[OPCOES] = {"Wi-Fi", "Sync", String("Standby: ") + STANDBY_NOME[standbyOpcao],
                         String("Pergunta: ") + PERGUNTA_NOME[perguntaOpcao]};
    lista("Ajustes", it, OPCOES, ajSel);
  } else if (aj == AJ_STANDBY) {
    String it[STANDBY_N];
    for (int i = 0; i < STANDBY_N; i++) it[i] = STANDBY_NOME[i];
    lista("Apagar a tela em", it, STANDBY_N, ajSel);
    sinalizar('v', 114, linhaY(standbyOpcao) + 8, VERDE);  // a opção em uso
  } else if (aj == AJ_PERGUNTA) {
    String it[PERGUNTA_N];
    for (int i = 0; i < PERGUNTA_N; i++) it[i] = PERGUNTA_NOME[i];
    lista("Sem toque, perguntar", it, PERGUNTA_N, ajSel);
    sinalizar('v', 114, linhaY(perguntaOpcao) + 8, VERDE);
  } else if (aj == AJ_WIFI) {
    bool on = WiFi.status() == WL_CONNECTED;
    String it[] = {"Buscar redes", "Status", ssidSalvo.length() ? "Esquecer rede" : "(nenhuma salva)"};
    lista(on ? "Wi-Fi: conectado" : "Wi-Fi: desconectado", it, 3, ajSel);
  } else if (aj == AJ_REDES) lista("Escolha a rede", redes, nRedes, ajSel);
}
void ajIr(TelaAj t, int sel = 0) { aj = t; ajSel = sel; ajDesenhar(); }
void ajEntrar() { ajIr(AJ_MENU); }

void buscar() {
  if (WiFi.status() != WL_CONNECTED) WiFi.disconnect();
  WiFi.scanDelete();
  aj = AJ_BUSCA;
  inicio = millis();
  esperando("Buscando redes", "");
  if (WiFi.scanNetworks(true) == WIFI_SCAN_FAILED)
    aviso("Falha na busca", "Tente novamente", VERMELHO, AJ_WIFI);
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
  if (aj == AJ_SYNC) {
    if (!siteEvento(e)) ajIr(AJ_MENU, OPCAO_SYNC);
    return true;
  }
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
        aviso("Senha invalida", "Minimo 8 caracteres", VERMELHO, AJ_SENHA);
      else conectar();
    }
    return true;
  }
  if (aj == AJ_AVISO) {
    if (e.b == CONFIRMAR && depoisAviso == AJ_SENHA) pedirSenha();
    else if (e.b == CONFIRMAR || e.b == VOLTAR) {
      if (depoisAviso == AJ_STANDBY) ajIr(AJ_STANDBY, standbyOpcao);
      else if (depoisAviso == AJ_PERGUNTA) ajIr(AJ_PERGUNTA, perguntaOpcao);
      else ajIr(AJ_WIFI);
    }
    return true;
  }
  if (aj == AJ_BUSCA || aj == AJ_CONECTA) {
    if (e.b == VOLTAR) {
      if (aj == AJ_CONECTA) WiFi.disconnect();
      ajIr(AJ_WIFI);
    }
    return true;
  }
  int n = aj == AJ_MENU ? OPCOES : aj == AJ_STANDBY ? STANDBY_N : aj == AJ_PERGUNTA ? PERGUNTA_N : aj == AJ_WIFI ? 3 : nRedes;
  if (e.b == DIREITA || e.b == ESQUERDA) {
    ajSel = (ajSel + (e.b == DIREITA ? 1 : n - 1)) % n;
    ajDesenhar();
  } else if (e.b == VOLTAR) {
    if (aj == AJ_MENU) return false;
    if (aj == AJ_STANDBY) ajIr(AJ_MENU, OPCAO_STANDBY);
    else if (aj == AJ_PERGUNTA) ajIr(AJ_MENU, OPCAO_PERGUNTA);
    else ajIr(aj == AJ_WIFI ? AJ_MENU : AJ_WIFI);
  } else if (e.b == CONFIRMAR) {
    if (aj == AJ_MENU && ajSel == OPCAO_SYNC) { aj = AJ_SYNC; siteEntrar(); }
    else if (aj == AJ_MENU && ajSel == OPCAO_STANDBY) ajIr(AJ_STANDBY, standbyOpcao);
    else if (aj == AJ_MENU && ajSel == OPCAO_PERGUNTA) ajIr(AJ_PERGUNTA, perguntaOpcao);
    else if (aj == AJ_MENU) ajIr(AJ_WIFI);
    else if (aj == AJ_PERGUNTA) {
      if (perguntaEscolher(ajSel)) ajIr(AJ_MENU, OPCAO_PERGUNTA);
      else aviso("Falha ao guardar", "Tente novamente", VERMELHO, AJ_PERGUNTA);
    }
    else if (aj == AJ_STANDBY) {
      if (standbyEscolher(ajSel)) ajIr(AJ_MENU, OPCAO_STANDBY);
      else aviso("Falha ao guardar", "Tente novamente", VERMELHO, AJ_STANDBY);
    } else if (aj == AJ_WIFI && ajSel == 0) buscar();
    else if (aj == AJ_WIFI && ajSel == 1) {
      if (WiFi.status() == WL_CONNECTED)
        aviso(WiFi.SSID().substring(0, 21).c_str(), WiFi.localIP().toString(), VERDE, AJ_WIFI);
      else aviso("Desconectado", ssidSalvo.length() ? "Salva: " + ssidSalvo : String("Nenhuma rede salva"), AMBAR, AJ_WIFI);
    } else if (aj == AJ_WIFI && ssidSalvo.length()) {
      prefs.clear();
      ssidSalvo = senhaSalva = "";
      WiFi.disconnect();
      aviso("Rede esquecida", "", VERDE, AJ_WIFI);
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
  if (aj == AJ_SYNC) siteAtualizar();
  else if (aj == AJ_BUSCA) {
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
      aviso("Falha na busca", "Tente novamente", VERMELHO, AJ_WIFI);
  } else if (aj == AJ_CONECTA) {
    if (WiFi.status() == WL_CONNECTED) {
      ssidSalvo = ssid;
      senhaSalva = senha;
      bool ok = prefs.putString("ssid", ssid) > 0;
      prefs.putString("senha", senha);
      aviso("Conectado!", ok ? ssid : String("Mas nao foi salva"), VERDE, AJ_WIFI);
      return;
    }
    int m = motivo;
    bool senhaRuim = !redeAberta && (m == 15 || m == 202 || m == 204);
    bool sumiu = m == 201;
    if (senhaRuim || (millis() - inicio > 3000 && sumiu) || millis() - inicio > 15000) {
      WiFi.disconnect();
      if (senhaRuim) aviso("Senha invalida?", "OK: digitar de novo", VERMELHO, AJ_SENHA);
      else if (sumiu) aviso("Rede nao encontrada", "Veja o sinal 2.4G", VERMELHO, AJ_WIFI);
      else aviso("Nao conectou", "Tempo esgotado", VERMELHO, AJ_WIFI);
    } else if (millis() - ultimoPonto > 250) {
      ultimoPonto = millis();
      ajPontos();
    }
  }
}
