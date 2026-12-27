// Teclado reutilizável: tecladoAbrir(), depois tecladoEvento() a cada botão
#pragma once
#include "ui.h"

enum TecladoEstado { TEC_ABERTO, TEC_OK, TEC_CANCELADO };

const char* const CAMADAS[4] = {
  "abcdefghijklmnopqrstuvwxyz", "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  "0123456789", "!\"#$%&'()*+,-./:;<=>?@[\\]^_`{|}~"};
const char* const PROXIMA[4] = {"AB", "12", "#$", "ab"};

String tecTexto, tecNome;
int tecCamada, tecPos;
unsigned int tecMax;

int tecTotal() { return strlen(CAMADAS[tecCamada]) + 3; }  // + camada, espaço, OK

void tecCelula(int i) {
  int n = strlen(CAMADAS[tecCamada]);
  int x = 1 + (i % 7) * 18, y = 32 + (i / 7) * 16;
  tft.fillRect(x, y, 17, 15, i == tecPos ? ST77XX_BLUE : ST77XX_BLACK);
  tft.setTextColor(i < n ? ST77XX_WHITE : ST77XX_YELLOW);
  if (i < n) { tft.setCursor(x + 6, y + 4); tft.print(CAMADAS[tecCamada][i]); }
  else centralizado(i == n ? PROXIMA[tecCamada] : i == n + 1 ? "__" : "OK", x + 9, y + 4);
}
void tecCampo() {
  tft.fillRect(0, 13, 128, 16, ST77XX_BLACK);
  tft.drawRect(0, 13, 128, 16, ST77XX_WHITE);
  tft.setTextColor(ST77XX_WHITE);
  tft.setCursor(4, 17);
  int ini = tecTexto.length() > 19 ? tecTexto.length() - 19 : 0;
  tft.print(tecTexto.substring(ini) + "_");
}
void tecDesenhar() {
  titulo(tecNome.c_str());
  tecCampo();
  for (int i = 0; i < tecTotal(); i++) tecCelula(i);
  rodape("<", "APAGA", "OK", ">");
}
void tecladoAbrir(const String& nome, unsigned int maximo) {
  tecNome = nome.substring(0, 20);
  tecTexto = "";
  tecMax = maximo;
  tecCamada = tecPos = 0;
  tecDesenhar();
}
// Segurar K2 confirma; segurar K3 cancela
TecladoEstado tecladoEvento(Evento e) {
  int antes = tecPos, n = strlen(CAMADAS[tecCamada]);
  if (e.b == DIREITA) tecPos = (tecPos + 1) % tecTotal();
  else if (e.b == ESQUERDA) tecPos = (tecPos + tecTotal() - 1) % tecTotal();
  else if (e.b == VOLTAR) {
    if (e.longo || tecTexto.length() == 0) return TEC_CANCELADO;
    tecTexto.remove(tecTexto.length() - 1);
    tecCampo();
  } else if (e.b == CONFIRMAR) {
    if (e.longo || tecPos == n + 2) return TEC_OK;
    if (tecPos == n) {
      tecCamada = (tecCamada + 1) % 4;
      tecPos = strlen(CAMADAS[tecCamada]);  // continua na tecla de camada
      tecDesenhar();
      return TEC_ABERTO;
    }
    if (tecTexto.length() < tecMax) {
      tecTexto += tecPos < n ? CAMADAS[tecCamada][tecPos] : ' ';
      tecCampo();
    }
  }
  if (antes != tecPos) { tecCelula(antes); tecCelula(tecPos); }
  return TEC_ABERTO;
}
