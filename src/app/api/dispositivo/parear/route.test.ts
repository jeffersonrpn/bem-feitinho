import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { from } = vi.hoisted(() => ({ from: vi.fn() }));

vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: () => ({ from }),
}));

import { hashCredential } from "@/lib/assistant/credentials";

import { POST } from "./route";

function pair(body: string) {
  return POST(
    new Request("http://localhost/api/dispositivo/parear", {
      method: "POST",
      body,
    }),
  );
}

function mockDatabase(pairing: { data: unknown; error: unknown }) {
  const codes = {
    delete: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    gt: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue(pairing),
  };
  const devices = { insert: vi.fn().mockResolvedValue({ error: null }) };
  from.mockImplementation((table: string) =>
    table === "assistant_devices" ? devices : codes,
  );
  return { codes, devices };
}

describe("POST /api/dispositivo/parear", () => {
  beforeEach(() => {
    from.mockReset();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each(["", "{}", '{"codigo":"123"}', '{"codigo":12345678}'])(
    "returns 400 for the body %j",
    async (body) => {
      const response = await pair(body);

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ erro: "requisicao_invalida" });
      expect(from).not.toHaveBeenCalled();
    },
  );

  it("exchanges a code for a token and stores only its hash", async () => {
    const { codes, devices } = mockDatabase({
      data: { user_id: "user-1" },
      error: null,
    });

    const response = await pair('{"codigo":"01234567"}');
    const { token } = await response.json();

    expect(response.status).toBe(201);
    expect(token).toMatch(/^[\w-]{43}$/);
    expect(codes.eq).toHaveBeenCalledWith(
      "code_hash",
      hashCredential("01234567"),
    );
    expect(devices.insert).toHaveBeenCalledWith({
      user_id: "user-1",
      token_hash: hashCredential(token),
    });
  });

  it("returns 404 for a wrong, expired, or used code", async () => {
    const { devices } = mockDatabase({ data: null, error: null });

    const response = await pair('{"codigo":"01234567"}');

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ erro: "codigo_invalido" });
    expect(devices.insert).not.toHaveBeenCalled();
  });

  it("returns 500 when the database fails", async () => {
    mockDatabase({ data: null, error: new Error("offline") });

    expect((await pair('{"codigo":"01234567"}')).status).toBe(500);
  });
});
