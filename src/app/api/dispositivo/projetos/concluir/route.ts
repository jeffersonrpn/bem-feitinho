import {
  deviceError,
  finishProjectRequestSchema,
} from "@/lib/assistant/contract";
import { handleDevicePost } from "@/lib/assistant/device-request";

export const runtime = "nodejs";

export function POST(request: Request) {
  return handleDevicePost(
    request,
    finishProjectRequestSchema,
    async ({ supabase, userId, body: { id } }) => {
      const { data: project, error } = await supabase
        .from("projects")
        .select("finished_at")
        .eq("user_id", userId)
        .eq("id", id)
        .maybeSingle();

      if (error) {
        throw error;
      }

      if (!project) {
        return deviceError("projeto_inexistente", 404);
      }

      if (!project.finished_at) {
        const { error: updateError } = await supabase
          .from("projects")
          .update({ finished_at: new Date().toISOString() })
          .eq("user_id", userId)
          .eq("id", id);

        if (updateError) {
          throw updateError;
        }
      }

      return Response.json({ id });
    },
  );
}
