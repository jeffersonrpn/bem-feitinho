import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { from } = vi.hoisted(() => ({ from: vi.fn() }));

vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: () => ({ from }),
}));

import { POST as finish } from "./concluir/route";
import { POST as rename } from "./renomear/route";
import { GET, POST } from "./route";

const id = "0d5f3c52-8a53-4a0e-9a55-1f6f0c3b7a11";

function request(body?: unknown, token = "token-1") {
  return new Request("http://localhost/api/dispositivo/projetos", {
    method: body === undefined ? "GET" : "POST",
    body: body === undefined ? undefined : JSON.stringify(body),
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });
}

type Result = { data?: unknown; error: { code: string } | null };

/** Every step returns the query itself, which resolves to `result`. */
function query(result: Result) {
  const chain: Record<string, unknown> = {
    then: (resolve: (value: Result) => void) => resolve(result),
  };
  for (const step of [
    "select", "eq", "is", "order", "limit", "insert", "update", "maybeSingle",
  ]) {
    chain[step] = vi.fn(() => chain);
  }
  return chain as Record<string, ReturnType<typeof vi.fn>>;
}

function mockDatabase(result: Result, device: unknown = { user_id: "user-1" }) {
  const projects = query(result);
  from.mockImplementation((table: string) =>
    table === "assistant_devices"
      ? query({ data: device, error: null })
      : projects,
  );
  return projects;
}

describe("device projects", () => {
  beforeEach(() => {
    from.mockReset();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each([
    ["GET", () => GET(request(undefined, ""))],
    ["POST", () => POST(request({ id, nome: "x" }, ""))],
    ["concluir", () => finish(request({ id }, ""))],
    ["renomear", () => rename(request({ id, nome: "x" }, ""))],
  ])("%s returns 401 without a token", async (_name, call) => {
    expect((await call()).status).toBe(401);
  });

  it("lists only id, nome, and segundos of crochet projects in progress", async () => {
    const projects = mockDatabase({
      data: [{ id, name: "Crochê da Zoé", total_seconds: 16200, price: 1 }],
      error: null,
    });

    const response = await GET(request());

    expect(await response.text()).toBe(
      `{"projetos":[{"id":"${id}","nome":"Croche da Zoe","segundos":16200}]}`,
    );
    expect(projects.eq).toHaveBeenCalledWith("user_id", "user-1");
    expect(projects.eq).toHaveBeenCalledWith("calculator_id", "crochet");
    expect(projects.is).toHaveBeenCalledWith("finished_at", null);
    expect(projects.limit).toHaveBeenCalledWith(20);
  });

  it.each([
    [201, null],
    [200, { code: "23505" }],
    [500, { code: "08006" }],
  ])("creates a project with %i", async (status, error) => {
    const projects = mockDatabase({ error });

    const response = await POST(request({ id, nome: "Projeto novo 3" }));

    expect(response.status).toBe(status);
    expect(projects.insert).toHaveBeenCalledWith({
      user_id: "user-1",
      id,
      name: "Projeto novo 3",
      calculator_id: "crochet",
    });
    expect(projects.update).not.toHaveBeenCalled();
  });

  it.each([{}, { id }, { id: "x", nome: "a" }, { id, nome: " " }, { id, nome: "a".repeat(31) }])(
    "refuses to create a project from %j",
    async (body) => {
      const projects = mockDatabase({ error: null });

      expect((await POST(request(body))).status).toBe(400);
      expect(projects.insert).not.toHaveBeenCalled();
    },
  );

  it("finishes a project in progress", async () => {
    const projects = mockDatabase({ data: { finished_at: null }, error: null });

    const response = await finish(request({ id }));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ id });
    expect(projects.update).toHaveBeenCalledWith({
      finished_at: expect.any(String),
    });
  });

  it("keeps the date of a project that was already finished", async () => {
    const projects = mockDatabase({
      data: { finished_at: "2026-12-28T00:00:00Z" },
      error: null,
    });

    expect((await finish(request({ id }))).status).toBe(200);
    expect(projects.update).not.toHaveBeenCalled();
  });

  it("returns 404 when the project was deleted on the site", async () => {
    mockDatabase({ data: null, error: null });

    const response = await finish(request({ id }));

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ erro: "projeto_inexistente" });
  });

  it("renames only the project of the owner of the device", async () => {
    const projects = mockDatabase({
      data: { name: "Projeto novo 1" },
      error: null,
    });

    const response = await rename(request({ id, nome: "Manta verde" }));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ id });
    expect(projects.update).toHaveBeenCalledWith({ name: "Manta verde" });
    expect(projects.eq.mock.calls.slice(-2)).toEqual([
      ["user_id", "user-1"],
      ["id", id],
    ]);
  });

  it("keeps the complete name when the device sends the one it shows", async () => {
    const projects = mockDatabase({
      data: { name: "Manta de bebê com franjas" },
      error: null,
    });

    const response = await rename(request({ id, nome: "Manta de bebe com f" }));

    expect(response.status).toBe(200);
    expect(projects.update).not.toHaveBeenCalled();
  });

  it("returns 404 when the renamed project was deleted on the site", async () => {
    mockDatabase({ data: null, error: null });

    const response = await rename(request({ id, nome: "Manta" }));

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ erro: "projeto_inexistente" });
  });

  it.each([{ id }, { id, nome: " " }, { id, nome: "a".repeat(31) }])(
    "refuses to rename a project from %j",
    async (body) => {
      const projects = mockDatabase({ data: { name: "Manta" }, error: null });

      expect((await rename(request(body))).status).toBe(400);
      expect(projects.update).not.toHaveBeenCalled();
    },
  );
});
