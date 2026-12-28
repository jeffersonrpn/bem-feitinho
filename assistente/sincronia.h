// Troca de dados com o site, sem telas: pareamento, envios e lista de projetos
#pragma once
#include <WiFi.h>
#include <Preferences.h>
#include "api.h"
#include "trabalho.h"

enum SincPedido { PED_NENHUM, PED_PAREAR, PED_CRIAR, PED_PARTE, PED_RENOMEAR, PED_CONCLUIR, PED_LISTA };
enum SincPareamento {
  PAREAR_NADA, PAREAR_ESPERA, PAREAR_OK, PAREAR_NAO_SALVO, PAREAR_SEM_WIFI,
  PAREAR_CODIGO_INVALIDO, PAREAR_SEM_CONEXAO, PAREAR_FALHA_SITE, PAREAR_DESFEITO
};
// Espera cada vez maior depois de uma falha: 30 s, 1 min, 2 min... até 16 min
struct Recuo {
  unsigned long quando = 0, espera = 0;
  bool ativo() { return espera && millis() - quando < espera; }
  void falhou() {
    espera = espera == 0 ? 30000 : espera < 960000 ? espera * 2 : espera;
    quando = millis();
  }
  void limpar() { espera = 0; }
};

Preferences sitePrefs;
String siteToken;
SincPedido sincPedido = PED_NENHUM;
String sincItem;       // id do item no pedido atual, ou no último que falhou
String sincNome;       // nome enviado no pedido de renomear
String sincCodigo;     // código digitado, esperando a vez
bool sincPedirLista = false;
Recuo recuoEnvio, recuoLista;
SincPareamento sincPareamento = PAREAR_NADA;

void sincIniciar() {
  sitePrefs.begin("site", false);
  siteToken = sitePrefs.getString("token", "");
  sincPedirLista = true;
  configTime(0, 0, "pool.ntp.org", "time.google.com");  // UTC, para o campo "fim"
}

// ---------- Para as telas ----------
bool sincPareado() { return siteToken.length() > 0; }
bool sincEnviando() { return sincPedido >= PED_CRIAR && sincPedido <= PED_CONCLUIR; }
bool sincFalhou() { return recuoEnvio.espera > 0 && trabPendente() && !sincEnviando(); }
// Resultado do último pareamento, ou PAREAR_DESFEITO se o aparelho foi desconectado no site
SincPareamento sincResultado() { return sincPareamento; }
void sincVisto() { if (sincPareamento != PAREAR_ESPERA) sincPareamento = PAREAR_NADA; }
void sincParear(const String& codigo) {
  sincCodigo = codigo;
  sincPareamento = PAREAR_ESPERA;
  versao++;
}
// "Enviar agora": não espera o recuo
void sincAgora() {
  recuoEnvio.limpar();
  recuoLista.limpar();
  sincPedirLista = true;
  versao++;
}
// Chamar ao abrir Hora do Crochê: pede a lista sem travar os botões (UC-15)
void sincAbrirApp() {
  sincPedirLista = true;
  recuoLista.limpar();
}

// ---------- Respostas ----------
void sincRespostaParear() {
  String token = apiCampo("token"), erro = apiCampo("erro");
  if (apiStatus == 201 && token.length()) {
    siteToken = token;
    sincAgora();
    sincPareamento = sitePrefs.putString("token", token) > 0 ? PAREAR_OK : PAREAR_NAO_SALVO;
  } else if (erro == "codigo_invalido" || erro == "requisicao_invalida") sincPareamento = PAREAR_CODIGO_INVALIDO;
  else sincPareamento = apiStatus < 0 ? PAREAR_SEM_CONEXAO : PAREAR_FALHA_SITE;
}
// Só vale se o site devolveu a lista inteira; senão a guardada continua
bool sincLerLista() {
  static Projeto novos[PROJ_MAX];
  int n = 0;
  bool achou = false;
  Json j(apiResposta);
  String k;
  j.exige('{');
  while (j.chave(&k)) {
    if (k != "projetos") { j.valor(); continue; }
    achou = true;
    j.exige('[');
    while (j.ok && !j.come(']')) {
      if (n) j.exige(',');
      j.exige('{');
      Projeto p;
      while (j.chave(&k)) {
        String v = j.valor();
        if (k == "id") p.id = v;
        else if (k == "nome") p.nome = v.substring(0, v.length() < PROJ_NOME ? v.length() : PROJ_NOME);
        else if (k == "segundos") p.segundos = strtoul(v.c_str(), nullptr, 10);
      }
      if (p.id.length() != 36 || !p.nome.length()) j.ok = false;
      if (j.ok && n < PROJ_MAX) novos[n++] = p;
    }
  }
  if (!j.ok || !achou) return false;
  projReceber(novos, n);
  return true;
}
// Tira das filas o item que o site respondeu. `aceito` = false para um item recusado
void sincConcluirItem(bool aceito) {
  if (sincPedido == PED_PARTE) {
    int i = filaIndice(sincItem);
    if (i < 0) return;
    String projeto = apiCampo("projeto"), total = apiCampo("total");
    int j = projIndice(projeto);
    // Uma parte recusada sai da fila, mas a última fica guardada para investigar
    if (!aceito) sitePrefs.putString("recusada", fila[i]);
    else if (j >= 0 && total.length()) {
      projetos[j].segundos = strtoul(total.c_str(), nullptr, 10);
      projGravar();
    }
    filaTirar(i);
    return;
  }
  int j = projIndice(sincItem);
  if (j < 0) return;
  if (sincPedido == PED_CRIAR) projetos[j].criar = false;
  else if (sincPedido == PED_RENOMEAR) {
    // Se a pessoa mudou o nome de novo durante o pedido, o mais novo ainda precisa ir
    if (projetos[j].nome == sincNome) projetos[j].renomear = false;
  }
  else projRemover(j);
  projGravar();
  versao++;
}
void sincResposta() {
  String erro = apiCampo("erro");
  bool ok = apiStatus == 200 || apiStatus == 201;
  if (apiStatus == 401 && erro == "token_invalido") {
    siteToken = "";
    sitePrefs.remove("token");
    // Não atrapalha quem já está pareando de novo
    if (sincPareamento != PAREAR_ESPERA) sincPareamento = PAREAR_DESFEITO;
    return;
  }
  if (sincPedido == PED_LISTA) {
    // Algo entrou na fila durante o pedido: esta lista já nasceu velha
    if (trabPendente()) sincPedirLista = true;
    else if (ok && sincLerLista()) recuoLista.limpar();
    else {
      sincPedirLista = true;
      recuoLista.falhou();
    }
    return;
  }
  // Confere o corpo: só apaga se o site confirmou este id
  bool aceito = ok && apiCampo("id") == sincItem;
  bool recusado = (apiStatus == 400 && erro == "requisicao_invalida") ||
                  (apiStatus == 404 && erro == "projeto_inexistente" &&
                   (sincPedido == PED_RENOMEAR || sincPedido == PED_CONCLUIR));
  if (!aceito && !recusado) {
    recuoEnvio.falhou();
    return;
  }
  sincConcluirItem(aceito);
  sincItem = "";
  sincPedirLista = true;
  recuoEnvio.limpar();
  recuoLista.limpar();
}

