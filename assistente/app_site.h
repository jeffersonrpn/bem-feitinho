// Ligação com o site: pareamento e envio das sessões do cronômetro
#pragma once
#include <WiFi.h>
#include <Preferences.h>
#include "ui.h"
#include "api.h"
#include "app_cronometro.h"

enum TelaSite { SITE_STATUS, SITE_CODIGO, SITE_ESPERA, SITE_AVISO };
enum SitePedido { PED_NENHUM, PED_PAREAR, PED_SESSAO };
TelaSite siteTela = SITE_STATUS;
SitePedido sitePedido = PED_NENHUM;
Preferences sitePrefs;
String siteToken;
String siteEnviando;      // uuid da sessão no pedido atual
bool siteParear = false;  // código digitado, esperando a vez
bool siteMudou = false;   // algo na tela de status mudou
bool siteFalhou = false;
const int SITE_DIGITOS = 4;  // tamanho do código de pareamento
char siteCodigo[SITE_DIGITOS + 1];
int siteDigito = 0;
unsigned long siteFalha = 0, siteEspera = 0;  // nova tentativa após uma falha
const char* siteLinha1 = "";
const char* siteLinha2 = "";
uint16_t siteCor = ST77XX_WHITE;

void siteIniciar() {
  sitePrefs.begin("site", false);
  siteToken = sitePrefs.getString("token", "");
  configTime(0, 0, "pool.ntp.org", "time.google.com");  // UTC, para o campo "fim"
}

// ---------- Telas ----------
void siteDesenhar() {
  siteMudou = false;
  titulo("Site");
  if (siteTela == SITE_AVISO) {
    tft.setTextColor(siteCor);
    centralizado(siteLinha1, 64, 45);
    tft.setTextColor(ST77XX_WHITE);
    centralizado(siteLinha2, 64, 62);
    rodape("", "VOLTA", "OK", "");
  } else if (siteTela == SITE_ESPERA) {
    centralizado("Pareando...", 64, 50);
    rodape("", "VOLTA", "", "");
  } else if (siteTela == SITE_CODIGO) {
    centralizado("Codigo do site", 64, 24);
    const int x0 = 64 - SITE_DIGITOS * 6;
    tft.setTextSize(2);
    for (int i = 0; i < SITE_DIGITOS; i++) {
      tft.setTextColor(i == siteDigito ? ST77XX_YELLOW : ST77XX_WHITE);
      tft.setCursor(x0 + i * 12, 48);
      tft.print(siteCodigo[i]);
    }
    tft.setTextSize(1);
    tft.fillRect(x0 + siteDigito * 12, 66, 10, 2, ST77XX_YELLOW);
    rodape("-", "VOLTA", "OK", "+");
  } else {
    unsigned long total;
    char l[24];
    bool pareado = siteToken.length() > 0;
    tft.setTextColor(pareado ? ST77XX_GREEN : ST77XX_YELLOW);
    centralizado(pareado ? "Pareado" : "Nao pareado", 64, 24);
    tft.setTextColor(ST77XX_WHITE);
    int n = cronQuantas(&total);
    snprintf(l, sizeof(l), "Para enviar: %d", n);
    centralizado(l, 64, 42);
    if (sitePedido == PED_SESSAO) centralizado("Enviando...", 64, 60);
    else if (siteFalhou && n) centralizado("Tentara de novo", 64, 60);
    centralizado(pareado ? "OK: enviar agora" : "OK: digitar codigo", 64, 80);
    if (pareado) centralizado("Segure OK: parear", 64, 94);
    rodape("", "VOLTA", "OK", "");
  }
}
void siteAviso(const char* l1, const char* l2, uint16_t cor) {
  siteLinha1 = l1;
  siteLinha2 = l2;
  siteCor = cor;
  siteTela = SITE_AVISO;
  siteMudou = true;
}
void siteEntrar() { siteDesenhar(); }

// ---------- Respostas ----------
void siteTentarJa() { siteFalhou = false; siteEspera = 0; }

