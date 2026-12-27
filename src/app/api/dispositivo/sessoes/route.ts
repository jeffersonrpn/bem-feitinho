import { deviceError, workSessionRequestSchema } from "@/lib/assistant/contract";
import { hashCredential } from "@/lib/assistant/credentials";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const UNIQUE_VIOLATION = "23505";

export async function POST(request: Request) {
  const token = request.headers
    .get("authorization")
    ?.match(/^Bearer (\S+)$/)?.[1];

  if (!token) {
    return deviceError("token_invalido", 401);
  }

  try {
    const supabase = createSupabaseAdminClient();
    const { data: device, error: deviceLookupError } = await supabase
      .from("assistant_devices")
      .select("user_id")
      .eq("token_hash", hashCredential(token))
      .maybeSingle();

    if (deviceLookupError) {
      throw deviceLookupError;
    }

    if (!device) {
      return deviceError("token_invalido", 401);
    }

    const parsed = workSessionRequestSchema.safeParse(
      await request.json().catch(() => undefined),
    );

    if (!parsed.success) {
      return deviceError("requisicao_invalida", 400);
    }

    const { id, segundos, fim } = parsed.data;
    const { error } = await supabase.from("work_sessions").insert({
      user_id: device.user_id,
      id,
      seconds: segundos,
      ...(fim === undefined
        ? {}
        : { ended_at: new Date(fim * 1000).toISOString() }),
    });

    if (error && error.code !== UNIQUE_VIOLATION) {
      throw error;
    }

    return Response.json({ id }, { status: error ? 200 : 201 });
  } catch (error) {
    console.error("Failed to store work session.", error);
    return deviceError("erro_interno", 500);
  }
}
