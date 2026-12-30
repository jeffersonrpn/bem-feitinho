import { randomUUID } from "node:crypto";

import type { Page } from "@playwright/test";

import {
  Account,
  button,
  closeNotice,
  confirm,
  expect,
  openPart,
  rename,
  test,
} from "./support";

const PROJECT_URL = /\/projetos\/[0-9a-f]{8}-/;

/** Chooses how hard the work was, from 1 to 10. */
async function chooseEffort(page: Page, level: number) {
  await page.getByRole("radio", { name: new RegExp(`^${level} de 10`) }).check();
}

/** Fills in the price of 4 hours of crochet, which is R$ 84,00. */
async function fillPrice(page: Page) {
  await page.getByLabel("Horas", { exact: true }).fill("4");
  await chooseEffort(page, 3);
  await expect(page.getByLabel(/^Preço/)).toHaveValue(/84,00/);
}

test("UC-01: cria um projeto com total zero, e ele chega ao aparelho", async ({
  page,
  account,
}) => {
  await page.goto("/");
  await button(page, "+ Novo projeto").click();
  await button(page, "Pôr na mesa").click();
  await expect(page.getByText("Informe um nome")).toBeVisible();

  await page.getByLabel("Como vai se chamar?").fill('Tapete "João" 🧶');
  await button(page, "Pôr na mesa").click();
  await expect(page.getByText("Ainda não começou")).toBeVisible();
  await page.getByRole("link", { name: /Tapete "João"/ }).click();
  await page.waitForURL(PROJECT_URL);

  await expect(
    page.getByRole("heading", { name: 'Tapete "João" 🧶' }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "0 min" })).toBeVisible();
  expect(await account.deviceProjects()).toEqual([
    { id: expect.any(String), nome: "Tapete Joao", segundos: 0 },
  ]);
});

