// Projetos, cronômetro e fila de partes, sem telas. Tudo sobrevive a uma queda de energia.
// "Parte" é um período cronometrado. A rede fica em sincronia.h
#pragma once
#include <Preferences.h>
#include <time.h>

const int FILA_MAX = 40;                     // partes guardadas (UC-14)
const int PROJ_MAX = 30;                     // 20 que vêm do site, mais os criados aqui
const int PROJ_NOME = 19;                    // letras que cabem na lista (RN-08)
const unsigned long PARTE_LIMITE = 86400;    // segundos por parte (RN-05)
const int PERGUNTA_N = 4;                    // horas sem toque até perguntar (UC-22)
const unsigned long PERGUNTA_HORAS[PERGUNTA_N] = {1, 2, 3, 0};  // 0 = nunca
const char* const PERGUNTA_NOME[PERGUNTA_N] = {"1 hora", "2 horas", "3 horas", "Nunca"};
const unsigned long RESPOSTA_MS = 600000;    // sem resposta até pausar
const unsigned long APITO_MS = 30000;        // entre um apito e outro

enum TrabEstado { PARADO, RODANDO, PAUSADO };

struct Projeto {
  String id, nome;
  unsigned long segundos = 0;  // total do site, sem as partes da fila
  bool criar = false;          // criado aqui, ainda não enviado
  bool renomear = false;       // nome mudado aqui, ainda não enviado
  bool concluir = false;       // concluído aqui, ainda não enviado
  bool saiu = false;           // fora da lista do site, mas com a parte atual aberta nele
};

Preferences cronPrefs, filaPrefs, projPrefs;
Projeto projetos[PROJ_MAX];
int projTotal = 0;
String projEscolhido;          // projeto escolhido; vazio = "Sem projeto"
String fila[FILA_MAX];  // "uuid,segundos,fim,projeto"; vazio = lugar livre
String parteId;         // uuid da parte atual; vazio = nenhuma
bool parteRodando = false;
unsigned long parteMs = 0, parteDesde = 0;
unsigned long parteFim = 0;  // fim do trabalho em segundos Unix; 0 = relógio sem acerto
unsigned long toqueEm = 0, perguntaEm = 0, apitoEm = 0;
bool pergunta = false, apitar = false;
int perguntaOpcao = 0;       // 1 hora, até a pessoa escolher outra em Ajustes
bool parteSozinha = false;   // pausada pelo aparelho, e não pela pessoa
bool trabSemPergunta = false;    // ligado só durante o teste de estresse (estresse.h)
unsigned long trabSozinho = 0;  // vezes que o tempo pausou por falta de resposta
const char* avisoTexto = "";
unsigned int versao = 0;

// Muda sempre que algo mostrado nas telas muda; serve para saber quando redesenhar
unsigned int trabVersao() { return versao; }
// Último problema ao guardar, ou "". Some no próximo toque
const char* trabAviso() { return avisoTexto; }
void avisar(const char* s) { avisoTexto = s; versao++; }

bool relogioCerto(time_t h) { return h > 1700000000; }  // antes disso o NTP ainda não respondeu

String uuidNovo() {
  uint32_t a = esp_random(), b = esp_random(), c = esp_random(), d = esp_random();
  char s[37];
  snprintf(s, sizeof(s), "%08lx-%04lx-4%03lx-%04lx-%04lx%08lx", (unsigned long)a,
           (unsigned long)(b >> 16), (unsigned long)(b & 0xFFF),
           (unsigned long)(((c >> 16) & 0x3FFF) | 0x8000),
           (unsigned long)(c & 0xFFFF), (unsigned long)d);
  return String(s);
}
// Campo n de uma linha separada por vírgulas; o último vai até o fim
String campo(const String& s, int n, bool ultimo = false) {
  int i = 0;
  while (n-- > 0) {
    i = s.indexOf(',', i);
    if (i < 0) return "";
    i++;
  }
  int f = ultimo ? -1 : s.indexOf(',', i);
  return s.substring(i, f < 0 ? s.length() : f);
}
String chave(int i) { return String((unsigned long)i); }

