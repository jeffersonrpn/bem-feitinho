import { beforeEach, describe, expect, it, vi } from "vitest";

const { codes } = vi.hoisted(() => ({
  codes: { delete: vi.fn(), lt: vi.fn(), upsert: vi.fn() },
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: () => ({ from: () => codes }),
}));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: "user-1" } } }) },
  }),
}));

import { hashCredential } from "@/lib/assistant/credentials";

import { createPairingCode } from "./assistant";

describe("createPairingCode", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    codes.delete.mockReturnThis();
    codes.lt.mockResolvedValue({ error: null });
  });

  it("returns a 4-digit code and stores its hash", async () => {
    codes.upsert.mockResolvedValue({ error: null });

    const code = await createPairingCode();

    expect(code).toMatch(/^\d{4}$/);
    expect(codes.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: "user-1",
        code_hash: hashCredential(code),
      }),
    );
  });

  it("tries another code when the number is taken", async () => {
    codes.upsert
      .mockResolvedValueOnce({ error: { code: "23505" } })
      .mockResolvedValueOnce({ error: null });

    await expect(createPairingCode()).resolves.toMatch(/^\d{4}$/);
    expect(codes.upsert).toHaveBeenCalledTimes(2);
  });

  it("does not retry other failures", async () => {
    codes.upsert.mockResolvedValue({ error: { code: "08006" } });

    await expect(createPairingCode()).rejects.toThrow();
    expect(codes.upsert).toHaveBeenCalledTimes(1);
  });
});
