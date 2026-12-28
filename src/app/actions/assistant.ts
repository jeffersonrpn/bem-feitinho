"use server";

import { revalidatePath } from "next/cache";

import {
  generatePairingCode,
  hashCredential,
  PAIRING_CODE_TTL_MS,
} from "@/lib/assistant/credentials";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { UNIQUE_VIOLATION } from "@/lib/supabase/errors";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { WorkSession } from "@/domain/calculators/work-time";

const MAX_CODE_ATTEMPTS = 5;

async function requireUser() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Faça login para usar o assistente.");
  }

  return { supabase, user };
}

export async function createPairingCode() {
  const { user } = await requireUser();
  const codes = createSupabaseAdminClient().from("assistant_pairing_codes");

  // Codes are short, so expired ones must not keep their numbers taken.
  await codes.delete().lt("expires_at", new Date().toISOString());

  for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt += 1) {
    const code = generatePairingCode();
    // One row per user: a new code replaces the previous one.
    const { error } = await codes.upsert({
      user_id: user.id,
      code_hash: hashCredential(code),
      expires_at: new Date(Date.now() + PAIRING_CODE_TTL_MS).toISOString(),
    });

    if (!error) {
      return code;
    }

    // Another person may be using the same code right now.
    if (error.code !== UNIQUE_VIOLATION) {
      break;
    }
  }

  throw new Error("Não foi possível gerar o código.");
}

export async function disconnectDevice(deviceId: string) {
  const { supabase, user } = await requireUser();
  const { error } = await supabase
    .from("assistant_devices")
    .delete()
    .eq("id", deviceId)
    .eq("user_id", user.id);

  if (error) {
    throw new Error("Não foi possível desconectar o aparelho.");
  }

  revalidatePath("/assistente");
}

export async function getWorkSessions(): Promise<WorkSession[]> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return [];
  }

  const { data, error } = await supabase
    .from("work_sessions")
    .select("id, seconds, ended_at")
    .order("ended_at", { ascending: false })
    .limit(50);

  if (error) {
    throw new Error("Não foi possível carregar os tempos do assistente.");
  }

  return data.map((row) => ({
    id: row.id,
    seconds: row.seconds,
    endedAt: row.ended_at,
  }));
}

export async function deleteWorkSession(sessionId: string) {
  const { supabase, user } = await requireUser();
  const { error } = await supabase
    .from("work_sessions")
    .delete()
    .eq("id", sessionId)
    .eq("user_id", user.id);

  if (error) {
    throw new Error("Não foi possível remover o tempo.");
  }
}
