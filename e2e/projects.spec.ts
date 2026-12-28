import { randomUUID } from "node:crypto";

import { Account, button, choose, confirm, expect, test } from "./support";

const PROJECT_URL = /\/projetos\/[0-9a-f]{8}-/;

test("UC-01: cria um projeto com total zero, e ele chega ao aparelho", async ({
  page,
  account,
}) => {
  await page.goto("/projetos");
  await button(page, "Novo projeto").click();
  await button(page, "Criar projeto").click();
  await expect(page.getByText("Informe um nome")).toBeVisible();

  await page.getByLabel("Nome do projeto").fill('Tapete "João" 🧶');
  await button(page, "Criar projeto").click();
  await page.waitForURL(PROJECT_URL);

  await expect(
    page.getByRole("heading", { name: 'Tapete "João" 🧶' }),
  ).toBeVisible();
  await expect(page.getByText("0 min", { exact: true })).toBeVisible();
  expect(await account.deviceProjects()).toEqual([
    { id: expect.any(String), nome: "Tapete Joao", segundos: 0 },
  ]);
});

test("UC-02 UC-21: cria um projeto de um cálculo e compara o tempo com o preço", async ({
  page,
  account,
}) => {
  await page.goto("/calculadora/croche");
  await page.getByLabel(/Tempo total/).fill("240");
  await page.getByLabel(/Complexidade/).fill("3");
  await button(page, "Calcular preço").click();
  await page.waitForURL(/resultado/);
  await button(page, "Salvar este cálculo").click();
  await page.getByRole("textbox", { name: "Nome do projeto" }).fill("Manta azul");
  await confirm(page, "Salvar cálculo");

  await page.goto("/historico");
  await page.getByRole("link", { name: /Ver detalhes de Manta azul/ }).click();
  await button(page, "Criar projeto deste cálculo").click();
  await page.waitForURL(PROJECT_URL);
  await expect(page.getByRole("heading", { name: "Manta azul" })).toBeVisible();

  const [project] = await account.deviceProjects();
  await account.addPart(3600, project.id);
  await page.reload();
  await expect(
    page.getByText("O trabalho levou 3 h a menos que o tempo do preço."),
  ).toBeVisible();
});

test("UC-03: lista os projetos por uso, com totais e filtro", async ({
  page,
  account,
}) => {
  const blanket = await account.createProject("Manta");
  await account.createProject("Gorro");
  await account.addPart(3600, blanket);
  await account.addPart(1800, blanket);
  await account.addPart(600);

  await page.goto("/projetos");
  const names = page.getByRole("heading", { name: /^(Manta|Gorro)$/ });
  await expect(names).toHaveText(["Manta", "Gorro"]);
  await expect(page.getByText("1 h 30 min")).toBeVisible();
  await expect(page.getByText("Sem projeto: 1 parte")).toBeVisible();

  await account.device("projetos/concluir", { id: blanket });
  await page.goto("/projetos");
  await expect(names).toHaveText(["Gorro"]);
  await page.goto("/projetos?situacao=concluidos");
  await expect(names).toHaveText(["Manta"]);
});

test("UC-04: renomeia um projeto criado no aparelho", async ({
  page,
  account,
}) => {
  const id = await account.createProject("Projeto novo 1");
  await page.goto(`/projetos/${id}`);
  await button(page, "Renomear").click();
  await page.getByLabel("Nome do projeto").fill("Cachecol");
  await confirm(page, "Salvar nome");
  await expect(page.getByRole("heading", { name: "Cachecol" })).toBeVisible();

  // The device may resend the creation. It must not bring the old name back.
  const again = await account.device("projetos", { id, nome: "Projeto novo 1" });
  expect(again.status).toBe(200);
  expect((await account.deviceProjects()).map(({ nome }) => nome)).toEqual([
    "Cachecol",
  ]);
});

