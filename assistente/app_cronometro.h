// Telas do app Hora do Crochê: escolher o projeto, cronometrar, criar, renomear e concluir.
// O tempo, a fila e os projetos ficam em trabalho.h
#pragma once
#include "ui.h"
#include "trabalho.h"
#include "sincronia.h"
#include "teclado.h"

enum TelaCron { CRON_LISTA, CRON_TEMPO, CRON_NOVO, CRON_NOME, CRON_CONCLUIR };
TelaCron cronTela = CRON_LISTA;
int cronSel = 0;    // linha: os projetos, depois "Sem projeto" e "+ Novo projeto"
int cronSelDe = 0;  // quantos projetos havia quando a linha foi destacada
String cronSelId;   // projeto destacado; a lista pode mudar de ordem ao ser atualizada
String cronNomeId;  // projeto que está mudando de nome
unsigned long cronTocado = 0;  // último botão, para a dica da lista
bool cronDicaNaTela = false;
const char* cronAviso = "";  // última ação que deu certo, até o próximo botão
unsigned long cronQuadro = 0, cronDesenhado = 0;
unsigned int cronVersao = 0;

void cronAvisar(const char* s) { cronAviso = s; }
// O texto e a cor do aviso atual; um problema em trabalho.h vem primeiro
const char* cronAvisoTexto() { return trabAviso()[0] ? trabAviso() : cronAviso; }
uint16_t cronAvisoCor() { return trabAviso()[0] ? VERMELHO : VERDE; }

// "Total: 12:34:56". As horas não têm limite
void cronHora(char* s, size_t n, const char* antes, unsigned long t) {
  snprintf(s, n, "%s%02lu:%02lu:%02lu", antes, t / 3600, t / 60 % 60, t % 60);
}
void cronBalao(uint16_t fundo, char sinal, uint16_t cor) {
  painel(80, 25, 32, 26, fundo);
  tft.fillTriangle(74, 49, 81, 41, 81, 47, fundo);
  tft.drawLine(74, 49, 80, 41, TINTA);
  tft.drawLine(74, 49, 80, 47, TINTA);
  sinalizar(sinal, 96, 38, cor);
}

// O projeto saiu da lista no site, mas a parte atual ainda é dele
bool cronSaiu() { return projAtual() < 0 && projEscolhido.length(); }

// ---------- Lista de projetos ----------
int cronLinhas() { return projQuantos() + 2; }
bool cronNovoDestacado() { return cronSel > projQuantos(); }
int cronLinhaDe(int projeto) { return projeto < 0 ? projQuantos() : projeto; }
void cronDestacar(int linha) {
  cronSel = linha;
  cronSelDe = projQuantos();
  cronSelId = projId(linha);
}
// Mantém o destaque na mesma opção quando a lista muda
void cronReencontrar() {
  if (!cronSelId.length()) { cronDestacar(cronSel + projQuantos() - cronSelDe); return; }
  for (int i = 0; i < projQuantos(); i++)
    if (cronSelId == projId(i)) { cronDestacar(i); return; }
  cronDestacar(cronLinhaDe(-1));  // concluído ou excluído no site
}
// Com um projeto destacado e 2 segundos sem toque, o título ensina a renomear
bool cronDica() {
  return cronTela == CRON_LISTA && cronSel < projQuantos() && millis() - cronTocado >= 2000;
}
void cronDesenharLista() {
  cronReencontrar();
  cronDicaNaTela = cronDica();
  titulo(cronDicaNaTela ? "Segure OK: renomear" : "Qual projeto?");
  int ini = listaInicio(cronSel), n = projQuantos();
  for (int i = ini; i < cronLinhas() && i < ini + LINHAS; i++) {
    int y = linhaY(i - ini);
    String s = i < n ? projNome(i) : i == n ? String("Sem projeto") : String("+ Novo projeto");
    item(y, s.substring(0, 19).c_str(), i == cronSel);
    // Parte aberta neste projeto
    if (trabEstado() != PARADO && i == cronLinhaDe(projAtual()) && !cronSaiu())
      tft.fillRect(3, y + 3, 3, 11, trabEstado() == RODANDO ? VERDE : AMBAR);
  }
  if (cronAvisoTexto()[0]) {
    painel(2, 1, 124, 14, cronAvisoCor());
    tft.setTextColor(PAPEL);
    centralizado(cronAvisoTexto(), 64, 4);
  }
}

const char* const CONCLUIR = "DIREITA: concluir";