// ---------- Pedidos ----------
void sincPedir(SincPedido pedido, const String& item, const char* caminho, const String& corpo) {
  sincPedido = pedido;
  sincItem = item;
  versao++;
  apiEnviar(caminho, corpo, pedido == PED_PAREAR ? String("") : siteToken);
}
// A ordem do contrato: criações, partes, nomes, conclusões e, sem nada pendente, a lista
void sincProximo() {
  if (!recuoEnvio.ativo()) {
    for (int j = 0; j < projTotal; j++)
      if (projetos[j].criar) {
        sincPedir(PED_CRIAR, projetos[j].id, "/api/dispositivo/projetos",
                  "{\"id\":\"" + projetos[j].id + "\",\"nome\":\"" + projetos[j].nome + "\"}");
        return;
      }
    // A parte que falhou vai de novo primeiro: o site pode já tê-la somado, e o total
    // devolvido por outra contaria seu tempo duas vezes
    int i = filaIndice(sincItem);
    if (i < 0) i = filaPrimeira();
    if (i >= 0) {
      String id = campo(fila[i], 0), fim = campo(fila[i], 2), projeto = campo(fila[i], 3);
      String corpo = "{\"id\":\"" + id + "\",\"segundos\":" + campo(fila[i], 1);
      if (fim.toInt() > 0) corpo += ",\"fim\":" + fim;
      if (projeto.length()) corpo += ",\"projeto\":\"" + projeto + "\"";
      sincPedir(PED_PARTE, id, "/api/dispositivo/sessoes", corpo + "}");
      return;
    }
    for (int j = 0; j < projTotal; j++)
      if (projetos[j].renomear) {
        sincNome = projetos[j].nome;
        sincPedir(PED_RENOMEAR, projetos[j].id, "/api/dispositivo/projetos/renomear",
                  "{\"id\":\"" + projetos[j].id + "\",\"nome\":\"" + sincNome + "\"}");
        return;
      }
    for (int j = 0; j < projTotal; j++)
      if (projetos[j].concluir) {
        sincPedir(PED_CONCLUIR, projetos[j].id, "/api/dispositivo/projetos/concluir",
                  "{\"id\":\"" + projetos[j].id + "\"}");
        return;
      }
  }
  if (sincPedirLista && !recuoLista.ativo() && !trabPendente()) {
    sincPedirLista = false;
    sincPedir(PED_LISTA, "", "/api/dispositivo/projetos", "");
  }
}
// Chamado sempre no loop: trata a resposta e inicia o próximo pedido
void sincManter() {
  if (apiEstado == API_OCUPADA) return;
  if (apiEstado == API_PRONTA) {
    if (sincPedido == PED_PAREAR) sincRespostaParear();
    else if (sincPedido != PED_NENHUM) sincResposta();
    sincPedido = PED_NENHUM;
    versao++;
    apiEstado = API_LIVRE;
  }
  bool on = WiFi.status() == WL_CONNECTED;
  if (sincCodigo.length()) {
    String corpo = "{\"codigo\":\"" + sincCodigo + "\"}";
    sincCodigo = "";
    if (on) sincPedir(PED_PAREAR, sincItem, "/api/dispositivo/parear", corpo);
    else {
      sincPareamento = PAREAR_SEM_WIFI;
      versao++;
    }
    return;
  }
  if (on && siteToken.length()) sincProximo();
}