// ---------- Projetos ----------
String projLinha(const Projeto& p) {
  String marcas = "";
  if (p.criar) marcas += 'c';
  if (p.renomear) marcas += 'n';
  if (p.concluir) marcas += 'f';
  if (p.saiu) marcas += 's';
  return p.id + "," + String(p.segundos) + "," + marcas + "," + p.nome;
}
// Cada projeto tem a sua chave, e só as linhas que mudaram são gravadas
bool projGravar() {
  bool ok = true;
  // Se a lista cresceu, grava de trás para a frente: uma queda no meio repete uma linha,
  // e trabIniciar() ignora a repetida, em vez de perder um projeto
  bool cresceu = projTotal && !projPrefs.isKey(chave(projTotal - 1).c_str());
  for (int n = 0; n < PROJ_MAX; n++) {
    int i = cresceu ? PROJ_MAX - 1 - n : n;
    String k = chave(i), antes = projPrefs.getString(k.c_str(), "");
    if (i >= projTotal) {
      if (antes.length()) projPrefs.remove(k.c_str());
      continue;
    }
    String linha = projLinha(projetos[i]);
    if (linha != antes && projPrefs.putString(k.c_str(), linha) == 0) ok = false;
  }
  return ok;
}
int projIndice(const String& id) {
  for (int i = 0; i < projTotal; i++) if (projetos[i].id == id) return i;
  return -1;
}
void projRemover(int i) {
  for (; i < projTotal - 1; i++) projetos[i] = projetos[i + 1];
  projetos[--projTotal] = Projeto();
}
bool projNaLista(const Projeto& p) { return !p.concluir && !p.saiu; }
// Posição em `projetos` do i-ésimo projeto da lista; -1 se não existir
int projPosicao(int i) {
  for (int j = 0; j < projTotal; j++) if (projNaLista(projetos[j]) && i-- == 0) return j;
  return -1;
}
int projQuantos() {
  int n = 0;
  for (int j = 0; j < projTotal; j++) n += projNaLista(projetos[j]);
  return n;
}
String projNome(int i) { int j = projPosicao(i); return j < 0 ? String("") : projetos[j].nome; }
String projId(int i) { int j = projPosicao(i); return j < 0 ? String("") : projetos[j].id; }
// Índice na lista do projeto escolhido; -1 = "Sem projeto"
int projAtual() {
  for (int i = 0, n = projQuantos(); i < n; i++) if (projetos[projPosicao(i)].id == projEscolhido) return i;
  return -1;
}
void projEscolherId(const String& id) {
  projEscolhido = id;
  if (id.length()) cronPrefs.putString("proj", id);
  else cronPrefs.remove("proj");
  versao++;
}

// ---------- Fila de partes ----------
int filaQuantas() {
  int n = 0;
  for (int i = 0; i < FILA_MAX; i++) n += fila[i].length() > 0;
  return n;
}
// Segundos na fila de um projeto ("" = sem projeto)
unsigned long filaSegundos(const String& projeto) {
  unsigned long t = 0;
  for (int i = 0; i < FILA_MAX; i++)
    if (fila[i].length() && campo(fila[i], 3) == projeto) t += campo(fila[i], 1).toInt();
  return t;
}
// Tempo total da fila, para as telas que mostram o que falta enviar
unsigned long filaSegundosTodos() {
  unsigned long t = 0;
  for (int i = 0; i < FILA_MAX; i++) if (fila[i].length()) t += campo(fila[i], 1).toInt();
  return t;
}
int filaIndice(const String& id) {
  for (int i = 0; i < FILA_MAX; i++) if (fila[i].length() && campo(fila[i], 0) == id) return i;
  return -1;
}
int filaPrimeira() {
  for (int i = 0; i < FILA_MAX; i++) if (fila[i].length()) return i;
  return -1;
}
bool filaPor(const String& linha) {
  for (int i = 0; i < FILA_MAX; i++) {
    if (fila[i].length()) continue;
    if (filaPrefs.putString(chave(i).c_str(), linha) == 0) return false;
    fila[i] = linha;
    versao++;
    return true;
  }
  return false;
}
void filaTirar(int i) {
  fila[i] = "";
  filaPrefs.remove(chave(i).c_str());
  versao++;
}
// Até a versão 0.6.2 a fila era um texto só, com "uuid,segundos[,fim]" por linha.
// Só apaga o antigo depois de copiar tudo; se a energia cair no meio, recomeça sem repetir
void filaMigrar() {
  String velha = cronPrefs.getString("fila", "");
  bool ok = true;
  for (int i = 0; i < (int)velha.length();) {
    int f = velha.indexOf('\n', i);
    if (f < 0) f = velha.length();
    String l = velha.substring(i, f), id = campo(l, 0);
    if (campo(l, 1).toInt() > 0 && filaIndice(id) < 0) {
      String fim = campo(l, 2);
      if (!filaPor(id + "," + campo(l, 1) + "," + (fim.length() ? fim : String("0")) + ",")) ok = false;
    }
    i = f + 1;
  }
  if (ok && velha.length()) cronPrefs.remove("fila");
}

