// Site simulado: segue a versão 2 do contrato (seção "Contrato com a web" do AGENTS.md)
#pragma once
#include <algorithm>
#include <regex>
#include "simulado/HTTPClient.h"

struct Site {
  struct Proj { std::string id, nome; bool concluido = false; };
  struct Parte { std::string id; long segundos; long fim; std::string projeto; };
  std::vector<Proj> projetos;  // mais recente primeiro
  std::vector<Parte> partes;
  std::vector<std::string> pedidos;  // "POST /caminho corpo"
  std::string token = std::string(43, 'T'), codigo = "0109";
  std::string modo = "ok";  // ok, 500, html, semrede, perde (grava e a resposta se perde), 400, lixo

  Proj* achar(const std::string& id) {
    for (auto& p : projetos) if (p.id == id) return &p;
    return nullptr;
  }
  long total(const std::string& id) {
    long t = 0;
    for (auto& p : partes) if (p.projeto == id) t += p.segundos;
    return t;
  }
  int contar(const std::string& trecho) {
    int n = 0;
    for (auto& p : pedidos) n += p.find(trecho) != std::string::npos;
    return n;
  }
  static std::string citar(const std::string& s) { return s.empty() ? "null" : "\"" + s + "\""; }

  Resposta tratar(const std::string& metodo, const std::string& caminho, const std::string& corpo) {
    static const std::string UUID = "[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}";
    static const std::regex CRIAR("\\{\"id\":\"(" + UUID + ")\",\"nome\":\"([ -~]{1,30})\"\\}"),
        CONCLUIR("\\{\"id\":\"(" + UUID + ")\"\\}"),
        PARTE("\\{\"id\":\"(" + UUID + ")\",\"segundos\":([0-9]+)(,\"fim\":([0-9]+))?(,\"projeto\":\"(" + UUID + ")\")?\\}");
    const Resposta invalida{400, "{\"erro\":\"requisicao_invalida\"}"};
    std::smatch m;
    if (caminho == "/api/dispositivo/projetos" && metodo == "GET") {
      std::string s;
      int n = 0;
      for (auto& p : projetos) {
        if (p.concluido || n++ >= 20) continue;
        s += (s.empty() ? "" : ",") + ("{\"id\":\"" + p.id) + "\",\"nome\":\"" + p.nome + "\",\"segundos\":" +
             std::to_string(total(p.id)) + "}";
      }
      return {200, "{\"projetos\":[" + s + "]}"};
    }
    if (caminho == "/api/dispositivo/projetos") {
      if (!std::regex_match(corpo, m, CRIAR)) return invalida;
      std::string id = m[1];
      if (achar(id)) return {200, "{\"id\":\"" + id + "\"}"};
      projetos.insert(projetos.begin(), {id, m[2]});
      return {201, "{\"id\":\"" + id + "\"}"};
    }
    if (caminho == "/api/dispositivo/projetos/renomear") {
      if (!std::regex_match(corpo, m, CRIAR)) return invalida;
      Proj* p = achar(m[1]);
      if (!p) return {404, "{\"erro\":\"projeto_inexistente\"}"};
      p->nome = m[2];
      return {200, "{\"id\":\"" + p->id + "\"}"};
    }
    if (caminho == "/api/dispositivo/projetos/concluir") {
      if (!std::regex_match(corpo, m, CONCLUIR)) return invalida;
      Proj* p = achar(m[1]);
      if (!p) return {404, "{\"erro\":\"projeto_inexistente\"}"};
      p->concluido = true;
      return {200, "{\"id\":\"" + p->id + "\"}"};
    }
    if (caminho == "/api/dispositivo/sessoes") {
      if (!std::regex_match(corpo, m, PARTE)) return invalida;
      long s = std::stol(m[2]);
      if (s < 1 || s > 86400) return invalida;
      std::string id = m[1], projeto = m[6];
      if (!achar(projeto)) projeto = "";
      auto p = std::find_if(partes.begin(), partes.end(), [&](auto& x) { return x.id == id; });
      bool nova = p == partes.end();
      if (nova) partes.push_back({id, s, m[4].length() ? std::stol(m[4]) : 0, projeto});
      else projeto = p->projeto;
      return {nova ? 201 : 200, "{\"id\":\"" + id + "\",\"projeto\":" + citar(projeto) + ",\"total\":" +
                                    (projeto.empty() ? "null" : std::to_string(total(projeto))) + "}"};
    }
    return {404, "<html>", "text/html"};
  }
  Resposta responder(const std::string& metodo, const std::string& caminho, const std::string& corpo, const std::string& aut) {
    pedidos.push_back(metodo + " " + caminho + " " + corpo);
    if (modo == "semrede") return {-1, "", ""};
    if (modo == "500") return {500, "{\"erro\":\"erro_interno\"}"};
    if (modo == "html") return {404, "<html>nao publicado</html>", "text/html"};
    if (modo == "400") return {400, "{\"erro\":\"requisicao_invalida\"}"};
    if (caminho == "/api/dispositivo/parear") {
      if (corpo != "{\"codigo\":\"" + codigo + "\"}") return {404, "{\"erro\":\"codigo_invalido\"}"};
      return {201, "{\"token\":\"" + token + "\"}"};
    }
    if (aut != "Bearer " + token) return {401, "{\"erro\":\"token_invalido\"}"};
    Resposta r = tratar(metodo, caminho, corpo);
    if (modo == "perde") return {-11, "", ""};
    if (modo == "lixo") r.corpo = r.corpo.substr(0, r.corpo.size() * 2 / 3);
    return r;
  }
};
inline Site site;
inline Resposta siteResponde(const std::string& m, const std::string& c, const std::string& b, const std::string& a) {
  return site.responder(m, c, b, a);
}
