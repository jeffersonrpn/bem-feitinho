"use server";

import { revalidatePath } from "next/cache";

import {
  generatePairingCode,
  hashCredential,
  PAIRING_CODE_TTL_MS,
} from "@/lib/assistant/credentials";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { WorkSession } from "@/domain/calculators/work-time";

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
  const code = generatePairingCode();
  // One row per user: a new code replaces the previous one.
  const { error } = await createSupabaseAdminClient()
    .from("assistant_pairing_codes")
    .upsert({
      user_id: user.id,
      code_hash: hashCredential(code),
      expires_at: new Date(Date.now() + PAIRING_CODE_TTL_MS).toISOString(),
    });

  if (error) {
    throw new Error("Não foi possível gerar o código.");
  }

  return code;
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
