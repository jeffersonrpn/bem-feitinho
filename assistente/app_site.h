// Tela Sync. O pareamento e os envios ficam em sincronia.h
#pragma once
#include "ui.h"
#include "sincronia.h"

enum TelaSite { SITE_STATUS, SITE_CODIGO, SITE_ESPERA, SITE_AVISO };
TelaSite siteTela = SITE_STATUS;
unsigned int siteVersao = 0;
const int SITE_DIGITOS = 4;  // tamanho do código de pareamento
char siteCodigo[SITE_DIGITOS + 1];
int siteDigito = 0;
const char* siteLinha1 = "";
const char* siteLinha2 = "";
uint16_t siteCor = TINTA;
unsigned long siteQuadro = 0;
TelaSite siteDesenhada = SITE_STATUS;

// ---------- Telas ----------
// O visor do gato projeta um feixe com o alvo; o sinal no centro mostra o estado
void siteCena(char sinal, uint16_t cor, bool animado) {
  int f = animado ? siteQuadro % 4 : 0;
  cena("Sync", 56);
  tft.fillTriangle(44, 37, 127, 17, 127, 63, FEIXE);
  gato(siteQuadro % 2 ? SYNC_1 : SYNC_0, 0, 17);
  // Cantos do alvo
  const int cx = 101, cy = 40, m = 14 + f % 2;
  for (int i = 0; i < 4; i++) {
    int sx = i % 2 ? 1 : -1, sy = i / 2 ? 1 : -1;
    int x = cx + sx * m, y = cy + sy * m;
    tft.fillRect(sx > 0 ? x - 6 : x, sy > 0 ? y - 1 : y, 7, 2, AZUL);
    tft.fillRect(sx > 0 ? x - 1 : x, sy > 0 ? y - 6 : y, 2, 7, AZUL);
  }
  if (animado) {
    // Losangos viajando pelo feixe
    for (int i = 0; i < 3; i++) {
      int x = 66 + (i * 22 + f * 6) % 60, y = cy + (i - 1) * (x - 44) / 6;
      tft.drawLine(x - 3, y, x, y - 3, AZUL); tft.drawLine(x, y - 3, x + 3, y, AZUL);
      tft.drawLine(x + 3, y, x, y + 3, AZUL); tft.drawLine(x, y + 3, x - 3, y, AZUL);
    }
  } else {
    tft.fillCircle(cx, cy, 9, cor);
    sinalizar(sinal, cx, cy, PAPEL);
  }
  painel(2, 67, 124, 45, PAPEL);
  tft.setTextColor(TINTA);
}
void siteDesenhar() {
  siteVersao = trabVersao();
  siteQuadro = millis() / 300;
  siteDesenhada = siteTela;
  if (siteTela == SITE_AVISO) {
    siteCena(siteCor == VERDE ? 'v' : '!', siteCor, false);
    tft.setTextColor(siteCor);
    centralizado(siteLinha1, 64, 78);
    tft.setTextColor(TINTA);
    centralizado(siteLinha2, 64, 94);
    rodape("", "VOLTA", "OK", "");
  } else if (siteTela == SITE_ESPERA) {
    siteCena(' ', AZUL, true);
    centralizado("Pareando...", 64, 86);
    rodape("", "VOLTA", "", "");
  } else if (siteTela == SITE_CODIGO) {
    siteCena('?', AZUL, false);
    centralizado("Codigo do site", 64, 72);
    const int x0 = 64 - SITE_DIGITOS * 9;
    tft.setTextSize(2);
    for (int i = 0; i < SITE_DIGITOS; i++) {
      painel(x0 + i * 18, 84, 17, 23, i == siteDigito ? AMARELO : CREME);
      tft.setTextColor(TINTA);
      tft.setCursor(x0 + i * 18 + 4, 88);
      tft.print(siteCodigo[i]);
    }
    tft.setTextSize(1);
    rodape("-", "VOLTA", "OK", "+");
  } else {
    char l[24];
    bool pareado = sincPareado(), enviando = sincEnviando(), falhou = sincFalhou();
    int n = filaQuantas();
    uint16_t cor = enviando ? AZUL : pareado && !falhou ? VERDE : AMBAR;
    siteCena(!pareado ? '?' : falhou ? '!' : 'v', cor, enviando);
    tft.setTextColor(cor);
    centralizado(enviando ? "Enviando..." : !pareado ? "Nao pareado" : falhou ? "Tentara de novo" : "Pareado", 64, 71);
    tft.setTextColor(TINTA);
    snprintf(l, sizeof(l), "Para enviar: %d", n);
    centralizado(l, 64, 81);
    centralizado(pareado ? "OK: enviar agora" : "OK: digitar codigo", 64, 92);
    if (pareado) centralizado("Segure OK: parear", 64, 102);
    rodape("", "VOLTA", "OK", "");
  }
}
void siteAviso(const char* l1, const char* l2, uint16_t cor) {
  siteLinha1 = l1;
  siteLinha2 = l2;
  siteCor = cor;
  siteTela = SITE_AVISO;
}

// Mostra o resultado do pareamento quando ele chega
void siteResultado() {
  SincPareamento r = sincResultado();
  if (r == PAREAR_NADA || r == PAREAR_ESPERA) return;
  // Não interrompe quem já está digitando um código novo
  if (r == PAREAR_DESFEITO && siteTela != SITE_STATUS) return;
  if (r == PAREAR_OK) siteAviso("Pareado!", "Envio automatico", VERDE);
  else if (r == PAREAR_NAO_SALVO) siteAviso("Pareado!", "Mas nao foi salvo", AMBAR);
  else if (r == PAREAR_SEM_WIFI) siteAviso("Sem Wi-Fi", "Veja em Ajustes", VERMELHO);
  else if (r == PAREAR_CODIGO_INVALIDO) siteAviso("Codigo invalido", "Gere outro no site", VERMELHO);
  else if (r == PAREAR_SEM_CONEXAO) siteAviso("Sem conexao", "Tente de novo", VERMELHO);
  else if (r == PAREAR_DESFEITO) siteAviso("Pareamento desfeito", "Pareie de novo", AMBAR);
  else siteAviso("Falha no site", "Gere outro codigo", VERMELHO);
  sincVisto();
}

// ---------- Botões ----------
void siteAbrirCodigo() {
  memset(siteCodigo, '0', SITE_DIGITOS);
  siteCodigo[SITE_DIGITOS] = 0;
  siteDigito = 0;
  siteTela = SITE_CODIGO;
}
void siteEntrar() {
  siteResultado();
  siteDesenhar();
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
    else { sincParear(siteCodigo); siteTela = SITE_ESPERA; }
  } else {
    if (e.b == VOLTAR) return false;
    if (e.b != CONFIRMAR) return true;
    if (e.longo || !sincPareado()) siteAbrirCodigo();
    else sincAgora();
  }
  siteDesenhar();
  return true;
}
void siteAtualizar() {
  siteResultado();
  if (trabVersao() != siteVersao || siteTela != siteDesenhada || millis() / 300 != siteQuadro) siteDesenhar();
}
