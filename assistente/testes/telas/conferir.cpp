// Percorre as telas pelos botões, confere cada caso de uso e tira uma foto de cada tela.
// Só usa botões, tela e o site falso, para continuar valendo se a lógica mudar por dentro.
#include "simulador.h"
#include <map>

// ---------- Site falso, conforme o contrato ----------
struct ProjetoSite { std::string id, nome; long segundos; bool concluido; };
std::vector<ProjetoSite> noSite = {
  {"00000000-0000-4000-8000-000000000001", "Manta azul", 16200, false},
  {"00000000-0000-4000-8000-000000000002", "Gatinho amigurumi grande", 4000, false},
  {"00000000-0000-4000-8000-000000000003", "Bolsa de praia", 0, false},
};
std::map<std::string, std::string> partes;  // id da parte -> projeto
long semProjeto = 0;

std::string ler(const std::string& json, const std::string& nome) {
  size_t i = json.find("\"" + nome + "\":");
  if (i == std::string::npos) return "";
  i += nome.size() + 3;
  if (json[i] == '"') return json.substr(i + 1, json.find('"', i + 1) - i - 1);
  return json.substr(i, json.find_first_of(",}", i) - i);
}
ProjetoSite* achar(const std::string& id) {
  for (auto& p : noSite) if (p.id == id) return &p;
  return nullptr;
}
Resposta siteFalso(const std::string& metodo, const std::string& caminho, const std::string& corpo) {
  std::string id = ler(corpo, "id");
  if (caminho == "/api/dispositivo/parear")
    return ler(corpo, "codigo") == "1000" ? Resposta{201, "{\"token\":\"token-de-teste\"}"}
                                            : Resposta{404, "{\"erro\":\"codigo_invalido\"}"};
  if (caminho == "/api/dispositivo/projetos" && metodo == "GET") {
    std::string s;
    for (auto& p : noSite)
      if (!p.concluido) s += (s.empty() ? "" : ",") + ("{\"id\":\"" + p.id + "\",\"nome\":\"" + p.nome + "\",\"segundos\":" + std::to_string(p.segundos) + "}");
    return {200, "{\"projetos\":[" + s + "]}"};
  }
  if (caminho == "/api/dispositivo/projetos") {
    if (achar(id)) return {200, "{\"id\":\"" + id + "\"}"};
    noSite.insert(noSite.begin(), {id, ler(corpo, "nome"), 0, false});
    return {201, "{\"id\":\"" + id + "\"}"};
  }
  if (caminho == "/api/dispositivo/projetos/renomear") {
    if (!achar(id)) return {404, "{\"erro\":\"projeto_inexistente\"}"};
    achar(id)->nome = ler(corpo, "nome");
    return {200, "{\"id\":\"" + id + "\"}"};
  }
  if (caminho == "/api/dispositivo/projetos/concluir") {
    if (!achar(id)) return {404, "{\"erro\":\"projeto_inexistente\"}"};
    achar(id)->concluido = true;
    return {200, "{\"id\":\"" + id + "\"}"};
  }
  if (caminho == "/api/dispositivo/sessoes") {
    ProjetoSite* p = achar(ler(corpo, "projeto"));
    bool nova = !partes.count(id);
    partes[id] = p ? p->id : "";
    if (nova) (p ? p->segundos : semProjeto) += atol(ler(corpo, "segundos").c_str());
    return {nova ? 201 : 200, "{\"id\":\"" + id + "\",\"projeto\":" + (p ? "\"" + p->id + "\"" : "null") +
                              ",\"total\":" + (p ? std::to_string(p->segundos) : "null") + "}"};
  }
  return {404, ""};
}
void sincronizar() {
  for (int i = 0; i < 20; i++) { andar(50); if (!responderRede()) break; }
}

