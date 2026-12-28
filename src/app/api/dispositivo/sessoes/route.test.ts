import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { from } = vi.hoisted(() => ({ from: vi.fn() }));

vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: () => ({ from }),
}));

import { hashCredential } from "@/lib/assistant/credentials";

import { POST } from "./route";

const id = "7b0c6c1e-6c55-4a53-9c39-2f3f5d1f8f0e";
const projectId = "0d5f3c52-8a53-4a0e-9a55-1f6f0c3b7a11";

function send(body: unknown, authorization: string | null = "Bearer token-1") {
  return POST(
    new Request("http://localhost/api/dispositivo/sessoes", {
      method: "POST",
      body: JSON.stringify(body),
      headers: authorization ? { authorization } : {},
    }),
  );
}

type Row = Record<string, unknown> | null;

function mockDatabase({
  device = { user_id: "user-1" } as Row,
  insertErrors = [null] as ({ code: string } | null)[],
  part = { project_id: null } as Row,
  project = null as Row,
} = {}) {
  const query = (data: Row) => ({
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({ data, error: null }),
  });
  const devices = query(device);
  const sessions = { ...query(part), insert: vi.fn() };
  for (const error of insertErrors) {
    sessions.insert.mockResolvedValueOnce({ error });
  }
  const projects = query(project);
  const tables: Record<string, unknown> = {
    assistant_devices: devices,
    work_sessions: sessions,
    project_summaries: projects,
  };
  from.mockImplementation((table: string) => tables[table]);
  return { devices, sessions, projects };
}

describe("POST /api/dispositivo/sessoes", () => {
  beforeEach(() => {
    from.mockReset();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns 401 without a token", async () => {
    const response = await send({ id, segundos: 2700 }, null);

    expect(response.status).toBe(401);
    expect(from).not.toHaveBeenCalled();
  });

  it("returns 401 when the device was disconnected", async () => {
    const { sessions } = mockDatabase({ device: null });

    const response = await send({ id, segundos: 2700 });

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ erro: "token_invalido" });
    expect(sessions.insert).not.toHaveBeenCalled();
  });

  it("stores the session for the owner of the device", async () => {
    const { devices, sessions } = mockDatabase();

    const response = await send({ id, segundos: 2700, fim: 1798397297 });

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ id, projeto: null, total: null });
    expect(devices.eq).toHaveBeenCalledWith(
      "token_hash",
      hashCredential("token-1"),
    );
    expect(sessions.insert).toHaveBeenCalledWith({
      user_id: "user-1",
      id,
      seconds: 2700,
      project_id: null,
      ended_at: new Date(1798397297000).toISOString(),
    });
  });

  it("lets the database date a session without an end time", async () => {
    const { sessions } = mockDatabase();

    await send({ id, segundos: 2700 });

    expect(sessions.insert).toHaveBeenCalledWith({
      user_id: "user-1",
      id,
      seconds: 2700,
      project_id: null,
    });
  });

  it("returns 200 when the session was already stored", async () => {
    mockDatabase({ insertErrors: [{ code: "23505" }] });

    expect((await send({ id, segundos: 2700 })).status).toBe(200);
  });

  it("stores the part in its project and returns the official total", async () => {
    const { sessions, projects } = mockDatabase({
      part: { project_id: projectId },
      project: { total_seconds: 18900 },
    });

    const response = await send({ id, segundos: 2700, projeto: projectId });

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({
      id,
      projeto: projectId,
      total: 18900,
    });
    expect(sessions.insert).toHaveBeenCalledWith(
      expect.objectContaining({ project_id: projectId }),
    );
    expect(projects.eq).toHaveBeenCalledWith("user_id", "user-1");
  });

  it("tells where a resent part is now, even if it was moved", async () => {
    mockDatabase({
      insertErrors: [{ code: "23505" }],
      part: { project_id: projectId },
      project: { total_seconds: 60 },
    });

    const response = await send({ id, segundos: 2700 });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ id, projeto: projectId, total: 60 });
  });

  it("keeps the part without a project when the project is gone", async () => {
    const { sessions } = mockDatabase({
      insertErrors: [{ code: "23503" }, null],
    });

    const response = await send({ id, segundos: 2700, projeto: projectId });

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ id, projeto: null, total: null });
    expect(sessions.insert).toHaveBeenLastCalledWith(
      expect.objectContaining({ seconds: 2700, project_id: null }),
    );
  });

  it.each(["", "x", 5, null, {}])(
    "accepts the part when projeto is %j",
    async (projeto) => {
      const { sessions } = mockDatabase();

      expect((await send({ id, segundos: 2700, projeto })).status).toBe(201);
      expect(sessions.insert).toHaveBeenCalledWith(
        expect.objectContaining({ project_id: null }),
      );
    },
  );

  it("returns 500 when the session cannot be stored", async () => {
    mockDatabase({ insertErrors: [{ code: "08006" }] });

    expect((await send({ id, segundos: 2700 })).status).toBe(500);
  });

  it.each([
    {},
    { id: "x", segundos: 60 },
    { id, segundos: 0 },
    { id, segundos: 1.5 },
    { id, segundos: 86401 },
    { id, segundos: "60" },
  ])("returns 400 for %j", async (body) => {
    const { sessions } = mockDatabase();

    expect((await send(body)).status).toBe(400);
    expect(sessions.insert).not.toHaveBeenCalled();
  });
});