// ---------- Parte atual ----------
TrabEstado trabEstado() { return parteRodando ? RODANDO : parteId.length() ? PAUSADO : PARADO; }
unsigned long trabSegundos() {
  unsigned long s = (parteMs + (parteRodando ? millis() - parteDesde : 0)) / 1000;
  return s < PARTE_LIMITE ? s : PARTE_LIMITE;
}
String trabNome() {
  int j = projIndice(projEscolhido);
  return j < 0 ? String("Sem projeto") : projetos[j].nome;
}
// Total do site + partes na fila (RN-03). A parte atual entra só no projeto escolhido
unsigned long projTotalDe(const String& id) {
  int j = projIndice(id);
  return (j < 0 ? 0 : projetos[j].segundos) + filaSegundos(id) + (id == projEscolhido ? trabSegundos() : 0);
}
unsigned long projSegundos(int i) { int j = projPosicao(i); return j < 0 ? 0 : projTotalDe(projetos[j].id); }
unsigned long trabTotal() { return projTotalDe(projEscolhido); }

// Junta o tempo corrido ao acumulado e grava, para sobreviver a uma queda de energia
void parteGravar() {
  if (parteRodando) {
    unsigned long t = millis();
    parteMs += t - parteDesde;
    parteDesde = t;
    time_t h = time(nullptr);
    parteFim = relogioCerto(h) ? h : 0;
  }
  cronPrefs.putULong("ms", parteMs);
  cronPrefs.putULong("fim", parteFim);
}
void partePausar() {
  if (!parteRodando) return;
  parteGravar();
  parteRodando = false;
  pergunta = apitar = false;
  versao++;
}
// Pausa feita pelo aparelho. Fica gravada, para a tela continuar diferente depois de religar
void partePausarSozinha() {
  partePausar();
  parteSozinha = true;
  cronPrefs.putULong("so", 1);
}
void parteAcompanhada() {
  if (parteSozinha) cronPrefs.remove("so");
  parteSozinha = false;
}
void parteZerar() {
  parteRodando = pergunta = apitar = false;
  parteMs = parteFim = 0;
  parteId = "";
  cronPrefs.remove("id");
  cronPrefs.remove("ms");
  cronPrefs.remove("fim");
  parteAcompanhada();
  // Sem parte aberta, um projeto que saiu da lista do site deixa de existir aqui
  int j = projIndice(projEscolhido);
  if (j >= 0 && projetos[j].saiu) {
    projRemover(j);
    projGravar();
    projEscolherId("");
  }
  versao++;
}

void trabIniciar() {
  cronPrefs.begin("cronometro", false);
  filaPrefs.begin("fila", false);
  projPrefs.begin("projetos", false);
  for (int i = 0; i < FILA_MAX; i++) fila[i] = filaPrefs.getString(chave(i).c_str(), "");
  filaMigrar();
  projTotal = 0;
  for (int i = 0; i < PROJ_MAX; i++) {
    String l = projPrefs.getString(chave(i).c_str(), "");
    // Uma gravação interrompida pode deixar o mesmo projeto em duas posições
    if (!l.length() || projIndice(campo(l, 0)) >= 0) continue;
    Projeto p;
    String marcas = campo(l, 2);
    p.id = campo(l, 0);
    p.segundos = campo(l, 1).toInt();
    p.criar = marcas.indexOf('c') >= 0;
    p.renomear = marcas.indexOf('n') >= 0;
    p.concluir = marcas.indexOf('f') >= 0;
    p.saiu = marcas.indexOf('s') >= 0;
    p.nome = campo(l, 3, true);
    projetos[projTotal++] = p;
  }
  projEscolhido = cronPrefs.getString("proj", "");
  parteId = cronPrefs.getString("id", "");
  parteMs = cronPrefs.getULong("ms", 0);  // volta pausada (UC-16)
  parteFim = cronPrefs.getULong("fim", 0);
  parteRodando = pergunta = apitar = false;
  parteSozinha = cronPrefs.getULong("so", 0);
  perguntaOpcao = 0;
  for (int i = 0; i < PERGUNTA_N; i++) if (PERGUNTA_HORAS[i] == cronPrefs.getULong("horas", 1)) perguntaOpcao = i;
  avisoTexto = "";
  // Desligou entre guardar a parte e zerar: ela já está na fila
  if (parteId.length() && filaIndice(parteId) >= 0) parteZerar();
}

