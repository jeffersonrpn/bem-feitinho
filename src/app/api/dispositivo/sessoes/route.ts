import { workSessionRequestSchema } from "@/lib/assistant/contract";
import { handleDevicePost } from "@/lib/assistant/device-request";
import {
  FOREIGN_KEY_VIOLATION,
  UNIQUE_VIOLATION,
} from "@/lib/supabase/errors";

export const runtime = "nodejs";

export function POST(request: Request) {
  return handleDevicePost(
    request,
    workSessionRequestSchema,
    async ({ supabase, userId, body: { id, segundos, fim, projeto } }) => {
      const insertPart = (projectId: string | null) =>
        supabase.from("work_sessions").insert({
          user_id: userId,
          id,
          seconds: segundos,
          project_id: projectId,
          ...(fim === undefined
            ? {}
            : { ended_at: new Date(fim * 1000).toISOString() }),
        });

      let { error } = await insertPart(projeto ?? null);

      // The project was deleted or never existed: no time is lost (RN-04).
      if (error?.code === FOREIGN_KEY_VIOLATION) {
        ({ error } = await insertPart(null));
      }

      if (error && error.code !== UNIQUE_VIOLATION) {
        throw error;
      }

      const status = error ? 200 : 201;

      // The part may have been moved on the site since it was first sent.
      const { data: part, error: partError } = await supabase
        .from("work_sessions")
        .select("project_id")
        .eq("user_id", userId)
        .eq("id", id)
        .maybeSingle();

      if (partError) {
        throw partError;
      }

      if (!part?.project_id) {
        return Response.json({ id, projeto: null, total: null }, { status });
      }

      const { data: project, error: projectError } = await supabase
        .from("project_summaries")
        .select("total_seconds")
        .eq("user_id", userId)
        .eq("id", part.project_id)
        .maybeSingle();

      if (projectError) {
        throw projectError;
      }

      return Response.json(
        {
          id,
          projeto: project ? part.project_id : null,
          total: project?.total_seconds ?? null,
        },
        { status },
      );
    },
  );
}
