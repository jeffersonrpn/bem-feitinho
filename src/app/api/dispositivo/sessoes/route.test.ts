import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { from } = vi.hoisted(() => ({ from: vi.fn() }));

vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: () => ({ from }),
}));

import { hashCredential } from "@/lib/assistant/credentials";

import { POST } from "./route";

const id = "7b0c6c1e-6c55-4a53-9c39-2f3f5d1f8f0e";

function send(body: unknown, authorization: string | null = "Bearer token-1") {
  return POST(
    new Request("http://localhost/api/dispositivo/sessoes", {
      method: "POST",
      body: JSON.stringify(body),
      headers: authorization ? { authorization } : {},
    }),
  );
}

function mockDatabase(
  device: { user_id: string } | null = { user_id: "user-1" },
  insertError: { code: string } | null = null,
) {
  const devices = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({ data: device, error: null }),
  };
  const sessions = { insert: vi.fn().mockResolvedValue({ error: insertError }) };
  from.mockImplementation((table: string) =>
    table === "work_sessions" ? sessions : devices,
  );
  return { devices, sessions };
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
    const { sessions } = mockDatabase(null);

    const response = await send({ id, segundos: 2700 });

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ erro: "token_invalido" });
    expect(sessions.insert).not.toHaveBeenCalled();
  });

  it("stores the session for the owner of the device", async () => {
    const { devices, sessions } = mockDatabase();

    const response = await send({ id, segundos: 2700, fim: 1798397297 });

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ id });
    expect(devices.eq).toHaveBeenCalledWith(
      "token_hash",
      hashCredential("token-1"),
    );
    expect(sessions.insert).toHaveBeenCalledWith({
      user_id: "user-1",
      id,
      seconds: 2700,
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
    });
  });

  it("returns 200 when the session was already stored", async () => {
    mockDatabase(undefined, { code: "23505" });

    expect((await send({ id, segundos: 2700 })).status).toBe(200);
  });

  it("returns 500 when the session cannot be stored", async () => {
    mockDatabase(undefined, { code: "08006" });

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