// ---------- Ações das telas ----------
// O toque que só acorda a tela também mostra que a pessoa está ali, mas não apaga o aviso que ela ainda não viu
void trabPresente() { toqueEm = millis(); }
// Chamar a cada toque em um botão, em qualquer tela: reinicia a conta do cronômetro esquecido
void trabTocou() {
  trabPresente();
  if (avisoTexto[0]) avisar("");
}
// OK: inicia, pausa ou continua (UC-08)
void trabAlternar() {
  if (parteRodando) { partePausar(); return; }
  if (!parteId.length()) {
    String id = uuidNovo();
    if (cronPrefs.putString("id", id) == 0) { avisar("Memoria cheia"); return; }
    parteId = id;
  }
  if (trabSegundos() >= PARTE_LIMITE) { avisar("Limite de 24 horas"); return; }
  parteAcompanhada();
  parteDesde = toqueEm = millis();
  parteRodando = true;
  versao++;
}
// Guarda a parte no projeto escolhido (UC-09). Se a memória estiver cheia, devolve false e nada muda
bool trabGuardar() {
  if (!parteId.length()) return true;
  // O tempo continua correndo até a parte estar na fila: se falhar, nada mudou
  parteGravar();
  unsigned long s = trabSegundos();
  if (s > 0) {
    if (filaQuantas() >= FILA_MAX) { avisar("Memoria cheia"); return false; }
    if (!filaPor(parteId + "," + String(s) + "," + String(parteFim) + "," + projEscolhido)) {
      avisar("Falha ao guardar");
      return false;
    }
  }
  parteZerar();
  return true;
}
// Apaga só a parte atual, e só com o tempo pausado (UC-13)
bool trabDescartar() {
  if (trabEstado() != PAUSADO) return false;
  parteZerar();
  return true;
}
// Escolhe o projeto i da lista, ou -1 = "Sem projeto". A parte aberta fica no anterior (UC-11)
bool trabEscolher(int i) {
  int j = projPosicao(i);
  String id = j < 0 ? String("") : projetos[j].id;
  if (id == projEscolhido) return true;
  if (!trabGuardar()) return false;
  projEscolherId(id);
  return true;
}
// Nome que projCriar() vai usar. O contador não volta, para não repetir nomes
String projNomeNovo() { return "Projeto novo " + String(cronPrefs.getULong("novo", 0) + 1); }
// Cria um projeto com nome temporário e já o escolhe, mesmo sem internet (UC-24)
bool projCriar() {
  if (projTotal >= PROJ_MAX) { avisar("Muitos projetos"); return false; }
  for (int j = projTotal++; j > 0; j--) projetos[j] = projetos[j - 1];
  projetos[0] = Projeto();
  projetos[0].id = uuidNovo();
  projetos[0].nome = projNomeNovo();
  projetos[0].criar = true;
  if (!projGravar()) {
    projRemover(0);
    projGravar();
    avisar("Falha ao guardar");
    return false;
  }
  String id = projetos[0].id;
  if (!trabGuardar()) {
    projRemover(0);
    projGravar();
    return false;
  }
  cronPrefs.putULong("novo", cronPrefs.getULong("novo", 0) + 1);
  projEscolherId(id);
  return true;
}
// O nome como o site o devolveria: sem aspas, barra invertida nem espaços sobrando
String projNomeLimpo(const String& s) {
  String r = "";
  for (int i = 0; i < (int)s.length() && (int)r.length() < PROJ_NOME; i++) {
    if (s[i] == '"' || s[i] == '\\' || (s[i] == ' ' && (!r.length() || r[r.length() - 1] == ' '))) continue;
    r += s[i];
  }
  return r.length() && r[r.length() - 1] == ' ' ? r.substring(0, r.length() - 1) : r;
}
// Muda o nome de um projeto da lista, mesmo sem internet (UC-25). Não mexe no tempo.
// Pelo id, porque a lista pode mudar de ordem enquanto a pessoa digita
bool projRenomear(const String& id, const String& digitado) {
  int j = projIndice(id);
  if (j < 0 || !projNaLista(projetos[j])) { avisar("Projeto saiu daqui"); return false; }
  String nome = projNomeLimpo(digitado);
  if (!nome.length()) { avisar("Nome vazio"); return false; }
  // Sem mudança, nada vai ao site: lá o nome pode ter acentos ou ser mais longo
  if (nome == projNomeLimpo(projetos[j].nome)) return true;
  Projeto antes = projetos[j];
  projetos[j].nome = nome;
  projetos[j].renomear = true;
  if (!projGravar()) {
    projetos[j] = antes;
    avisar("Falha ao guardar");
    return false;
  }
  versao++;
  return true;
}
// Conclui o projeto escolhido, depois de guardar a parte aberta (UC-23)
bool projConcluir() {
  if (projIndice(projEscolhido) < 0 || !trabGuardar()) return false;
  int j = projIndice(projEscolhido);
  if (j < 0) return true;  // já tinha saído da lista do site
  projetos[j].concluir = true;
  if (!projGravar()) {
    projetos[j].concluir = false;
    avisar("Falha ao guardar");
    return false;
  }
  projEscolherId("");
  return true;
}