test("UC-02 UC-21: guarda um preço em um projeto novo e compara o tempo", async ({
  page,
  account,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Quanto cobrar?" }).click();
  await expect(
    page.getByText("Diga o tempo e o trabalho que deu"),
  ).toBeVisible();
  await fillPrice(page);
  await button(page, "Guardar").click();
  await expect(page.getByText("Dê um nome para guardar.")).toBeVisible();
  await page.getByLabel("O que você fez?").fill("Manta azul");
  await button(page, "Guardar").click();
  await page.waitForURL(PROJECT_URL);
  await expect(page.getByRole("heading", { name: "Manta azul" })).toBeVisible();

  const [project] = await account.deviceProjects();
  expect(project).toMatchObject({ nome: "Manta azul", segundos: 0 });
  await account.addPart(3600, project.id);
  await page.reload();
  await expect(
    page.getByText("O trabalho tem 3 h a menos que o preço."),
  ).toBeVisible();
});

test("Preço: soma detalhes, mostra a conta e aceita um preço próprio", async ({
  page,
  account,
}) => {
  const id = await account.createProject("Manta");
  const price = page.getByLabel(/^Preço/);
  await page.goto(`/calculadora/croche/resultado`);
  await page.waitForURL(/croche$/);
  await button(page, "Manta").click();
  await fillPrice(page);

  await button(page, "+ Materiais").click();
  await page.getByLabel(/^Custo com materiais/).fill("10");
  await expect(price).toHaveValue(/98,00/);
  await button(page, "Ver a conta").click();
  await expect(page.getByText("Seu trabalho", { exact: true })).toBeVisible();
  await button(page, "+ Lucro").click();
  await page.getByLabel(/^Margem de lucro/).fill("100");
  await expect(
    page.getByText("O lucro precisa ser menor que 100%."),
  ).toBeVisible();
  await page.getByRole("button", { name: /^Tirar Margem/ }).click();

  await price.fill("120,5");
  await price.press("Enter");
  await expect(page.getByText(/Voltar para o sugerido, R\$\s98,00/)).toBeVisible();
  await button(page, "Guardar no projeto").click();
  await page.waitForURL(`/projetos/${id}`);
  await expect(page.getByText(/120,50/).first()).toBeVisible();

  // The next price starts from the last answers, and learns from the own price.
  await page.goto(`/calculadora/croche?projeto=${id}`);
  await expect(page.getByLabel(/^Custo com materiais/)).toHaveValue("10");
  await expect(price).toHaveValue(/120,50/);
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

  await page.goto("/");
  const names = page.getByRole("heading", { name: /^(Manta|Gorro)$/ });
  await expect(names).toHaveText(["Manta", "Gorro"]);
  await expect(page.getByText("1 h 30 min de trabalho")).toBeVisible();
  await expect(
    page.getByText("10 min sem projeto. De qual é?"),
  ).toBeVisible();

  await account.device("projetos/concluir", { id: blanket });
  await page.goto("/");
  await expect(names).toHaveText(["Gorro"]);
  await page.getByText("Projetos prontos (1)").click();
  await expect(names).toHaveText(["Gorro", "Manta"]);
});

test("UC-04: renomeia um projeto criado no aparelho", async ({
  page,
  account,
}) => {
  const id = await account.createProject("Projeto novo 1");
  await page.goto(`/projetos/${id}`);
  await rename(page, "Cachecol");

  // An empty name is not saved, and the old one comes back.
  const name = page.getByLabel("Nome do projeto");
  await name.fill(" ");
  await name.blur();
  await expect(name).toHaveValue("Cachecol");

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
  await button(page, "Terminei!").click();
  await page.waitForURL("/");
  await expect(page.getByText("Manta ficou pronto!")).toBeVisible();
  await expect(page.getByText("Projetos prontos (1)")).toBeVisible();
  expect((await account.deviceProjects()).map(({ nome }) => nome)).toEqual([
    "Gorro",
  ]);
  await button(page, "Desfazer").click();
  await expect(page.getByText("Projetos prontos (1)")).toHaveCount(0);
  expect(await account.deviceProjects()).toHaveLength(2);

  // RN-04: a part timed before still goes to the finished project.
  await account.device("projetos/concluir", { id });
  await account.addPart(120, id);
  await page.goto(`/projetos/${id}`);
  await expect(page.getByText(/^1 parte,/)).toBeVisible();

  await button(page, "Voltar para a mesa").click();
  await expect(button(page, "Terminei!")).toBeVisible();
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
  await button(page, "Excluir projeto").click();
  await page.waitForURL("/");
  await expect(page.getByRole("link", { name: /^Manta/ })).toHaveCount(0);
  await button(page, "Desfazer").click();
  await expect(page.getByRole("link", { name: /^Manta/ })).toBeVisible();
  expect(await account.deviceProjects()).toHaveLength(1);

  await page.getByRole("link", { name: /^Manta/ }).click();
  await button(page, "Excluir projeto").click();
  await page.waitForURL("/");
  await closeNotice(page);
  await expect(page.getByText("1 h sem projeto. De qual é?")).toBeVisible();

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
  await openPart(page, "1 h 30 min");
  await button(page, "Gorro").click();
  await expect(page.getByText(/^1 parte,/)).toBeVisible();

  await page.goto("/projetos/sem-projeto");
  await openPart(page, "10 min");
  await button(page, "Gorro").click();
  await expect(page.getByText("Foi para Gorro")).toBeVisible();

  const totals = (await account.deviceProjects()).map(
    ({ nome, segundos }) => [nome, segundos],
  );
  expect(Object.fromEntries(totals)).toEqual({ Manta: 3600, Gorro: 6000 });
});

test("UC-17: o início pergunta de qual projeto é a parte, e dá para desfazer", async ({
  page,
  account,
}) => {
  await account.createProject("Manta");
  await account.addPart(600);
  const total = async () => (await account.deviceProjects())[0].segundos;
  await page.goto("/");

  await button(page, "Manta").click();
  await expect(page.getByText("10 min de trabalho")).toBeVisible();
  await expect(page.getByText(/De qual é/)).toHaveCount(0);
  expect(await total()).toBe(600);

  await button(page, "Desfazer").click();
  await expect(page.getByText("10 min sem projeto. De qual é?")).toBeVisible();
  expect(await total()).toBe(0);
});

test("Início: os links antigos abrem a lista certa, e um cálculo pode ser removido", async ({
  page,
  account,
}) => {
  // Only a price from before the projects, or of a deleted one, has no project.
  await page.goto("/calculadora/croche");
  await fillPrice(page);
  await page.getByLabel("O que você fez?").fill("Manta azul");
  await button(page, "Guardar").click();
  await page.waitForURL(PROJECT_URL);
  account.deleteProjects();
  const id = await account.createProject("Gorro");
  await account.device("projetos/concluir", { id });

  await page.goto("/projetos?situacao=concluidos");
  await expect(page.getByRole("link", { name: /Gorro/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Manta azul/ })).toHaveCount(0);

  await page.goto("/historico");
  await page.getByRole("link", { name: /Manta azul/ }).click();
  await button(page, "Remover cálculo").click();
  await confirm(page, "Remover");
  await page.waitForURL(/ver=precos/);
  await expect(
    page.getByRole("heading", { name: "Na sua mesa" }),
  ).toBeVisible();
  await expect(page.getByText("Manta azul")).toHaveCount(0);
});

test("Início: depois do login, guarda o preço que estava esperando", async ({
  page,
  account,
}) => {
  await page.goto("/assistente");
  await page.evaluate(() =>
    sessionStorage.setItem(
      "bem-feitinho:pending-calculation",
      JSON.stringify({
        calculatorId: "crochet",
        values: { complexity: 3, totalTime: 2 },
        adjustedTotal: 80,
        priceSource: "manual",
        projectName: "Cachecol",
      }),
    ),
  );
  await page.goto("/");
  await page.waitForURL(PROJECT_URL);
  await expect(page.getByRole("heading", { name: "Cachecol" })).toBeVisible();
  await page.getByText("Ver o preço guardado").click();
  await expect(page.getByRole("link", { name: /80,00/ })).toBeVisible();
  await page.goto("/");
  await expect(page.getByRole("link", { name: /Cachecol.*80,00/ })).toBeVisible();
  expect(await account.deviceProjects()).toHaveLength(1);
});

test("UC-19: adiciona, corrige e remove uma parte", async ({
  page,
  account,
}) => {
  const id = await account.createProject("Manta");
  const total = async () => (await account.deviceProjects())[0].segundos;
  const minutes = page.getByLabel("Minutos", { exact: true });
  await page.goto(`/projetos/${id}`);

  await button(page, "+ Somar um tempo que faltou").click();
  await button(page, "Somar").click();
  await expect(page.getByText("Informe um tempo de 1 minuto")).toBeVisible();
  await minutes.fill("70");
  await button(page, "Somar").click();
  await expect(page.getByRole("heading", { name: "1 h 10 min" })).toBeVisible();
  expect(await total()).toBe(4200);

  await openPart(page, "1 h 10 min");
  await page.getByLabel("Horas", { exact: true }).fill("2");
  await button(page, "Tirar 5 minutos").click();
  await button(page, "Guardar este tempo").click();
  await expect(page.getByRole("heading", { name: "2 h 5 min" })).toBeVisible();
  expect(await total()).toBe(7500);
  await button(page, "Desfazer").click();
  await expect(page.getByRole("heading", { name: "1 h 10 min" })).toBeVisible();
  expect(await total()).toBe(4200);

  await openPart(page, "1 h 10 min");
  await button(page, "Apagar esta parte").click();
  await expect(page.getByRole("heading", { name: "0 min" })).toBeVisible();
  await button(page, "Desfazer").click();
  await expect(page.getByRole("heading", { name: "1 h 10 min" })).toBeVisible();
  expect(await total()).toBe(4200);

  // Leaving the page ends the time to undo.
  await openPart(page, "1 h 10 min");
  await button(page, "Apagar esta parte").click();
  await page.getByRole("link", { name: "Meus projetos" }).click();
  await expect(page.getByText("Ainda não começou")).toBeVisible();
  expect(await total()).toBe(0);
});

test("UC-20: calcula o preço com o tempo do projeto e liga os dois", async ({
  page,
  account,
}) => {
  const id = await account.createProject("Manta");
  await account.addPart(7860, id);
  await page.goto(`/projetos/${id}`);
  await page.getByRole("link", { name: "Quanto cobrar por este?" }).click();
  await expect(button(page, "Manta")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("Horas", { exact: true })).toHaveValue("2");
  await expect(page.getByLabel("Minutos", { exact: true })).toHaveValue("11");

  await chooseEffort(page, 3);
  await button(page, "Guardar no projeto").click();
  await page.waitForURL(`/projetos/${id}`);
  await expect(
    page.getByText("Feito com o tempo certinho."),
  ).toBeVisible();
});

test("UC-20: a tela de preço usa um projeto ou partes soltas", async ({
  page,
  account,
}) => {
  const id = await account.createProject("Manta");
  const hours = page.getByLabel("Horas", { exact: true });
  const minutes = page.getByLabel("Minutos", { exact: true });
  await account.addPart(5400, id);
  await account.addPart(60);
  await account.addPart(120);
  await page.goto("/calculadora/croche");

  await page.getByRole("button", { name: /^1 min/ }).click();
  await page.getByRole("button", { name: /^2 min/ }).click();
  await expect(minutes).toHaveValue("3");
  await button(page, "Somar 15 minutos").click();
  await expect(minutes).toHaveValue("18");
  await expect(page.getByRole("button", { name: /^1 min/ })).toHaveAttribute(
    "aria-pressed",
    "false",
  );

  await button(page, "Manta").click();
  await expect(hours).toHaveValue("1");
  await expect(minutes).toHaveValue("30");
  await expect(page.getByText("O cronômetro marcou 1 h 30 min")).toBeVisible();
});

test("UC-20: o preço é guardado mesmo que o projeto tenha sido excluído", async ({
  page,
  account,
}) => {
  const id = await account.createProject("Manta");
  await account.addPart(3600, id);
  await page.goto(`/calculadora/croche?projeto=${id}`);
  await chooseEffort(page, 3);
  account.deleteProjects();
  await button(page, "Guardar no projeto").click();
  await page.waitForURL(PROJECT_URL);
  await expect(page.getByRole("heading", { name: "Manta" })).toBeVisible();
  expect(page.url()).not.toContain(id);
});

test("Tatuagem: o projeto usa sessões e não aparece no aparelho", async ({
  page,
  account,
}) => {
  await page.goto("/");
  await button(page, "+ Novo projeto").click();
  await page.getByLabel("Como vai se chamar?").fill("Dragão");
  await page.getByText("Tatuagem", { exact: true }).click();
  await button(page, "Pôr na mesa").click();
  await page.getByRole("link", { name: /Dragão/ }).click();
  await page.waitForURL(PROJECT_URL);
  expect(await account.deviceProjects()).toEqual([]);

  for (const minutes of ["50", "70"]) {
    await button(page, "+ Somar um tempo que faltou").click();
    await page.getByLabel("Minutos", { exact: true }).fill(minutes);
    await button(page, "Somar").click();
    await expect(button(page, "Somar")).toHaveCount(0);
  }
  await expect(page.getByText(/^2 partes,/)).toBeVisible();
  await page.getByRole("link", { name: "Quanto cobrar por este?" }).click();
  await expect(page.getByLabel("Sessões")).toHaveValue("2");
  await expect(page.getByLabel("Horas por sessão")).toHaveValue("1");
});

test("Cada conta só vê e só altera o que é seu", async ({
  page,
  account,
  browser,
}) => {
  const other = new Account();
  const id = await other.createProject("Segredo");

  await page.goto("/");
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
  await expect(button(visitor, "Entrar com Google")).toBeVisible();
  await expect(visitor.getByText("Na sua mesa")).toHaveCount(0);
  await expect(
    button(visitor, "Já tenho projetos: entrar com Google"),
  ).toBeVisible();
  await visitor.goto("/assistente");
  await expect(visitor.getByText("Conecte o seu gatinho")).toBeVisible();
  await visitor.goto("/calculadora");
  await visitor.getByRole("main").getByRole("link", { name: "Crochê" }).click();
  await fillPrice(visitor);
  await expect(button(visitor, "Entrar com Google e guardar")).toBeVisible();
  await expect(visitor.getByText(/cronômetro/)).toHaveCount(0);
  await expect(visitor.getByText("Outra coisa")).toHaveCount(0);
});
