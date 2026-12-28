// Roda o sketch inteiro no computador, com a biblioteca gráfica verdadeira
#pragma once
#include <signal.h>
#include <unistd.h>
#include <Adafruit_GFX.h>
#include <HTTPClient.h>

int erros = 0;
#define CONFERIR(c) do { if (!(c)) { erros++; printf("ERRO linha %d: %s\n", __LINE__, #c); } } while (0)

// Guarda o que foi escrito na tela e acusa letra fora da borda
struct TelaTeste : GFXcanvas16 {
  std::string texto;
  TelaTeste(int l, int a) : GFXcanvas16(l, a) {}
  void fillScreen(uint16_t c) override { texto.clear(); GFXcanvas16::fillScreen(c); }
  size_t write(uint8_t c) override {
    if (cursor_x < 0 || cursor_x + 5 * textsize_x > 128 || cursor_y < 0 || cursor_y + 7 * textsize_y > 128) {
      erros++;
      printf("ERRO letra '%c' fora da tela em %d,%d depois de \"%s\"\n", c, cursor_x, cursor_y,
             texto.substr(texto.size() > 25 ? texto.size() - 25 : 0).c_str());
    }
    texto += (char)c;
    return GFXcanvas16::write(c);
  }
};
#define GFXcanvas16 TelaTeste
#include "../../assistente.ino"
#undef GFXcanvas16

bool naTela(const char* s) { return tft.texto.find(s) != std::string::npos; }
bool luz() { return saidas[TFT_BLK]; }
bool painelIgual() { return !memcmp(painelImagem, tft.getBuffer(), sizeof(painelImagem)); }

void andar(long ms) {
  for (long i = 0; i < ms; i += 10) {
    relogio += 5; botoesLer();
    relogio += 5; botoesLer();
    loop();
  }
}
// Espera longa, em passos de 1 s
void esperar(long s) {
  while (s-- > 0) { relogio += 1000; loop(); }
}
void apertar(Botao b, bool longo = false) {
  pinos[PINOS[b]] = 1;
  andar(longo ? 700 : 60);
  pinos[PINOS[b]] = 0;
  andar(60);
}
// Executa o pedido de rede pendente, se houver
bool responderRede() {
  if (!tarefaApi) return false;
  auto f = tarefaApi;
  tarefaApi = nullptr;
  f(nullptr);
  andar(20);
  return true;
}
void foto(const char* nome) {
  static int n = 0;
  if (!painelIgual()) { erros++; printf("ERRO painel diferente da memoria: %s\n", nome); }
  char arq[99];
  snprintf(arq, sizeof(arq), "fotos/%02d-%s.ppm", n++, nome);
  FILE* f = fopen(arq, "wb");
  if (!f) return;
  fprintf(f, "P6 128 128 255\n");
  for (uint16_t v : painelImagem) {
    uint8_t c[3] = {(uint8_t)((v >> 11) * 255 / 31), (uint8_t)((v >> 5 & 63) * 255 / 63), (uint8_t)((v & 31) * 255 / 31)};
    fwrite(c, 1, 3, f);
  }
  fclose(f);
}
