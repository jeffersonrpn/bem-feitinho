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
  apertar(CONFIRMAR);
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
  CONFERIR(naTela("Segure OK: guardar") && naTela("Segure VOLTA: apagar"));
  foto("uc08-pausado");
  std::string pausado = tft.texto;
  andar(5000);
  CONFERIR(tft.texto == pausado);

  // UC-13: segurar VOLTA apaga só a parte atual. Rodando, não apaga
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
  CONFERIR(naTela("Criar projeto?") && naTela("Projeto novo 1"));
  foto("uc24-criar");
  apertar(VOLTAR);
  CONFERIR(naTela("Qual projeto?"));
  apertar(CONFIRMAR);
  apertar(CONFIRMAR);
  CONFERIR(naTela("Projeto novo 1") && naTela("OK para iniciar"));
  foto("uc24-criado");
  sincronizar();
  CONFERIR(noSite[0].nome == "Projeto novo 1");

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
  for (int i = 0; i < 120 && !naTela("Pausado sozinho"); i++) esperar(60);
  CONFERIR(naTela("Projeto novo 1") && naTela("Pausado sozinho"));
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

  printf("%s: %d erro(s)\n", erros ? "FALHOU" : "telas ok", erros);
  return erros > 0;
}
