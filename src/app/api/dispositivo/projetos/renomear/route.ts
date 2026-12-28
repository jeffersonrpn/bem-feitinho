import {
  deviceError,
  renameProjectRequestSchema,
} from "@/lib/assistant/contract";
import { isShownAs } from "@/lib/assistant/device-name";
import { handleDevicePost } from "@/lib/assistant/device-request";

export const runtime = "nodejs";

export function POST(request: Request) {
  return handleDevicePost(
    request,
    renameProjectRequestSchema,
    async ({ supabase, userId, body: { id, nome } }) => {
      const { data: project, error } = await supabase
        .from("projects")
        .select("name")
        .eq("user_id", userId)
        .eq("id", id)
        .maybeSingle();

      if (error) {
        throw error;
      }

      if (!project) {
        return deviceError("projeto_inexistente", 404);
      }

      // The device has no accents and cuts long names. When the name is the one
      // it already shows, the complete name of the site stays.
      if (!isShownAs(project.name, nome)) {
        const { error: updateError } = await supabase
          .from("projects")
          .update({ name: nome })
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