test("UC-05: conclui e reabre um projeto", async ({ page, account }) => {
  const id = await account.createProject("Manta");
  await account.createProject("Gorro");
  await page.goto(`/projetos/${id}`);
  await button(page, "Concluir").click();
  await expect(button(page, "Reabrir")).toBeVisible();
  expect((await account.deviceProjects()).map(({ nome }) => nome)).toEqual([
    "Gorro",
  ]);

  // RN-04: a part timed before still goes to the finished project.
  await account.addPart(120, id);
  await page.reload();
  await expect(page.getByText("1 parte", { exact: true })).toBeVisible();

  await button(page, "Reabrir").click();
  await expect(button(page, "Concluir")).toBeVisible();
  expect((await account.deviceProjects())[0]).toEqual({
    id,
    nome: "Manta",
    segundos: 120,
  });
});

test("UC-06: excluir um projeto mantém as partes, sem projeto", async ({
  page,
  account,
}) => {
  const id = await account.createProject("Manta");
  const part = await account.addPart(3600, id);
  await page.goto(`/projetos/${id}`);
  await button(page, "Excluir").click();
  await page.getByRole("dialog").getByRole("button", { name: "Excluir" }).click();
  await page.waitForURL(/\/projetos$/);
  await expect(page.getByText("Sem projeto: 1 parte")).toBeVisible();

  const finish = await account.device("projetos/concluir", { id });
  expect(finish).toEqual({ status: 404, body: { erro: "projeto_inexistente" } });
  const resent = await account.device("sessoes", { id: part, segundos: 3600 });
  expect(resent).toEqual({
    status: 200,
    body: { id: part, projeto: null, total: null },
  });
  await page.goto(`/projetos/${id}`);
  await expect(page.getByText("404")).toBeVisible();
});

test("UC-17 UC-18: move partes, e os totais dos dois projetos mudam", async ({
  page,
  account,
}) => {
  const blanket = await account.createProject("Manta");
  await account.createProject("Gorro");
  await account.addPart(3600, blanket);
  await account.addPart(5400, blanket);
  await account.addPart(600);

  await page.goto(`/projetos/${blanket}`);
  await page.getByRole("button", { name: /^Mover parte de 1 h 30 min/ }).click();
  await choose(page, "Gorro");
  await confirm(page, "Mover");
  await expect(page.getByText("1 parte", { exact: true })).toBeVisible();

  await page.goto("/projetos/sem-projeto");
  await page.getByRole("button", { name: /^Mover parte de 10 min/ }).click();
  await choose(page, "Gorro");
  await confirm(page, "Mover");

  const totals = (await account.deviceProjects()).map(
    ({ nome, segundos }) => [nome, segundos],
  );
  expect(Object.fromEntries(totals)).toEqual({ Manta: 3600, Gorro: 6000 });
});

test("UC-19: adiciona, corrige e remove uma parte", async ({
  page,
  account,
}) => {
  const id = await account.createProject("Manta");
  const total = async () => (await account.deviceProjects())[0].segundos;
  const dialog = page.getByRole("dialog");
  await page.goto(`/projetos/${id}`);

  await button(page, "Adicionar parte").click();
  await button(page, "Adicionar").click();
  await expect(dialog.getByText("Informe uma duração")).toBeVisible();
  await dialog.getByLabel("Minutos").fill("70");
  await confirm(page, "Adicionar");
  expect(await total()).toBe(4200);

  await page.getByRole("button", { name: /^Corrigir parte de 1 h 10 min/ }).click();
  await dialog.getByLabel("Horas", { exact: true }).fill("2");
  await confirm(page, "Salvar");
  expect(await total()).toBe(7800);

  await page.getByRole("button", { name: /^Remover parte de 2 h 10 min/ }).click();
  await confirm(page, "Remover");
  await expect(page.getByText("Nenhuma parte cronometrada.")).toBeVisible();
  expect(await total()).toBe(0);
});

test("UC-20: calcula o preço com o tempo do projeto e liga os dois", async ({
  page,
  account,
}) => {
  const id = await account.createProject("Manta");
  await account.addPart(7860, id);
  await page.goto(`/projetos/${id}`);
  await page.getByRole("link", { name: /Calcular preço com/ }).click();
  await expect(page.getByText("Projeto: Manta")).toBeVisible();
  await expect(page.getByLabel(/Tempo total/)).toHaveValue("131");

  await page.getByLabel(/Complexidade/).fill("3");
  await button(page, "Calcular preço").click();
  await page.waitForURL(/resultado/);
  await page.reload();
  await button(page, "Salvar este cálculo").click();
  await expect(
    page.getByRole("textbox", { name: "Nome do projeto" }),
  ).toHaveValue("Manta");
  await confirm(page, "Salvar cálculo");
  await page.getByRole("link", { name: "Ver projeto" }).click();
  await expect(
    page.getByText("O tempo do preço é igual ao cronometrado."),
  ).toBeVisible();
});