int main() {
  alarm(60);
  site = siteFalso;
  memoria["standby/seg"] = "0";  // nunca apaga; o standby tem a sua parte no fim
  setup();
  andar(300);
  foto("menu");

  // UC-12: "Sem projeto" existe antes de conectar ao site
  apertar(CONFIRMAR);
  CONFERIR(naTela("Qual projeto?") && naTela("Sem projeto") && naTela("+ Novo projeto"));
  foto("uc12-lista-sem-site");
  apertar(CONFIRMAR);
  CONFERIR(naTela("Sem projeto") && naTela("OK para iniciar") && naTela("00:00:00"));
  foto("uc12-sem-projeto");
  apertar(DIREITA);
  CONFERIR(!naTela("Concluir projeto?"));  // não há o que concluir
  apertar(VOLTAR);
  apertar(VOLTAR);
  CONFERIR(naTela("Hora do Croch"));

  // Sync: código errado e depois o certo (1000)
  WiFi.estado = WL_CONNECTED;
  apertar(DIREITA);
  foto("menu-ajustes");
  apertar(CONFIRMAR);
  CONFERIR(naTela("Ajustes") && naTela("Wi-Fi") && naTela("Sync") && naTela("Standby"));
  apertar(DIREITA);  // logo abaixo de Wi-Fi
  foto("ajustes-sync");
  apertar(CONFIRMAR);
  CONFERIR(naTela("Nao pareado"));
  foto("sync-nao-pareado");
  apertar(CONFIRMAR);
  foto("sync-codigo");
  for (int i = 0; i < 4; i++) apertar(CONFIRMAR);
  foto("sync-pareando");
  responderRede();
  CONFERIR(naTela("Codigo invalido"));
  foto("sync-codigo-invalido");
  apertar(CONFIRMAR);
  apertar(CONFIRMAR);
  apertar(DIREITA);
  for (int i = 0; i < 4; i++) apertar(CONFIRMAR);
  responderRede();
  CONFERIR(naTela("Pareado!"));
  foto("sync-pareado");
  sincronizar();
  apertar(CONFIRMAR);
  foto("sync-em-dia");
  apertar(VOLTAR);
  CONFERIR(aj == AJ_MENU && ajSel == OPCAO_SYNC);  // volta para Ajustes, na mesma linha
  apertar(VOLTAR);
  CONFERIR(aberto < 0);
  apertar(ESQUERDA);

  // UC-07: a lista mostra os projetos do site, com o nome cortado em 19 letras
  apertar(CONFIRMAR);
  sincronizar();
  CONFERIR(naTela("Manta azul") && naTela("Gatinho amigurumi g") && !naTela("Gatinho amigurumi gr"));
  foto("uc07-lista");
  for (int i = 0; i < 2 && cronSel != 0; i++) apertar(DIREITA);
  CONFERIR(cronSel == 0);
  apertar(CONFIRMAR);

  // UC-08 e UC-10: nome, parte atual e total com a parte atual
  CONFERIR(naTela("Manta azul") && naTela("Total: 04:30:00"));
  apertar(CONFIRMAR);
  andar(65000);
  CONFERIR(naTela("Crochetando") && naTela("00:01:05") && naTela("Total: 04:31:05"));
  foto("uc08-rodando");
  apertar(CONFIRMAR);
  CONFERIR(naTela("Segure OK: guardar") && naTela("Segure VOLTAR: apagar") && naTela("DIREITA: concluir"));
  foto("uc08-pausado");
  std::string pausado = tft.texto;
  andar(5000);
  CONFERIR(tft.texto == pausado);

  // UC-13: segurar VOLTAR apaga só a parte atual. Rodando, não apaga
  apertar(CONFIRMAR);
  apertar(VOLTAR, true);
  CONFERIR(naTela("Crochetando") && !naTela("Total: 04:30:00"));
  apertar(CONFIRMAR);
  apertar(VOLTAR, true);
  CONFERIR(naTela("00:00:00") && naTela("Total: 04:30:00"));
  foto("uc13-apagado");

  // UC-11: trocar guarda a parte no projeto anterior e o novo espera OK
  WiFi.estado = 0;
  apertar(CONFIRMAR);
  andar(30000);
  apertar(VOLTAR);
  CONFERIR(naTela("Qual projeto?"));
  foto("uc11-lista-com-tempo-aberto");
  apertar(CONFIRMAR);  // o mesmo projeto: o tempo continua
  CONFERIR(naTela("Crochetando") && naTela("00:00:30"));
  apertar(VOLTAR);
  apertar(DIREITA);
  apertar(CONFIRMAR);
  CONFERIR(naTela("Gatinho amigurumi g") && naTela("00:00:00") && naTela("Anterior guardado!"));
  foto("uc11-trocou");
  andar(3000);
  CONFERIR(naTela("00:00:00"));
  apertar(VOLTAR);
  while (cronSelId != noSite[0].id) apertar(DIREITA);
  apertar(CONFIRMAR);
  CONFERIR(naTela("Total: 04:30:3"));  // parte ainda não enviada conta uma vez (RN-03)

  // UC-09: segurar OK guarda, envia com Wi-Fi e o total não muda
  apertar(CONFIRMAR);
  andar(60000);
  apertar(CONFIRMAR, true);
  CONFERIR(naTela("Tempo guardado!") && naTela("Total: 04:31:3"));
  foto("uc09-guardado");
  std::string guardado = tft.texto.substr(tft.texto.find("Total: "), 15);
  WiFi.estado = WL_CONNECTED;
  sincronizar();
  CONFERIR(naTela(guardado.c_str()));
  CONFERIR(partes.size() == 2);

  // UC-24: criar com nome temporário
  apertar(VOLTAR);
  while (!cronNovoDestacado()) apertar(ESQUERDA);
  foto("uc24-lista");
  apertar(CONFIRMAR);
  CONFERIR(naTela("Criar projeto?") && naTela("Projeto novo 1") && !naTela("no site"));
  foto("uc24-criar");
  apertar(VOLTAR);
  CONFERIR(naTela("Qual projeto?"));
  apertar(CONFIRMAR);
  apertar(CONFIRMAR);
  CONFERIR(naTela("Projeto novo 1") && naTela("OK para iniciar"));
  foto("uc24-criado");
  sincronizar();
  CONFERIR(noSite[0].nome == "Projeto novo 1");

  // UC-25: com um projeto destacado, a dica aparece no título; segurar OK abre o teclado
  apertar(VOLTAR);
  CONFERIR(naTela("Qual projeto?") && cronSelId == noSite[0].id);
  andar(2100);
  CONFERIR(naTela("Segure OK: renomear") && !naTela("Qual projeto?"));
  foto("uc25-dica");
  while (!cronNovoDestacado()) apertar(ESQUERDA);
  andar(2500);
  CONFERIR(naTela("Qual projeto?"));  // não há o que renomear nesta linha
  apertar(DIREITA);
  CONFERIR(cronSelId == noSite[0].id);
  // Soltar o botão depois de segurar não digita nem salva
  apertar(CONFIRMAR, true);
  CONFERIR(naTela("Nome do projeto") && naTela("Projeto novo 1_") && tecTexto == "Projeto novo 1");
  foto("uc25-teclado");
  apertar(VOLTAR, true);  // segurar VOLTAR desiste
  CONFERIR(naTela("Qual projeto?") && naTela("Projeto novo 1") && !trabPendente());
  apertar(CONFIRMAR, true);
  for (int i = 0; i < 6; i++) apertar(VOLTAR);  // apaga "novo 1"
  apertar(CONFIRMAR);                           // "a"
  memoriaFalha = true;
  apertar(CONFIRMAR, true);
  CONFERIR(naTela("Falha ao guardar") && naTela("Projeto novo 1"));
  memoriaFalha = false;
  apertar(CONFIRMAR, true);
  for (int i = 0; i < 6; i++) apertar(VOLTAR);
  apertar(CONFIRMAR);
  apertar(CONFIRMAR, true);
  // Segurar OK salva e volta à lista, sem abrir o projeto nem o teclado de novo
  CONFERIR(cronTela == CRON_LISTA && naTela("Nome guardado!") && naTela("Projeto a"));
  foto("uc25-guardado");
  sincronizar();
  CONFERIR(noSite[0].nome == "Projeto a");
  // Tudo apagado e salvo: recusa. Depois, volta ao nome usado no resto do teste
  apertar(CONFIRMAR, true);
  for (int i = 0; i < 9; i++) apertar(VOLTAR);
  CONFERIR(cronTela == CRON_NOME && tecTexto == "");
  apertar(CONFIRMAR, true);
  CONFERIR(naTela("Nome vazio") && naTela("Projeto a"));
  projRenomear(cronSelId, "Projeto novo 1");
  sincronizar();
  // Um projeto que some da lista durante a digitação não recebe o nome
  apertar(CONFIRMAR, true);
  noSite[0].concluido = true;
  sincAbrirApp();
  sincronizar();
  CONFERIR(naTela("Nome do projeto"));
  apertar(CONFIRMAR, true);
  CONFERIR(naTela("Projeto saiu daqui"));
  noSite[0].concluido = false;
  sincAbrirApp();
  sincronizar();
  while (cronSelId != noSite[0].id) apertar(DIREITA);
  apertar(CONFIRMAR);
  CONFERIR(naTela("Projeto novo 1") && naTela("OK para iniciar"));

  // UC-22: aviso por cima de outro app
  apertar(CONFIRMAR);
  apertar(VOLTAR);
  apertar(VOLTAR);
  foto("menu-rodando");
  apertar(DIREITA);
  apertar(CONFIRMAR);
  apitos = 0;
  for (int i = 0; i < 120 && !naTela("Ainda crochetando?"); i++) { esperar(60); }
  CONFERIR(naTela("Ainda crochetando?") && apitos > 0);
  foto("uc22-pergunta");
  apertar(DIREITA);
  CONFERIR(naTela("Ainda crochetando?"));
  apertar(CONFIRMAR);
  CONFERIR(naTela("Projeto novo 1") && naTela("Crochetando"));
  for (int i = 0; i < 120 && !naTela("Ainda crochetando?"); i++) { esperar(60); }
  apertar(VOLTAR);
  CONFERIR(naTela("Projeto novo 1") && naTela("Segure OK: guardar"));
  foto("uc22-pausado");
  // Sem resposta, pausa sozinho e avisa
  apertar(CONFIRMAR);
  apertar(VOLTAR);
  apertar(VOLTAR);
  for (int i = 0; i < 120 && !naTela("PAUSADO SOZINHO"); i++) esperar(60);
  CONFERIR(naTela("Projeto novo 1") && naTela("PAUSADO SOZINHO"));
  foto("uc22-sem-resposta");

  // UC-23: concluir pede confirmação e vale também no site
  apertar(DIREITA);
  CONFERIR(naTela("Concluir projeto?") && naTela("Projeto novo 1"));
  foto("uc23-confirmar");
  apertar(VOLTAR);
  CONFERIR(naTela("Segure OK: guardar"));
  apertar(DIREITA);
  apertar(CONFIRMAR);
  CONFERIR(naTela("Projeto concluido!"));
  foto("uc23-concluido");
  apertar(DIREITA);
  CONFERIR(!naTela("Projeto novo 1"));
  sincronizar();
  CONFERIR(noSite[0].concluido && noSite[0].segundos > 0);

  // A lista muda de ordem no site e o destaque continua no mesmo projeto
  while (cronSelId != noSite[1].id) apertar(DIREITA);
  std::swap(noSite[1], noSite[3]);
  sincAbrirApp();
  sincronizar();
  CONFERIR(cronSelId == noSite[3].id && cronSelId == projId(cronSel) && cronSel == 2);

  // Falha na memória: avisa e não perde o tempo
  apertar(CONFIRMAR);
  apertar(CONFIRMAR);
  andar(5000);
  apertar(CONFIRMAR);
  memoriaFalha = true;
  apertar(CONFIRMAR, true);
  CONFERIR(naTela("Falha ao guardar") && naTela("00:00:05"));
  foto("falha-ao-guardar");
  memoriaFalha = false;
  apertar(CONFIRMAR, true);
  CONFERIR(naTela("Tempo guardado!"));

  // Standby: em Ajustes, logo abaixo de Sync. Até aqui, em "Nunca", a tela não apagou
  CONFERIR(luz());
  for (int i = 0; i < 5 && aberto >= 0; i++) apertar(VOLTAR);
  while (selecionado != AJUSTES) apertar(DIREITA);
  apertar(CONFIRMAR);
  CONFERIR(naTela("Wi-Fi") && naTela("Standby: Nunca"));
  foto("ajustes");
  apertar(CONFIRMAR);
  foto("wifi");
  apertar(VOLTAR);
  apertar(DIREITA);
  apertar(DIREITA);
  foto("ajustes-standby");
  apertar(CONFIRMAR);
  CONFERIR(naTela("5 seg") && naTela("10 seg") && naTela("30 seg") && naTela("60 seg") && naTela("Nunca"));
  foto("standby-opcoes");
  apertar(DIREITA);  // depois de "Nunca" volta para "5 seg"
  memoriaFalha = true;
  apertar(CONFIRMAR);
  CONFERIR(naTela("Falha ao guardar") && STANDBY_SEG[standbyOpcao] == 0);
  foto("standby-falha");
  memoriaFalha = false;
  apertar(CONFIRMAR);
  // UC-22: a pergunta fica logo abaixo do Standby
  apertar(VOLTAR);
  apertar(DIREITA);
  CONFERIR(ajSel == OPCAO_PERGUNTA && naTela("Pergunta: 1 hora"));
  foto("ajustes-pergunta");
  apertar(CONFIRMAR);
  CONFERIR(naTela("1 hora") && naTela("2 horas") && naTela("3 horas") && naTela("Nunca"));
  foto("pergunta-opcoes");
  apertar(ESQUERDA);
  memoriaFalha = true;
  apertar(CONFIRMAR);
  CONFERIR(naTela("Falha ao guardar") && perguntaOpcao == 0);
  memoriaFalha = false;
  apertar(CONFIRMAR);
  CONFERIR(aj == AJ_PERGUNTA && ajSel == 0);
  apertar(ESQUERDA);
  apertar(CONFIRMAR);
  CONFERIR(naTela("Pergunta: Nunca") && memoria["cronometro/horas"] == "0");
  apertar(CONFIRMAR);
  apertar(DIREITA);
  apertar(CONFIRMAR);
  CONFERIR(naTela("Pergunta: 1 hora") && memoria["cronometro/horas"] == "1");
  apertar(ESQUERDA);
  apertar(CONFIRMAR);
  apertar(DIREITA);
  apertar(CONFIRMAR);
  CONFERIR(naTela("Standby: 5 seg") && memoria["standby/seg"] == "5");
  andar(4800);
  CONFERIR(luz());
  andar(200);
  CONFERIR(!luz());

  // Nenhum botão faz nada no toque que acorda: nem curto, nem longo, nem ao soltar
  for (int b = 0; b < 4; b++)
    for (bool longo : {false, true}) {
      std::string antes = tft.texto;
      int sel = ajSel;
      CONFERIR(!luz());
      pinos[PINOS[b]] = 1;
      andar(60);
      CONFERIR(luz() && painelIgual());  // acende ao apertar, sem esperar soltar
      andar(longo ? 7000 : 0);           // segurar não repete nem deixa apagar
      CONFERIR(luz());
      pinos[PINOS[b]] = 0;
      andar(60);
      CONFERIR(aberto == AJUSTES && aj == AJ_MENU && ajSel == sel && tft.texto == antes);
      andar(4800);
      CONFERIR(luz());  // a conta recomeçou
      andar(300);
      CONFERIR(!luz());
    }
  apertar(DIREITA);
  apertar(DIREITA);  // o segundo toque já vale: de Standby para Pergunta
  CONFERIR(ajSel == OPCAO_PERGUNTA);
  apertar(DIREITA);
  CONFERIR(ajSel == 0);
  // Um toque longo que começou com a tela acesa não é cortado pelo standby
  andar(4700);
  apertar(CONFIRMAR, true);
  CONFERIR(luz() && aj == AJ_WIFI);
  // Teclado de senha: todas as camadas cabem na tela
  WiFi.busca = 1;
  apertar(CONFIRMAR);
  andar(100);
  CONFERIR(aj == AJ_REDES);
  apertar(ESQUERDA);  // "Outra rede..."
  apertar(CONFIRMAR);
  CONFERIR(aj == AJ_NOME);
  foto("teclado-letras");
  for (int c = 0; c < 3; c++) {
    while (tecPos != (int)strlen(CAMADAS[tecCamada])) apertar(ESQUERDA);
    apertar(CONFIRMAR);
  }
  foto("teclado-simbolos");
  apertar(VOLTAR);
  CONFERIR(aj == AJ_WIFI);
  apertar(VOLTAR);
  apertar(VOLTAR);

  // O cronômetro continua igual com a tela apagada
  while (selecionado != 0) apertar(DIREITA);
  apertar(CONFIRMAR);
  apertar(CONFIRMAR);
  CONFERIR(naTela("OK para iniciar"));
  apertar(CONFIRMAR);
  sincronizar();  // com um pedido em curso, o processador não desacelera
  unsigned long comeco = relogio;
  andar(600000);
  CONFERIR(!luz() && trabEstado() == RODANDO);
  CONFERIR(cpuMhz == 80);  // sem tela, o processador economiza
  apertar(CONFIRMAR);
  CONFERIR(luz() && naTela("Crochetando") && naTela("00:10:00") && relogio - comeco < 601000);
  CONFERIR(cpuMhz == 240);
  apertar(CONFIRMAR);
  CONFERIR(naTela("Segure OK: guardar"));
  apertar(CONFIRMAR);

  // UC-22 com a tela apagada: a pergunta acende a tela, e o primeiro toque depois disso já responde
  andar(6000);
  CONFERIR(!luz());
  for (int i = 0; i < 4000 && !luz(); i++) esperar(1);
  CONFERIR(luz() && naTela("Ainda crochetando?") && painelIgual());
  apertar(CONFIRMAR);
  CONFERIR(naTela("Crochetando") && !trabPergunta());
  // Sem resposta, o aviso de que pausou espera a pessoa acordar a tela
  for (int i = 0; i < 5000 && trabEstado() == RODANDO; i++) esperar(1);
  andar(6000);
  CONFERIR(!luz() && trabEstado() == PAUSADO);
  apertar(VOLTAR);
  CONFERIR(luz() && naTela("PAUSADO SOZINHO"));

  // A escolha volta depois de religar; sem escolha, são 30 segundos
  standbyOpcao = 2;
  standbyIniciar();
  CONFERIR(STANDBY_SEG[standbyOpcao] == 5);
  memoria.erase("standby/seg");
  standbyOpcao = 2;
  standbyIniciar();
  andar(29000);
  CONFERIR(luz());
  andar(1100);
  CONFERIR(!luz());

  printf("%s: %d erro(s)\n", erros ? "FALHOU" : "telas ok", erros);
  return erros > 0;
}
