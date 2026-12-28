// Testes da lógica do assistente no computador. Cada caso diz quais UC e RN cobre
#include "simulado/Arduino.h"
#include "site.h"
#include "../../sincronia.h"
#include "../../estresse.h"

int falhas = 0, conferidas = 0;
const char* casoAtual = "";
#define CONFERE(c) \
  do { \
    conferidas++; \
    if (!(c)) { falhas++; printf("  FALHOU %s:%d: %s\n    em: %s\n", __FILE__, __LINE__, #c, casoAtual); } \
  } while (0)

// ---------- Apoio ----------
const std::string MANTA = "aaaaaaaa-0000-4000-8000-000000000001", GORRO = "bbbbbbbb-0000-4000-8000-000000000002";

void ligar() {  // o que setup() faz, com a RAM zerada
  for (int i = 0; i < PROJ_MAX; i++) projetos[i] = Projeto();
  sincPedido = PED_NENHUM;
  sincItem = sincCodigo = "";
  recuoEnvio = recuoLista = Recuo();
  sincPareamento = PAREAR_NADA;
  apiEstado = API_LIVRE;
  tarefa = nullptr;
  trabIniciar();
  estIniciar();
  sincIniciar();
}
void loopUmaVez() { trabManter(); sincManter(); estManter(WiFi.ligado); }
void anda(long s) { while (s-- > 0) { agoraMs += 1000; loopUmaVez(); } }
void assentar() {  // roda até não haver mais pedidos
  for (int i = 0; i < 500; i++) {
    loopUmaVez();
    if (!rodarTarefa() && apiEstado == API_LIVRE) return;
  }
  CONFERE(!"os pedidos não terminam");
}
void parte(long s) { trabAlternar(); anda(s); CONFERE(trabGuardar()); }
void novo(bool pareado = true, bool rede = true) {
  nvs = Nvs();
  site = Site();
  WiFi.ligado = rede;
  agoraUnix = 1798425600;
  if (pareado) nvs.dados["site"]["token"] = site.token;
  site.projetos = {{MANTA, "Manta azul"}, {GORRO, "Gorro"}};
  site.partes.push_back({"cccccccc-0000-4000-8000-000000000003", 100, 0, MANTA});
  ligar();
}
unsigned long naFila() { return filaSegundosTodos(); }
long noSite() { long t = 0; for (auto& p : site.partes) t += p.segundos; return t; }

std::vector<std::pair<const char*, void (*)()>> casos;
struct Registro { Registro(const char* n, void (*f)()) { casos.push_back({n, f}); } };
#define JUNTA2(a, b) a##b
#define JUNTA(a, b) JUNTA2(a, b)
#define CASO(nome) \
  static void JUNTA(caso, __LINE__)(); \
  static Registro JUNTA(reg, __LINE__)(nome, JUNTA(caso, __LINE__)); \
  static void JUNTA(caso, __LINE__)()

// ---------- Projetos ----------
CASO("UC-07 UC-15: lista na ordem do site, com o último usado já selecionado") {
  novo();
  assentar();
  CONFERE(projQuantos() == 2 && projNome(0) == "Manta azul" && projNome(1) == "Gorro");
  CONFERE(projId(1) == String(GORRO) && projAtual() == -1);
  CONFERE(trabEscolher(1) && projAtual() == 1 && trabNome() == "Gorro");
  ligar();
  CONFERE(projAtual() == 1 && trabNome() == "Gorro");
}
CASO("UC-04 UC-05: renomear, concluir e reabrir no site chegam ao aparelho") {
  novo();
  assentar();
  site.projetos[0].nome = "Manta verde";
  site.projetos[1].concluido = true;
  CONFERE(projNome(0) == "Manta azul");
  sincAbrirApp();
  assentar();
  CONFERE(projQuantos() == 1 && projNome(0) == "Manta verde");
  site.projetos[1].concluido = false;
  sincAbrirApp();
  assentar();
  CONFERE(projQuantos() == 2);
}
CASO("RN-07 RN-08: nome de 30 letras é cortado em 19") {
  novo();
  site.projetos[0].nome = "Manta de bebe com franjas 2026";
  assentar();
  CONFERE(projNome(0) == "Manta de bebe com f");
}
CASO("UC-12 RN-02: \"Sem projeto\" funciona antes de parear") {
  novo(false);
  CONFERE(projQuantos() == 0 && projAtual() == -1 && trabNome() == "Sem projeto");
  parte(30);
  assentar();
  CONFERE(naFila() == 30 && trabTotal() == 30 && site.pedidos.empty());
  sincParear("0109");
  assentar();
  CONFERE(sincResultado() == PAREAR_OK && naFila() == 0 && noSite() == 130);
  CONFERE(site.contar("projeto\":") == 0 && projQuantos() == 2);
}

// ---------- Cronômetro ----------
CASO("UC-08: OK inicia, pausa e continua") {
  novo();
  CONFERE(trabEstado() == PARADO);
  trabAlternar(); anda(10);
  CONFERE(trabEstado() == RODANDO && trabSegundos() == 10);
  trabAlternar(); anda(50);
  CONFERE(trabEstado() == PAUSADO && trabSegundos() == 10);
  trabAlternar(); anda(5);
  CONFERE(trabEstado() == RODANDO && trabSegundos() == 15);
}
CASO("UC-09 UC-10 RN-03: guardar envia com projeto e fim, e o total não conta nada duas vezes") {
  novo();
  assentar();
  trabEscolher(0);
  CONFERE(trabTotal() == 100);
  trabAlternar(); anda(40);
  CONFERE(trabSegundos() == 40 && trabTotal() == 140 && projSegundos(0) == 140 && projSegundos(1) == 0);
  CONFERE(trabGuardar() && trabEstado() == PARADO && trabTotal() == 140);
  loopUmaVez();  // o pedido saiu, mas a resposta não chegou
  CONFERE(sincEnviando() && trabTotal() == 140);
  assentar();
  CONFERE(naFila() == 0 && trabTotal() == 140 && site.total(MANTA) == 140);
  CONFERE(site.partes.back().projeto == MANTA && site.partes.back().fim == 1798425600);
}
CASO("UC-09: sem o relógio acertado, a parte vai sem fim") {
  novo();
  agoraUnix = 5;
  parte(20);
  assentar();
  CONFERE(site.partes.back().segundos == 20 && site.contar("\"fim\"") == 0);
}
CASO("UC-11 RN-01: trocar guarda a parte no projeto anterior, e o novo espera OK") {
  novo();
  assentar();
  trabEscolher(0);
  trabAlternar(); anda(30);
  CONFERE(trabEscolher(0) && trabEstado() == RODANDO && trabSegundos() == 30);  // o mesmo: não mexe
  CONFERE(trabEscolher(1) && trabEstado() == PARADO && trabSegundos() == 0);
  assentar();
  CONFERE(site.total(MANTA) == 130 && site.total(GORRO) == 0);
}
CASO("UC-13: descartar só com o tempo pausado, e o total volta ao anterior") {
  novo();
  assentar();
  trabEscolher(0);
  trabAlternar(); anda(25);
  CONFERE(!trabDescartar() && trabTotal() == 125);
  trabAlternar();
  CONFERE(trabDescartar() && trabEstado() == PARADO && trabTotal() == 100);
  assentar();
  CONFERE(noSite() == 100);
}
CASO("RN-05: a parte para em 24 horas, e uma de 0 segundo não é enviada") {
  novo(true, false);
  trabAlternar();
  CONFERE(trabGuardar() && filaQuantas() == 0);
  trabAlternar();
  for (int i = 0; i < 26 * 60; i++) { trabTocou(); anda(60); }
  CONFERE(trabEstado() == PAUSADO && trabSegundos() == 86400);
  trabAlternar();
  CONFERE(trabEstado() == PAUSADO && trabAviso()[0]);
  CONFERE(trabGuardar() && naFila() == 86400);
}
CASO("UC-22: pergunta depois de 1 hora sem toque, apita e pausa sem perder tempo") {
  novo(true, false);
  trabAlternar();
  anda(3000);
  trabTocou();
  anda(3599);
  CONFERE(!trabPergunta() && !trabApito());
  anda(1);
  CONFERE(trabPergunta() && trabApito() && !trabApito());
  anda(30);
  CONFERE(trabApito());
  trabResponder(true);
  CONFERE(!trabPergunta() && trabEstado() == RODANDO);
  anda(3600);
  CONFERE(trabPergunta());
  trabResponder(false);
  CONFERE(!trabPergunta() && trabEstado() == PAUSADO && trabSegundos() == 10230);
  trabAlternar();
  anda(4200);
  CONFERE(!trabPergunta() && !trabApito() && trabEstado() == PAUSADO && trabSegundos() == 14430);
}

// ---------- Teste de estresse ----------
std::string digitar(const char* s) {
  Serial.saida = "";
  Serial.entrada = std::string(s) + "\r\n";
  loopUmaVez();
  return Serial.saida;
}
bool contem(const std::string& s, const char* t) { return s.find(t) != std::string::npos; }

CASO("UC-22: uma noite sozinho, com o último toque aos 963 s, termina em 5163 s") {
  novo(true, false);
  trabAlternar();
  anda(963);
  trabTocou();
  anda(8 * 3600);
  CONFERE(trabEstado() == PAUSADO && trabSegundos() == 5163);
  CONFERE(trabPausouSozinho());
  ligar();
  CONFERE(trabPausouSozinho());  // religar não transforma em pausa da pessoa
  std::string r = digitar("relatorio");
  CONFERE(contem(r, "(5163 s)") && contem(r, "pausou sozinho: 1") && contem(r, "ainda ligado"));
}
CASO("UC-22: a pergunta vem depois de 1, 2 ou 3 horas, ou nunca, e a escolha fica gravada") {
  for (int i = 0; i < PERGUNTA_N; i++) {
    novo(true, false);
    CONFERE(perguntaOpcao == 0 && perguntaEscolher(i));
    ligar();
    CONFERE(perguntaOpcao == i);
    trabAlternar();
    if (!PERGUNTA_HORAS[i]) {
      anda(25 * 3600);
      CONFERE(!trabPergunta() && trabSegundos() == 86400 && trabPausouSozinho());
      continue;
    }
    anda(PERGUNTA_HORAS[i] * 3600 - 1);
    CONFERE(!trabPergunta());
    anda(1);
    CONFERE(trabPergunta() && trabResta() == 600);
    anda(590);
    CONFERE(trabResta() == 10 && trabEstado() == RODANDO);
    anda(10);
    CONFERE(trabPausouSozinho());
    // Continuar e pausar pelo botão volta a ser a pausa comum
    trabAlternar(); anda(5);
    CONFERE(!trabPausouSozinho());
    trabAlternar();
    CONFERE(trabEstado() == PAUSADO && !trabPausouSozinho());
    ligar();
    CONFERE(!trabPausouSozinho());
  }
  novo(true, false);
  nvs.falhar = true;
  CONFERE(!perguntaEscolher(2) && perguntaOpcao == 0);
  nvs.falhar = false;
}
CASO("Estresse: 24 horas sem toque, com o Wi-Fi caindo, contam cada segundo") {
  novo();
  assentar();
  trabEscolher(0);
  digitar("teste");
  trabAlternar();
  for (int h = 0; h < 25; h++) {
    WiFi.ligado = h % 2;
    anda(3600);
    assentar();
    CONFERE(!trabPergunta() && trabSegundos() == (h < 24 ? (h + 1) * 3600ul : 86400ul));
  }
  CONFERE(trabEstado() == PAUSADO && estTeste && est.quedas == 13);
  WiFi.ligado = true;
  CONFERE(trabGuardar());
  assentar();
  CONFERE(noSite() == 86500 && !estTeste && !nvs.dados["estresse"].count("teste"));
  // Depois do teste, a proteção volta
  trabAlternar();
  anda(3601);
  CONFERE(trabPergunta());
}
CASO("Estresse: a energia acaba no meio, e o relatório diz quando e por quê") {
  agoraMs = 1000;
  novo(true, false);
  digitar("teste");
  trabAlternar();
  anda(20000);
  motivoReinicio = 9;
  agoraMs = 1000;
  ligar();
  motivoReinicio = 1;
  CONFERE(estTeste && trabEstado() == PAUSADO && trabSegundos() >= 19940);
  std::string r = digitar("relatorio");
  CONFERE(contem(r, "(teste de estresse)") && contem(r, "TENSAO BAIXA") && contem(r, "ligado: 05:3"));
  trabAlternar();
  anda(7200);
  CONFERE(!trabPergunta() && trabEstado() == RODANDO);
  digitar("fim");
  anda(3590);
  CONFERE(!trabPergunta());
  anda(20);
  CONFERE(trabPergunta());
}
CASO("Estresse: o diário guarda só as últimas 6 vezes, e outro texto mostra a ajuda") {
  novo();
  for (int i = 0; i < 9; i++) ligar();
  CONFERE(est.n == 10 && nvs.dados["estresse"].size() == 6);
  std::string r = digitar("relatorio");
  CONFERE(!contem(r, "Vez 4\n") && contem(r, "Vez 5\n") && contem(r, "Vez 10\n"));
  CONFERE(contem(digitar("oi"), "Comandos:"));
}

// ---------- Criar e concluir no aparelho ----------
CASO("UC-24 UC-14: criar sem internet, cronometrar, e o projeto chega antes da parte") {
  novo(true, false);
  CONFERE(projNomeNovo() == "Projeto novo 1");
  trabAlternar(); anda(15);  // aberta em "Sem projeto"
  CONFERE(projCriar() && projAtual() == 0 && trabNome() == "Projeto novo 1" && trabEstado() == PARADO);
  CONFERE(projNomeNovo() == "Projeto novo 2");
  parte(60);
  String id = projId(0);
  ligar();
  CONFERE(projAtual() == 0 && trabTotal() == 60 && projId(0) == id);
  WiFi.ligado = true;
  assentar();
  CONFERE(site.pedidos[0].rfind("POST /api/dispositivo/projetos ", 0) == 0);
  CONFERE(site.total(id.v) == 60 && noSite() == 175 && projAtual() == 0 && trabTotal() == 60);
  CONFERE(projQuantos() == 3);
}
CASO("UC-24: a resposta da criação se perde, e nada é repetido") {
  novo();
  assentar();
  site.modo = "perde";
  projCriar();
  parte(10);
  assentar();
  CONFERE(site.projetos.size() == 3 && noSite() == 100 && sincFalhou());
  site.achar(projId(0).v)->nome = "Cachecol";  // a pessoa já editou o nome no site
  site.modo = "ok";
  sincAgora();
  assentar();
  CONFERE(site.projetos.size() == 3 && noSite() == 110 && projNome(0) == "Cachecol" && trabTotal() == 10);
}
CASO("UC-23: concluir guarda a parte aberta, sai da lista na hora e chega ao site por último") {
  novo();
  assentar();
  trabEscolher(0);
  trabAlternar(); anda(20);
  site.pedidos.clear();
  CONFERE(projConcluir() && projQuantos() == 1 && projAtual() == -1 && trabEstado() == PARADO);
  assentar();
  CONFERE(site.achar(MANTA)->concluido && site.total(MANTA) == 120);
  CONFERE(site.pedidos[0].find("/sessoes") != std::string::npos);
  CONFERE(site.pedidos[1].find("/concluir") != std::string::npos);
  CONFERE(projQuantos() == 1 && projTotal == 1 && !projConcluir());
}
CASO("UC-23: concluir sem internet sobrevive a desligar, e projeto já excluído no site não trava") {
  novo();
  assentar();
  WiFi.ligado = false;
  trabEscolher(0);
  CONFERE(projConcluir());
  ligar();
  CONFERE(projQuantos() == 1);
  site.projetos.erase(site.projetos.begin());
  WiFi.ligado = true;
  assentar();
  CONFERE(projTotal == 1 && !trabPendente());
}

// ---------- Renomear no aparelho ----------
CASO("UC-25: renomear vale na hora, chega ao site e não mexe no tempo") {
  novo();
  assentar();
  trabEscolher(0);
  trabAlternar(); anda(20);
  CONFERE(projRenomear(projId(0), "Manta verde"));
  CONFERE(trabNome() == "Manta verde" && trabEstado() == RODANDO && trabTotal() == 120);
  assentar();
  CONFERE(site.achar(MANTA)->nome == "Manta verde" && !trabPendente() && trabNome() == "Manta verde");
}
CASO("UC-25: aspas, barra e espaços sobrando saem; nome vazio é recusado; o mesmo nome não é enviado") {
  novo();
  site.projetos[1].nome = "Manta Sao Joao com franjas";  // cortado, termina em espaço
  assentar();
  site.pedidos.clear();
  CONFERE(projRenomear(MANTA.c_str(), "Manta azul") && projRenomear(GORRO.c_str(), "Manta Sao Joao com "));
  CONFERE(!projRenomear(MANTA.c_str(), " \"\\ ") && trabAviso()[0] && projNome(0) == "Manta azul");
  assentar();
  CONFERE(site.contar("/renomear") == 0);
  CONFERE(projRenomear(MANTA.c_str(), "  A \"b\"  \\ c, d ") && projNome(0) == "A b c, d");
  ligar();
  CONFERE(projNome(0) == "A b c, d");
  assentar();
  CONFERE(site.achar(MANTA)->nome == "A b c, d");
}
CASO("UC-25 UC-14: sem internet, o nome espera na memória e vai depois das partes") {
  novo();
  assentar();
  WiFi.ligado = false;
  trabEscolher(0);
  parte(10);
  CONFERE(projRenomear(projId(0), "Um") && projRenomear(projId(0), "Dois"));
  ligar();
  CONFERE(trabNome() == "Dois" && trabPendente());
  CONFERE(projConcluir());
  site.pedidos.clear();
  WiFi.ligado = true;
  assentar();
  CONFERE(site.contar("/renomear") == 1 && site.pedidos[0].find("/sessoes") != std::string::npos);
  CONFERE(site.pedidos[1].find("/renomear") != std::string::npos && site.pedidos[2].find("/concluir") != std::string::npos);
  CONFERE(site.achar(MANTA)->nome == "Dois" && site.achar(MANTA)->concluido && site.total(MANTA) == 110);
}
CASO("UC-25 UC-24: projeto que o site ainda não conhece já nasce com o nome novo") {
  novo(true, false);
  projCriar();
  std::string id = projId(0).v;
  CONFERE(projRenomear(id.c_str(), "Cachecol"));
  WiFi.ligado = true;
  site.pedidos.clear();
  assentar();
  CONFERE(site.pedidos[0].find("\"nome\":\"Cachecol\"") != std::string::npos);
  CONFERE(site.achar(id)->nome == "Cachecol" && !trabPendente());
}
CASO("UC-25 UC-24: o site criou com o nome provisório, a resposta se perdeu, e o nome novo chega mesmo assim") {
  novo();
  assentar();
  site.modo = "perde";
  projCriar();
  assentar();
  std::string id = projId(0).v;
  CONFERE(site.achar(id)->nome == "Projeto novo 1" && projRenomear(id.c_str(), "Cachecol"));
  site.modo = "ok";
  sincAgora();
  assentar();
  CONFERE(site.achar(id)->nome == "Cachecol" && projNome(0) == "Cachecol" && !trabPendente());
}
CASO("UC-25: renomear de novo durante o envio manda também o último nome") {
  novo();
  assentar();
  projRenomear(MANTA.c_str(), "Um");
  loopUmaVez();
  CONFERE(sincPedido == PED_RENOMEAR);
  projRenomear(MANTA.c_str(), "Dois");
  assentar();
  CONFERE(site.achar(MANTA)->nome == "Dois" && projNome(0) == "Dois" && site.contar("/renomear") == 2);
}
CASO("UC-25: nome mudado nos dois lados: vale o último que chega ao site") {
  novo();
  assentar();
  WiFi.ligado = false;
  projRenomear(MANTA.c_str(), "Do aparelho");
  site.achar(MANTA)->nome = "Do site";
  WiFi.ligado = true;
  assentar();
  CONFERE(site.achar(MANTA)->nome == "Do aparelho" && projNome(0) == "Do aparelho");
  site.achar(MANTA)->nome = "Do site";
  sincAbrirApp();
  assentar();
  CONFERE(projNome(0) == "Do site");
}
CASO("UC-25: projeto excluído no site ou nome recusado não trava a fila") {
  novo();
  assentar();
  WiFi.ligado = false;
  projRenomear(MANTA.c_str(), "Novo");
  site.projetos.erase(site.projetos.begin());
  WiFi.ligado = true;
  assentar();
  CONFERE(projQuantos() == 1 && !trabPendente() && !projRenomear(MANTA.c_str(), "Outro") && trabAviso()[0]);
  site.modo = "400";
  projRenomear(GORRO.c_str(), "Novo");
  loopUmaVez(); rodarTarefa(); loopUmaVez();
  site.modo = "ok";
  assentar();
  CONFERE(!trabPendente() && projNome(0) == "Gorro");
}

// ---------- Sem internet, falhas e energia ----------
CASO("UC-14 RN-04: 40 partes e 30 projetos cabem na memória; a 41ª é recusada sem perder nada") {
  novo(true, false);
  for (int i = 0; i < PROJ_MAX; i++) CONFERE(projCriar());
  CONFERE(!projCriar() && trabAviso()[0]);
  for (int i = 0; i < FILA_MAX; i++) parte(86400 / 1440);
  CONFERE(filaQuantas() == 40 && naFila() == 2400);
  trabAlternar(); anda(7);
  int antes = projAtual();
  CONFERE(!trabGuardar() && trabEstado() == RODANDO && trabSegundos() == 7);
  CONFERE(!trabEscolher(5) && projAtual() == antes && trabEstado() == RODANDO);
  CONFERE(!projConcluir() && projQuantos() == 30);
  ligar();
  CONFERE(filaQuantas() == 40 && projQuantos() == 30);
  WiFi.ligado = true;
  assentar();
  CONFERE(noSite() == 2500 && filaQuantas() == 0 && trabGuardar());
  printf("  memória: %d de %d entradas\n", nvs.maximo, Nvs::LIMITE);
}
CASO("UC-14: sem internet, a última lista recebida continua valendo") {
  novo();
  assentar();
  WiFi.ligado = false;
  ligar();
  assentar();
  CONFERE(projQuantos() == 2 && projSegundos(0) == 100);
}
CASO("UC-15 RN-04: falhas do site não apagam nada, e a espera cresce") {
  for (const char* modo : {"500", "html", "semrede", "lixo"}) {
    novo();
    assentar();
    trabEscolher(0);
    site.modo = modo;
    parte(10);
    assentar();
    CONFERE(filaQuantas() == 1 && sincFalhou() && projQuantos() == 2 && trabTotal() == 110);
    int n = site.pedidos.size();
    anda(29); assentar();
    CONFERE((int)site.pedidos.size() == n);
    anda(2); assentar();
    CONFERE((int)site.pedidos.size() == n + 1);
    site.modo = "ok";
    anda(59); assentar();
    CONFERE((int)site.pedidos.size() == n + 1);
    anda(2); assentar();
    CONFERE(filaQuantas() == 0 && site.total(MANTA) == 110 && trabTotal() == 110);
  }
}
CASO("UC-15: lista ilegível ou com falha mantém a guardada") {
  for (const char* modo : {"500", "html", "semrede", "lixo"}) {
    novo();
    assentar();
    site.modo = modo;
    sincAbrirApp();
    assentar();
    CONFERE(projQuantos() == 2 && projNome(0) == "Manta azul");
  }
}
CASO("UC-15: uma lista pedida antes de guardar uma parte é descartada") {
  novo();
  assentar();
  trabEscolher(0);
  trabAlternar(); anda(10);
  sincAbrirApp();
  loopUmaVez();
  CONFERE(sincPedido == PED_LISTA);
  rodarTarefa();      // a resposta chegou...
  trabGuardar();      // ...mas a parte entrou na fila antes de ela ser lida
  site.projetos.erase(site.projetos.begin() + 1);
  loopUmaVez();
  CONFERE(projQuantos() == 2 && trabTotal() == 110);
  assentar();
  CONFERE(projQuantos() == 1 && trabTotal() == 110);
  // O mesmo com um projeto criado no meio do pedido: ele não pode sumir
  sincAbrirApp();
  loopUmaVez();
  rodarTarefa();
  projCriar();
  loopUmaVez();
  CONFERE(projQuantos() == 2 && trabNome() == "Projeto novo 1");
}
CASO("RN-03: resposta perdida e outra parte guardada não contam o tempo duas vezes") {
  novo();
  assentar();
  trabEscolher(0);
  WiFi.ligado = false;
  parte(1);
  parte(20);
  WiFi.ligado = true;
  loopUmaVez(); rodarTarefa(); loopUmaVez();  // a primeira foi; o lugar 0 da fila ficou livre
  site.modo = "perde";
  assentar();                                 // a segunda foi gravada, mas a resposta se perdeu
  CONFERE(site.total(MANTA) == 121 && filaQuantas() == 1);
  parte(300);                                 // ocupa o lugar 0
  site.modo = "ok";
  sincAgora();
  for (int i = 0; i < 20; i++) {
    loopUmaVez();
    CONFERE(trabTotal() == 421);
    rodarTarefa();
  }
  CONFERE(site.total(MANTA) == 421 && filaQuantas() == 0);
}
CASO("RN-04: projeto concluído ou excluído no site com a parte aberta no aparelho") {
  for (bool excluir : {false, true}) {
    novo();
    assentar();
    trabEscolher(0);
    trabAlternar(); anda(12); trabAlternar();
    if (excluir) site.projetos.erase(site.projetos.begin());
    else site.projetos[0].concluido = true;
    sincAbrirApp();
    assentar();
    CONFERE(projQuantos() == 1 && projAtual() == -1 && trabNome() == "Manta azul" && trabEstado() == PAUSADO);
    ligar();
    CONFERE(trabNome() == "Manta azul");
    CONFERE(trabGuardar() && trabNome() == "Sem projeto");
    assentar();
    CONFERE(noSite() == 112 && site.partes.back().projeto == (excluir ? "" : MANTA) && projTotal == 1);
  }
}
CASO("Contrato: parte recusada com 400 sai da fila e fica guardada para investigar") {
  novo();
  assentar();
  site.modo = "400";
  parte(9);
  assentar();
  CONFERE(filaQuantas() == 0 && nvs.dados["site"]["recusada"].find(",9,") != std::string::npos);
}
CASO("Contrato: pareamento desfeito mantém filas e lista; parear de novo envia tudo") {
  novo();
  assentar();
  site.token = std::string(43, 'N');
  trabEscolher(1);
  parte(9);
  assentar();
  CONFERE(!sincPareado() && sincResultado() == PAREAR_DESFEITO && filaQuantas() == 1 && projQuantos() == 2);
  sincParear("9999");
  assentar();
  CONFERE(sincResultado() == PAREAR_CODIGO_INVALIDO);
  WiFi.ligado = false;
  sincParear("0109");
  assentar();
  CONFERE(sincResultado() == PAREAR_SEM_WIFI);
  WiFi.ligado = true;
  sincParear("0109");
  assentar();
  CONFERE(sincResultado() == PAREAR_OK && site.total(GORRO) == 9);
}
CASO("Atualização: fila e parte aberta da versão 0.6.2 continuam valendo") {
  for (int corte = -1; corte < 60; corte++) {
    novo(true, false);
    nvs = Nvs();
    auto& c = nvs.dados["cronometro"];
    for (int i = 0; i < 40; i++) {
      char l[80];
      snprintf(l, sizeof(l), "dddddddd-0000-4000-8000-0000000000%02d,%d%s\n", i, 100 + i, i % 2 ? ",1798400000" : "");
      c["fila"] += l;
    }
    c["id"] = "eeeeeeee-0000-4000-8000-000000000001";
    c["ms"] = "65000";
    nvs.dados["site"]["token"] = site.token;
    nvs.cortarEm = corte;  // falta energia em cada ponto da migração
    try { ligar(); } catch (Queda&) { nvs.cortarEm = -1; ligar(); }
    CONFERE(filaQuantas() == 40 && naFila() == 4780 && !nvs.dados["cronometro"].count("fila"));
    CONFERE(trabEstado() == PAUSADO && trabSegundos() == 65 && trabNome() == "Sem projeto");
  }
  nvs.cortarEm = -1;
  WiFi.ligado = true;
  assentar();
  CONFERE(noSite() == 4880 && filaQuantas() == 0);
}
CASO("UC-16: falta de energia com o tempo correndo perde no máximo 1 minuto, no mesmo projeto") {
  novo(true, false);
  projCriar();
  trabAlternar(); anda(605);
  ligar();
  CONFERE(trabEstado() == PAUSADO && trabSegundos() >= 545 && trabNome() == "Projeto novo 1");
}
CASO("UC-16 RN-04: energia caindo em qualquer gravação não perde nem repete tempo ou projeto") {
  struct { const char* nome; void (*acao)(); } acoes[] = {
    {"guardar", [] { trabGuardar(); }},
    {"trocar", [] { trabEscolher(1); }},
    {"criar", [] { projCriar(); }},
    {"concluir", [] { projConcluir(); }},
    {"renomear", [] { projRenomear(projId(0), "Outro nome"); }},
    {"enviar", [] { trabGuardar(); WiFi.ligado = true; assentar(); }},
  };
  for (auto& a : acoes) {
    int cortes = 0;
    for (int corte = 0; corte < 200; corte++, cortes++) {
      novo();
      assentar();
      WiFi.ligado = false;
      projCriar();
      parte(50);
      trabAlternar(); anda(30); trabAlternar();
      nvs.cortarEm = corte;
      bool caiu = false;
      try { a.acao(); } catch (Queda&) { caiu = true; }
      nvs.cortarEm = -1;
      if (!caiu) break;
      ligar();
      // Manta e Gorro voltam pela lista do site; o criado aqui não pode sumir
      WiFi.ligado = true;
      assentar();
      trabGuardar();
      assentar();
      bool certo = noSite() == 180 && !trabPendente();
      for (auto& p : site.partes) if (p.projeto.empty()) certo = false;
      if (!certo) printf("  %s, corte %d: %ld s no site\n", a.nome, corte, noSite());
      CONFERE(certo);
    }
    CONFERE(cortes > 0);
  }
}
CASO("Memória com defeito: a ação falha com aviso, e o tempo continua") {
  novo(true, false);
  trabAlternar(); anda(20);
  nvs.falhar = true;
  CONFERE(!trabGuardar() && trabEstado() == RODANDO && trabAviso()[0]);
  CONFERE(!projCriar() && projQuantos() == 0 && trabEstado() == RODANDO);
  nvs.falhar = false;
  projCriar();
  nvs.falhar = true;
  CONFERE(!projRenomear(projId(0), "Outro") && projNome(0) == "Projeto novo 1");
  trabAlternar(); anda(20);
  nvs.falhar = false;
  trabTocou();
  CONFERE(!trabAviso()[0] && trabGuardar() && naFila() == 20);
}

int main() {
  for (auto& c : casos) {
    casoAtual = c.first;
    int antes = falhas;
    c.second();
    printf("%s %s\n", falhas == antes ? "ok    " : "FALHOU", c.first);
  }
  printf("\n%zu casos, %d verificações, %d falhas\n", casos.size(), conferidas, falhas);
  return falhas > 0;
}
