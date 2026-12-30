import type { Page } from "@playwright/test";

import {
  type Assistant,
  button,
  closeNotice,
  expect,
  openPart,
  rename,
  test,
} from "./support";

// Both sides of the contract: the assistant's real logic and the real site.

async function pair(page: Page, assistant: Assistant) {
  await page.goto("/assistente");
  await button(page, "Conectar outro aparelho").click();
  const code = await page.getByText(/^\d{4}$/).textContent();
  const state = await assistant.run(`pair ${code}`);
  expect(state.paired).toBe(true);
  // The page notices the new device on its own.
  await expect(page.getByText("2 aparelhos conectados")).toBeVisible();
  return state;
}

async function renameProject(page: Page, id: string, name: string) {
  await page.goto(`/projetos/${id}`);
  await rename(page, name);
}

async function remove(page: Page, id: string) {
  await page.goto(`/projetos/${id}`);
  await button(page, "Excluir projeto").click();
  await page.waitForURL("/");
  await closeNotice(page);
}

test("UC-12: o que foi feito antes de conectar chega ao site", async ({
  page,
  assistant,
}) => {
  expect((await assistant.run("pair 0000")).paired).toBe(false);
  await assistant.timePart(600);
  await assistant.run("create");
  expect(await assistant.timePart(1200)).toMatchObject({
    queued: 1800,
    requests: [],
  });

  const state = await pair(page, assistant);
  expect(state).toMatchObject({
    pending: false,
    current: "Projeto novo 1",
    total: 1200,
  });
  expect(state.requests).toEqual([
    "POST /api/dispositivo/parear 201",
    "POST /api/dispositivo/projetos 201",
    "POST /api/dispositivo/sessoes 201",
    "POST /api/dispositivo/sessoes 201",
    "GET /api/dispositivo/projetos 200",
  ]);
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Projeto novo 1" }),
  ).toBeVisible();
  await expect(page.getByText("20 min de trabalho")).toBeVisible();
  await expect(page.getByText("10 min sem projeto. De qual é?")).toBeVisible();
});

test("UC-14 UC-24: cria e cronometra sem internet, desliga e envia depois", async ({
  page,
  assistant,
}) => {
  await pair(page, assistant);
  await assistant.run("wifi off");
  await assistant.run("create");
  await assistant.timePart(60);
  await assistant.timePart(120);
  expect(await assistant.run("restart")).toMatchObject({
    total: 180,
    queued: 180,
    requests: [],
  });

  const state = await assistant.run("wifi on");
  expect(state).toMatchObject({
    pending: false,
    total: 180,
    projects: [{ name: "Projeto novo 1", seconds: 180 }],
  });
  await page.goto(`/projetos/${state.projects[0].id}`);
  await expect(page.getByText(/^2 partes,/)).toBeVisible();
});

test("UC-04: o nome dado no site chega ao aparelho sem acento e cortado", async ({
  page,
  assistant,
}) => {
  await pair(page, assistant);
  await assistant.run("create");
  const [{ id }] = (await assistant.timePart(300)).projects;
  await renameProject(page, id, 'Manta "São João" com franjas 🧶');
  expect(await assistant.run("open")).toMatchObject({
    current: "Manta Sao Joao com ",
    projects: [{ id, seconds: 300 }],
  });
});

test("UC-25: o nome dado no aparelho chega ao site, mesmo sem internet", async ({
  page,
  assistant,
}) => {
  await pair(page, assistant);
  await assistant.run("wifi off");
  const [{ id }] = (await assistant.run("create")).projects;
  await assistant.run("rename Cachecol");
  expect(await assistant.run("wifi on")).toMatchObject({
    pending: false,
    current: "Cachecol",
  });

  const state = await assistant.run("rename Gorro, o 2");
  expect(state).toMatchObject({ pending: false, current: "Gorro, o 2" });
  expect(state.requests).toEqual([
    "POST /api/dispositivo/projetos/renomear 200",
    "GET /api/dispositivo/projetos 200",
  ]);
  await page.goto(`/projetos/${id}`);
  await expect(page.getByRole("heading", { name: "Gorro, o 2" })).toBeVisible();
});

test("UC-25: voltar ao nome que o aparelho mostra mantém o nome completo", async ({
  page,
  assistant,
}) => {
  await pair(page, assistant);
  const [{ id }] = (await assistant.run("create")).projects;
  await renameProject(page, id, "Manta de bebê com franjas");
  await assistant.run("open");
  await assistant.run("wifi off");
  await assistant.run("rename Outro nome");
  await assistant.run("rename Manta de bebe com f");
  expect((await assistant.run("wifi on")).requests).toContain(
    "POST /api/dispositivo/projetos/renomear 200",
  );
  await page.goto(`/projetos/${id}`);
  await expect(
    page.getByRole("heading", { name: "Manta de bebê com franjas" }),
  ).toBeVisible();
});

test("UC-18 UC-19: mudanças nas partes feitas no site mudam o total no aparelho", async ({
  page,
  assistant,
}) => {
  await pair(page, assistant);
  await assistant.timePart(600);
  await assistant.run("create");
  const [{ id }] = (await assistant.timePart(1200)).projects;

  await page.goto("/projetos/sem-projeto");
  await openPart(page, "10 min");
  await button(page, "Projeto novo 1").click();
  await expect(page.getByText("Foi para Projeto novo 1")).toBeVisible();
  expect((await assistant.run("open")).total).toBe(1800);

  await page.goto(`/projetos/${id}`);
  await openPart(page, "20 min");
  await button(page, "Apagar esta parte").click();
  await expect(page.getByText("Parte apagada")).toBeVisible();
  // The assistant only knows about it when there is nothing more to undo.
  expect((await assistant.run("open")).total).toBe(1800);
  await closeNotice(page);
  expect((await assistant.run("open")).total).toBe(600);
});

