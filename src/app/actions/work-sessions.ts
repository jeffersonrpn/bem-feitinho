"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import {
  MAX_PART_SECONDS,
  type WorkSession,
} from "@/domain/calculators/work-time";
import { requireUser } from "@/lib/supabase/require-user";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const idSchema = z.guid();
const projectIdSchema = z.guid().nullable();
const secondsSchema = z.number().int().min(1).max(MAX_PART_SECONDS);

/** Parts without a project, for picking them one by one in the calculator. */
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
    .is("project_id", null)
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

export async function addWorkSession(part: {
  seconds: number;
  endedAt: string;
  projectId: string | null;
}) {
  const { supabase, user } = await requireUser();
  const { error } = await supabase.from("work_sessions").insert({
    user_id: user.id,
    id: randomUUID(),
    seconds: secondsSchema.parse(part.seconds),
    ended_at: z.iso.datetime().parse(part.endedAt),
    project_id: projectIdSchema.parse(part.projectId),
  });

  if (error) {
    throw new Error("Não foi possível adicionar a parte.");
  }

  revalidatePath("/projetos", "layout");
}

async function updateWorkSession(
  sessionId: string,
  changes: { seconds: number } | { project_id: string | null },
) {
  const { supabase, user } = await requireUser();
  const { data, error } = await supabase
    .from("work_sessions")
    .update(changes)
    .eq("id", idSchema.parse(sessionId))
    .eq("user_id", user.id)
    .select("id")
    .maybeSingle();

  if (error || !data) {
    throw new Error("Não foi possível alterar a parte.");
  }

  revalidatePath("/projetos", "layout");
}

export async function changeWorkSessionDuration(
  sessionId: string,
  seconds: number,
) {
  await updateWorkSession(sessionId, { seconds: secondsSchema.parse(seconds) });
}

export async function moveWorkSession(
  sessionId: string,
  projectId: string | null,
) {
  await updateWorkSession(sessionId, {
    project_id: projectIdSchema.parse(projectId),
  });
}

export async function deleteWorkSession(sessionId: string) {
  const { supabase, user } = await requireUser();
  const { error } = await supabase
    .from("work_sessions")
    .delete()
    .eq("id", idSchema.parse(sessionId))
    .eq("user_id", user.id);

  if (error) {
    throw new Error("Não foi possível remover a parte.");
  }

  revalidatePath("/projetos", "layout");
}
