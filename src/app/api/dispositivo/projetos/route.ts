import { projectRequestSchema } from "@/lib/assistant/contract";
import { toDeviceName } from "@/lib/assistant/device-name";
import {
  handleDevicePost,
  handleDeviceRequest,
} from "@/lib/assistant/device-request";
import { UNIQUE_VIOLATION } from "@/lib/supabase/errors";

export const runtime = "nodejs";

/** The timer app of the device is only about crochet. */
const DEVICE_CALCULATOR_ID = "crochet";
const MAX_PROJECTS = 20;

export function GET(request: Request) {
  return handleDeviceRequest(request, async ({ supabase, userId }) => {
    const { data, error } = await supabase
      .from("project_summaries")
      .select("id, name, total_seconds")
      .eq("user_id", userId)
      .eq("calculator_id", DEVICE_CALCULATOR_ID)
      .is("finished_at", null)
      .order("last_used_at", { ascending: false })
      .limit(MAX_PROJECTS);

    if (error) {
      throw error;
    }

    // Prices and customer data never go to the device (RN-07).
    return Response.json({
      projetos: data.map((project) => ({
        id: project.id,
        nome: toDeviceName(project.name),
        segundos: project.total_seconds,
      })),
    });
  });
}

export function POST(request: Request) {
  return handleDevicePost(
    request,
    projectRequestSchema,
    async ({ supabase, userId, body: { id, nome } }) => {
      const { error } = await supabase.from("projects").insert({
        user_id: userId,
        id,
        name: nome,
        calculator_id: DEVICE_CALCULATOR_ID,
      });

      if (error && error.code !== UNIQUE_VIOLATION) {
        throw error;
      }

      return Response.json({ id }, { status: error ? 200 : 201 });
    },
  );
}