// ---------- Cronômetro esquecido (UC-22) ----------
bool trabPergunta() { return pergunta; }
// Verdadeiro se quem pausou foi o aparelho: sem resposta, ou no limite de 24 horas
bool trabPausouSozinho() { return trabEstado() == PAUSADO && parteSozinha; }
// Segundos que faltam para pausar, com a pergunta na tela
unsigned long trabResta() {
  unsigned long t = millis() - perguntaEm;
  return t < RESPOSTA_MS ? (RESPOSTA_MS - t + 999) / 1000 : 0;
}
// Se não conseguir gravar, devolve false e nada muda
bool perguntaEscolher(int i) {
  if (i == perguntaOpcao) return true;
  if (cronPrefs.putULong("horas", PERGUNTA_HORAS[i]) == 0) return false;
  perguntaOpcao = i;
  return true;
}
void trabResponder(bool continua) {
  if (!pergunta) return;
  pergunta = apitar = false;
  toqueEm = millis();
  if (!continua) partePausar();
  versao++;
}
// Verdadeiro uma vez a cada apito que a pergunta deve dar
bool trabApito() {
  bool a = apitar;
  apitar = false;
  return a;
}

// Chamar sempre no loop
void trabManter() {
  if (!parteRodando) return;
  unsigned long t = millis();
  if (trabSegundos() >= PARTE_LIMITE) { partePausarSozinha(); return; }
  if (t - parteDesde >= 60000) parteGravar();
  if (!pergunta) {
    unsigned long horas = PERGUNTA_HORAS[perguntaOpcao];
    if (trabSemPergunta || !horas || t - toqueEm < horas * 3600000) return;
    pergunta = apitar = true;
    perguntaEm = apitoEm = t;
    versao++;
  } else if (t - perguntaEm >= RESPOSTA_MS) {
    trabSozinho++;
    partePausarSozinha();  // o tempo fica: a pessoa decide se guarda ou apaga
  } else if (t - apitoEm >= APITO_MS) {
    apitar = true;
    apitoEm = t;
  }
}

// ---------- Lista recebida do site (UC-15) ----------
// Há algo que o site ainda não recebeu
bool trabPendente() {
  for (int i = 0; i < projTotal; i++) 
    if (projetos[i].criar || projetos[i].renomear || projetos[i].concluir) return true;
  return filaPrimeira() >= 0;
}
// Chamar só com as filas vazias: o total do site então já inclui tudo o que foi enviado (RN-03)
void projReceber(const Projeto* novos, int n) {
  int j = projIndice(projEscolhido);
  Projeto atual;
  if (j >= 0) atual = projetos[j];
  bool temAtual = false;
  if (n > PROJ_MAX - 1) n = PROJ_MAX - 1;
  for (int i = 0; i < n; i++) temAtual = temAtual || novos[i].id == projEscolhido;
  for (int i = 0; i < PROJ_MAX; i++) projetos[i] = i < n ? novos[i] : Projeto();
  projTotal = n;
  if (!temAtual && j >= 0 && parteId.length()) {
    // Concluído ou excluído no site com uma parte aberta aqui: ela ainda vai para ele (RN-04)
    atual.saiu = true;
    projetos[projTotal++] = atual;
    temAtual = true;
  }
  projGravar();
  if (!temAtual && projEscolhido.length()) projEscolherId("");
  versao++;
}