// ---------- Cronômetro esquecido ----------
// Telas de cor cheia e sem o gato: ele não está trabalhando nem dormindo (pausa da pessoa)
void cronGrande(const char* s, int y) {
  tft.setTextSize(2);
  tft.setCursor(65 - (int)strlen(s) * 6, y);
  tft.print(s);
  tft.setTextSize(1);
}
// Aparece por cima de qualquer app
void cronDesenharPergunta() {
  char t[32];
  tft.fillScreen(AMARELO);
  tft.setTextColor(TINTA);
  tft.setTextSize(5);
  tft.setCursor(52, 5);
  tft.print('?');
  tft.setTextSize(1);
  centralizado("Ainda crochetando?", 64, 50);
  centralizado(trabNome().substring(0, 19).c_str(), 64, 62);
  cronHora(t, sizeof(t), "", trabSegundos());
  cronGrande(t, 74);
  tft.setTextColor(VERMELHO);
  unsigned long r = trabResta();
  snprintf(t, sizeof(t), "Pausa em %02lu:%02lu", r / 60, r % 60);
  centralizado(t, 64, 94);
  tft.setTextColor(TINTA);
  centralizado("OK: continuar", 64, 107);
  centralizado("VOLTAR: pausar", 64, 118);
}
// O aparelho pausou por conta própria. Fica até a pessoa continuar, guardar ou apagar
void cronDesenharSozinho() {
  char t[32];
  bool limite = trabSegundos() >= PARTE_LIMITE;
  tft.fillScreen(TINTA);
  tft.fillRoundRect(46, 5, 13, 30, 3, AMARELO);
  tft.fillRoundRect(69, 5, 13, 30, 3, AMARELO);
  tft.setTextColor(AMARELO);
  centralizado("PAUSADO SOZINHO", 64, 40);
  tft.setTextColor(PAPEL);
  centralizado(cronAvisoTexto()[0] ? cronAvisoTexto() : limite ? "Limite de 24 horas" : "Ninguem respondeu", 64, 51);
  tft.setTextColor(FEIXE);
  centralizado(trabNome().substring(0, 19).c_str(), 64, 62);
  tft.setTextColor(PAPEL);
  cronHora(t, sizeof(t), "", trabSegundos());
  cronGrande(t, 73);
  if (!limite) centralizado("OK: continuar", 64, 92);
  centralizado("Segure OK: guardar", 64, 101);
  centralizado("Segure VOLTAR: apagar", 64, 110);
  if (projAtual() >= 0) centralizado(CONCLUIR, 64, 119);
}

// ---------- Cronômetro ----------
void cronDesenharTempo() {
  if (trabPausouSozinho()) { cronDesenharSozinho(); return; }
  TrabEstado e = trabEstado();
  char t[32];
  cena(trabNome().substring(0, 19).c_str(), CENARIO_CRONOMETRO);
  const uint8_t* passos[4] = {GATO_CROCHE_1, GATO_CROCHE_2, GATO_CROCHE_3, GATO_CROCHE_2};
  gato(e == PAUSADO ? GATO_CROCHE_PAUSA : passos[e == RODANDO ? cronQuadro % 4 : 0], 35, 35);
  if (e == PAUSADO) {
    tft.setTextColor(ROXO);
    centralizado("z", 92, 47);
    centralizado("Z", 99, 41);
  }
  // Tempo da parte, com o sinal de rodando ou pausado ao lado
  painel(2, 17, 124, 20, PAPEL);
  if (e == RODANDO) tft.fillTriangle(6, 23, 6, 31, 11, 27, VERDE);
  else if (e == PAUSADO) { tft.fillRect(6, 23, 2, 9, AMBAR); tft.fillRect(10, 23, 2, 9, AMBAR); }
  cronHora(t, sizeof(t), "", trabSegundos());
  tft.setTextSize(2);
  tft.setTextColor(e == RODANDO ? VERDE : TINTA);
  tft.setCursor(65 - (int)strlen(t) * 6, 20);
  tft.print(t);
  tft.setTextSize(1);
  tft.setTextColor(TINTA);
  if (cronAvisoTexto()[0]) {
    tft.setTextColor(cronAvisoCor());
    centralizado(cronAvisoTexto(), 64, 98);
    tft.setTextColor(TINTA);
  } else if (e == RODANDO) centralizado("Crochetando...", 64, 98);
  else if (e == PAUSADO) {
    centralizado("Segure OK: guardar", 64, 89);
    centralizado("Segure VOLTAR: apagar", 64, 98);
    if (projAtual() >= 0) centralizado(CONCLUIR, 64, 107);
  } else {
    centralizado("OK para iniciar", 64, 93);
    if (projAtual() >= 0) centralizado(CONCLUIR, 64, 104);
  }
  // Total do projeto, já com a parte atual
  cronHora(t, sizeof(t), projEscolhido.length() ? "Total: " : "A enviar: ", trabTotal());
  centralizado(t, 64, 118);
}

// ---------- Confirmações ----------
void cronConfirmar(const char* pergunta, const String& projeto, const char* nota) {
  cena("Hora do Croch\x88", CENARIO_CONVERSA);
  gato(GATO_CROCHE_1, 14, 23);
  cronBalao(PAPEL, '?', AZUL);
  caixa();
  centralizado(pergunta, 64, 82);
  tft.setTextColor(AZUL);
  centralizado(projeto.substring(0, 19).c_str(), 64, 96);
  bool aviso = cronAvisoTexto()[0];
  tft.setTextColor(aviso ? cronAvisoCor() : TINTA);
  centralizado(aviso ? cronAvisoTexto() : nota, 64, 110);
}