test("UC-20: o seletor da calculadora usa um projeto ou partes soltas", async ({
  page,
  account,
}) => {
  const id = await account.createProject("Manta");
  await account.addPart(5400, id);
  await account.addPart(60);
  await page.goto("/calculadora/croche");

  await button(page, "Usar tempo cronometrado").click();
  await page.getByRole("checkbox").first().check();
  await confirm(page, "Usar tempo");
  await expect(page.getByLabel(/Tempo total/)).toHaveValue("1");
  await expect(page.getByText(/^Projeto: /)).toHaveCount(0);

  await button(page, "Usar tempo cronometrado").click();
  await page.getByRole("button", { name: /^Manta/ }).click();
  await expect(page.getByLabel(/Tempo total/)).toHaveValue("90");
  await expect(page.getByText("Projeto: Manta")).toBeVisible();
});

test("UC-20: o cálculo é salvo mesmo que o projeto tenha sido excluído", async ({
  page,
  account,
}) => {
  const id = await account.createProject("Manta");
  await account.addPart(3600, id);
  await page.goto(`/calculadora/croche?projeto=${id}`);
  await expect(page.getByText("Projeto: Manta")).toBeVisible();
  await page.getByLabel(/Complexidade/).fill("3");
  await button(page, "Calcular preço").click();
  await page.waitForURL(/resultado/);
  account.deleteProjects();
  await button(page, "Salvar este cálculo").click();
  await confirm(page, "Salvar cálculo");
  await expect(button(page, "Cálculo salvo")).toBeVisible();
});

test("Tatuagem: o projeto usa sessões e não aparece no aparelho", async ({
  page,
  account,
}) => {
  await page.goto("/projetos");
  await button(page, "Novo projeto").click();
  await page.getByLabel("Nome do projeto").fill("Dragão");
  await choose(page, "Tatuagem");
  await button(page, "Criar projeto").click();
  await page.waitForURL(PROJECT_URL);
  expect(await account.deviceProjects()).toEqual([]);

  for (const minutes of ["50", "70"]) {
    await button(page, "Adicionar parte").click();
    await page.getByRole("dialog").getByLabel("Minutos").fill(minutes);
    await confirm(page, "Adicionar");
  }
  await expect(page.getByText("2 partes")).toBeVisible();
  await page.getByRole("link", { name: /Calcular preço com/ }).click();
  await expect(page.getByLabel(/Quantidade de sess/)).toHaveValue("2");
  await expect(page.getByLabel(/Horas por/)).toHaveValue("1");
});

test("Cada conta só vê e só altera o que é seu", async ({
  page,
  account,
  browser,
}) => {
  const other = new Account();
  const id = await other.createProject("Segredo");

  await page.goto("/projetos");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText("Segredo")).toHaveCount(0);
  await page.goto(`/projetos/${id}`);
  await expect(page.getByText("404")).toBeVisible();

  const part = randomUUID();
  expect(
    await account.device("sessoes", { id: part, segundos: 60, projeto: id }),
  ).toEqual({ status: 201, body: { id: part, projeto: null, total: null } });
  expect((await account.device("projetos/concluir", { id })).status).toBe(404);
  expect(await other.deviceProjects()).toEqual([
    { id, nome: "Segredo", segundos: 0 },
  ]);

  const visitor = await browser.newPage();
  await visitor.goto("/projetos");
  await expect(visitor.getByText("Entre com o Google")).toBeVisible();
  await visitor.goto("/calculadora/croche");
  await expect(button(visitor, "Calcular preço")).toBeVisible();
  await expect(visitor.getByText("Usar tempo cronometrado")).toHaveCount(0);
});