test("UC-10: a resposta de cada parte já traz o total do projeto", async ({
  page,
  assistant,
}) => {
  await pair(page, assistant);
  await assistant.run("create");
  await assistant.timePart(60);
  // Without the list, the total can only come from the reply to the part.
  await assistant.run("lose GET");
  expect(await assistant.timePart(120)).toMatchObject({
    pending: false,
    total: 180,
  });
});

test("UC-05 UC-23: concluir em um lado vale no outro", async ({
  page,
  assistant,
}) => {
  await pair(page, assistant);
  await assistant.run("create");
  const [{ id }] = (await assistant.run("work 60")).projects;
  const finished = await assistant.run("finish");
  expect(finished).toMatchObject({ pending: false, projects: [] });
  expect(finished.requests).toEqual([
    "POST /api/dispositivo/sessoes 201",
    "POST /api/dispositivo/projetos/concluir 200",
    "GET /api/dispositivo/projetos 200",
  ]);

  await page.goto(`/projetos/${id}`);
  await expect(page.getByText(/^1 parte,/)).toBeVisible();
  await button(page, "Voltar para a mesa").click();
  await expect(button(page, "Terminei!")).toBeVisible();
  expect((await assistant.run("open")).projects).toEqual([
    { id, name: "Projeto novo 1", seconds: 60 },
  ]);

  // RN-04: finished on the site while a part is open on the device.
  await assistant.run("select Projeto novo 1");
  await assistant.run("work 30");
  await button(page, "Terminei!").click();
  await page.waitForURL("/");
  expect((await assistant.run("open")).projects).toEqual([]);
  expect(await assistant.run("store")).toMatchObject({
    pending: false,
    current: "Sem projeto",
  });
  await page.goto(`/projetos/${id}`);
  await expect(page.getByText(/^2 partes,/)).toBeVisible();
});

test("UC-06: projeto excluído no site com parte e conclusão na fila", async ({
  page,
  assistant,
}) => {
  await pair(page, assistant);
  const [{ id }] = (await assistant.run("create")).projects;
  await assistant.run("wifi off");
  await assistant.timePart(900);
  await assistant.run("finish");
  await remove(page, id);

  const state = await assistant.run("wifi on");
  expect(state).toMatchObject({ pending: false, queued: 0, projects: [] });
  expect(state.requests).toEqual([
    "POST /api/dispositivo/sessoes 201",
    "POST /api/dispositivo/projetos/concluir 404",
    "GET /api/dispositivo/projetos 200",
  ]);
  await page.goto("/projetos/sem-projeto");
  await expect(page.getByRole("heading", { name: "15 min" })).toBeVisible();
});

test("RN-03 RN-04: respostas perdidas não repetem projeto nem tempo", async ({
  page,
  assistant,
}) => {
  await pair(page, assistant);
  await assistant.run("lose all");
  const created = await assistant.run("create");
  expect(created.requests).toEqual(["POST /api/dispositivo/projetos 201"]);
  const [{ id }] = created.projects;
  await renameProject(page, id, "Cachecol");
  await assistant.timePart(60);

  await assistant.run("lose nothing");
  let state = await assistant.run("retry");
  expect(state.requests[0]).toBe("POST /api/dispositivo/projetos 200");
  expect(state).toMatchObject({ current: "Cachecol", total: 60 });

  await assistant.run("lose all");
  state = await assistant.timePart(120);
  expect(state).toMatchObject({ queued: 120, total: 180 });
  expect(state.requests).toEqual(["POST /api/dispositivo/sessoes 201"]);
  await assistant.timePart(240);
  await assistant.run("lose nothing");
  state = await assistant.run("retry");
  expect(state).toMatchObject({ pending: false, total: 420 });
  expect(state.requests.slice(0, 2)).toEqual([
    "POST /api/dispositivo/sessoes 200",
    "POST /api/dispositivo/sessoes 201",
  ]);

  await assistant.run("lose all");
  await assistant.run("finish");
  await assistant.run("lose nothing");
  state = await assistant.run("retry");
  expect(state).toMatchObject({ pending: false, projects: [] });

  await page.goto("/projetos?situacao=concluidos");
  await expect(page.getByRole("heading", { name: "Cachecol" })).toHaveCount(1);
  await expect(page.getByText("7 min", { exact: true })).toBeVisible();
});

test("Conectar: o código que venceu sai da tela, e dá para pedir outro", async ({
  page,
}) => {
  const code = page.getByText(/^\d{4}$/);
  await page.clock.install();
  await page.goto("/assistente");
  await button(page, "Conectar outro aparelho").click();
  await expect(code).toBeVisible();
  await page.clock.fastForward("05:01");
  await expect(page.getByText("O código venceu")).toBeVisible();
  await expect(code).toHaveCount(0);
  await button(page, "Gerar outro código").click();
  await expect(code).toBeVisible();
});

test("Desconectar no site mantém a fila, e conectar de novo envia tudo", async ({
  page,
  assistant,
}) => {
  await pair(page, assistant);
  await assistant.run("create");
  await page.goto("/assistente");
  // The account also has the device of the fixture. The newest comes first.
  const devices = page.getByRole("button", { name: /^Desconectar o aparelho/ });
  await devices.first().click();
  await expect(devices).toHaveCount(1);
  await button(page, "Desfazer").click();
  await expect(devices).toHaveCount(2);
  await devices.first().click();
  await closeNotice(page);
  expect(await assistant.timePart(60)).toMatchObject({
    paired: false,
    queued: 60,
    projects: [{ name: "Projeto novo 1" }],
  });
  expect(await pair(page, assistant)).toMatchObject({
    pending: false,
    total: 60,
  });
});