void cronDesenhar() {
  cronQuadro = millis() / 250;
  cronDesenhado = trabSegundos();
  if (cronTela == CRON_LISTA) cronDesenharLista();
  else if (cronTela == CRON_TEMPO) cronDesenharTempo();
  else if (cronTela == CRON_NOVO) cronConfirmar("Criar projeto?", projNomeNovo(), "");
  else if (cronTela == CRON_NOME) tecDesenhar();
  else cronConfirmar("Concluir projeto?", trabNome(), trabEstado() == PARADO ? "Ele sai da lista" : "O tempo sera salvo");
  cronVersao = trabVersao();
}

void cronAbrirLista() {
  cronTela = CRON_LISTA;
  cronTocado = millis();
  cronDestacar(cronLinhaDe(projAtual()));
}
// Abre direto no cronômetro, por exemplo depois da pergunta de tempo esquecido
void cronAbrirTempo() {
  cronAviso = "";
  cronTela = CRON_TEMPO;
  cronDesenhar();
}
void cronEntrar() {
  cronAviso = "";
  sincAbrirApp();
  cronAbrirLista();
  if (cronSaiu()) cronTela = CRON_TEMPO;  // ele não está na lista, e a parte precisa ser guardada
  cronDesenhar();
}

// ---------- Botões ----------
bool cronEventoLista(Evento e) {
  if (e.b == VOLTAR) return false;
  if (e.b == DIREITA) cronDestacar((cronSel + 1) % cronLinhas());
  else if (e.b == ESQUERDA) cronDestacar((cronSel + cronLinhas() - 1) % cronLinhas());
  else if (cronNovoDestacado()) cronTela = CRON_NOVO;
  else if (e.longo && cronSel < projQuantos()) {
    cronNomeId = projId(cronSel);
    cronTela = CRON_NOME;
    tecladoAbrir("Nome do projeto", PROJ_NOME, projNome(cronSel));
  }
  else {
    bool aberta = trabSegundos() > 0;
    if (!trabEscolher(cronSel < projQuantos() ? cronSel : -1)) return true;
    cronTela = CRON_TEMPO;
    if (aberta && trabEstado() == PARADO) cronAvisar("Anterior guardado!");
  }
  return true;
}
void cronEventoTempo(Evento e) {
  if (e.b == VOLTAR && !e.longo) cronAbrirLista();
  else if (e.b == VOLTAR) trabDescartar();
  else if (e.b == CONFIRMAR && !e.longo) trabAlternar();
  else if (e.b == CONFIRMAR) {
    bool aberta = trabSegundos() > 0;
    if (trabGuardar() && aberta) cronAvisar("Tempo guardado!");
  } else if (e.b == DIREITA && projAtual() >= 0) cronTela = CRON_CONCLUIR;
}
void cronEventoNome(Evento e) {
  TecladoEstado r = tecladoEvento(e);
  if (r == TEC_ABERTO) return;
  if (r == TEC_OK && projRenomear(cronNomeId, tecTexto)) cronAvisar("Nome guardado!");
  cronTela = CRON_LISTA;
}
void cronEventoConfirmar(Evento e) {
  bool novo = cronTela == CRON_NOVO;
  if (e.b == VOLTAR) cronTela = novo ? CRON_LISTA : CRON_TEMPO;
  else if (e.b != CONFIRMAR || e.longo) return;
  else if (!(novo ? projCriar() : projConcluir())) return;  // trabAviso() diz o motivo
  else if (novo) cronTela = CRON_TEMPO;
  else { cronAbrirLista(); cronAvisar("Projeto concluido!"); }
}
// Retorna false para sair do app; o tempo continua correndo fora dele
bool cronEvento(Evento e) {
  cronAviso = "";
  cronTocado = millis();
  if (cronTela == CRON_LISTA) { if (!cronEventoLista(e)) return false; }
  else if (cronTela == CRON_TEMPO) cronEventoTempo(e);
  else if (cronTela == CRON_NOME) cronEventoNome(e);
  else cronEventoConfirmar(e);
  cronDesenhar();
  return true;
}
void cronAtualizar() {
  // O projeto pode sair da lista enquanto a pergunta de concluir está aberta
  if (cronTela == CRON_CONCLUIR && projAtual() < 0) cronTela = CRON_TEMPO;
  bool anima = cronTela == CRON_TEMPO && trabEstado() == RODANDO;
  if (trabVersao() != cronVersao || (cronTela == CRON_LISTA && cronDica() != cronDicaNaTela) ||
      (anima && (trabSegundos() != cronDesenhado || millis() / 250 != cronQuadro)))
    cronDesenhar();
}