void siteRespostaParear() {
  String token = apiCampo("token"), erro = apiCampo("erro");
  if (apiStatus == 201 && token.length()) {
    siteToken = token;
    siteTentarJa();
    if (sitePrefs.putString("token", token) > 0) siteAviso("Pareado!", "Envio automatico", ST77XX_GREEN);
    else siteAviso("Pareado!", "Mas nao foi salvo", ST77XX_YELLOW);
  } else if (erro == "codigo_invalido" || erro == "requisicao_invalida")
    siteAviso("Codigo invalido", "Gere outro no site", ST77XX_RED);
  else if (apiStatus < 0) siteAviso("Sem conexao", "Tente de novo", ST77XX_RED);
  else siteAviso("Falha no site", "Gere outro codigo", ST77XX_RED);
}
void siteRespostaSessao() {
  String erro = apiCampo("erro");
  // Confere o corpo: só apaga a sessão se o site confirmou este id
  if ((apiStatus == 201 || apiStatus == 200) && apiCampo("id") == siteEnviando) {
    cronRemover(siteEnviando);
    siteTentarJa();
  } else if (apiStatus == 400 && erro == "requisicao_invalida") {
    // Não adianta reenviar: guarda a última recusada à parte e segue a fila
    sitePrefs.putString("recusada", cronPrimeira());
    cronRemover(siteEnviando);
    siteTentarJa();
  } else if (apiStatus == 401 && erro == "token_invalido") {
    siteToken = "";
    sitePrefs.remove("token");
    // Não interrompe quem já está digitando ou enviando um código novo
    if (siteTela == SITE_STATUS) siteAviso("Pareamento desfeito", "Pareie de novo", ST77XX_YELLOW);
  } else {
    // 30 s, 1 min, 2 min... até 16 min
    siteEspera = siteEspera == 0 ? 30000 : siteEspera < 960000 ? siteEspera * 2 : siteEspera;
    siteFalha = millis();
    siteFalhou = true;
  }
}

// Chamado sempre no loop: trata a resposta e inicia o próximo pedido
void siteManter() {
  if (apiEstado == API_OCUPADA) return;
  if (apiEstado == API_PRONTA) {
    if (sitePedido == PED_PAREAR) siteRespostaParear();
    else if (sitePedido == PED_SESSAO) siteRespostaSessao();
    sitePedido = PED_NENHUM;
    siteMudou = true;
    apiEstado = API_LIVRE;
  }
  bool on = WiFi.status() == WL_CONNECTED;
  if (siteParear) {
    siteParear = false;
    if (!on) { siteAviso("Sem Wi-Fi", "Veja em Ajustes", ST77XX_RED); return; }
    sitePedido = PED_PAREAR;
    apiEnviar("/api/dispositivo/parear", "{\"codigo\":\"" + String(siteCodigo) + "\"}", "");
    return;
  }
  if (!on || !siteToken.length() || !cronFila.length()) return;
  if (siteFalhou && millis() - siteFalha < siteEspera) return;
  // Linha da fila: uuid,segundos[,fim]
  String s = cronPrimeira();
  int v = s.indexOf(','), f = s.indexOf(',', v + 1);
  siteEnviando = s.substring(0, v);
  String corpo = "{\"id\":\"" + siteEnviando + "\",\"segundos\":" + s.substring(v + 1, f < 0 ? s.length() : f);
  if (f >= 0) corpo += ",\"fim\":" + s.substring(f + 1);
  sitePedido = PED_SESSAO;
  siteMudou = true;
  apiEnviar("/api/dispositivo/sessoes", corpo + "}", siteToken);
}

// ---------- Botões ----------
void siteAbrirCodigo() {
  memset(siteCodigo, '0', SITE_DIGITOS);
  siteCodigo[SITE_DIGITOS] = 0;
  siteDigito = 0;
  siteTela = SITE_CODIGO;
}
// Retorna false para sair do app; um pareamento em andamento continua fora dele
bool siteEvento(Evento e) {
  if (siteTela == SITE_ESPERA) return e.b != VOLTAR;
  if (siteTela == SITE_AVISO) {
    if (e.b != CONFIRMAR && e.b != VOLTAR) return true;
    siteTela = SITE_STATUS;
  } else if (siteTela == SITE_CODIGO) {
    char& d = siteCodigo[siteDigito];
    if (e.b == DIREITA) d = d == '9' ? '0' : d + 1;
    else if (e.b == ESQUERDA) d = d == '0' ? '9' : d - 1;
    else if (e.b == VOLTAR) {
      if (e.longo || siteDigito == 0) siteTela = SITE_STATUS;
      else siteDigito--;
    } else if (siteDigito < SITE_DIGITOS - 1) siteDigito++;
    else { siteParear = true; siteTela = SITE_ESPERA; }
  } else {
    if (e.b == VOLTAR) return false;
    if (e.b != CONFIRMAR) return true;
    if (e.longo || !siteToken.length()) siteAbrirCodigo();
    else siteTentarJa();
  }
  siteDesenhar();
  return true;
}
void siteAtualizar() {
  if (siteMudou) siteDesenhar();
}
