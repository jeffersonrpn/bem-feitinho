import type { z } from "zod";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";

import { deviceError } from "./contract";
import { hashCredential } from "./credentials";

type DeviceContext = {
  supabase: ReturnType<typeof createSupabaseAdminClient>;
  userId: string;
};

/**
 * Runs a request of a paired device. The service role skips Row Level
 * Security, so every query in the handler must filter by `userId`.
 */
export async function handleDeviceRequest(
  request: Request,
  handler: (context: DeviceContext) => Promise<Response>,
) {
  const token = request.headers
    .get("authorization")
    ?.match(/^Bearer (\S+)$/)?.[1];

  if (!token) {
    return deviceError("token_invalido", 401);
  }

  try {
    const supabase = createSupabaseAdminClient();
    const { data: device, error } = await supabase
      .from("assistant_devices")
      .select("user_id")
      .eq("token_hash", hashCredential(token))
      .maybeSingle();

    if (error) {
      throw error;
    }

    if (!device) {
      return deviceError("token_invalido", 401);
    }

    return await handler({ supabase, userId: device.user_id });
  } catch (error) {
    console.error("Failed to answer assistant device.", error);
    return deviceError("erro_interno", 500);
  }
}

/** Same as above, for requests with a JSON body. */
export function handleDevicePost<Schema extends z.ZodType>(
  request: Request,
  schema: Schema,
  handler: (
    context: DeviceContext & { body: z.output<Schema> },
  ) => Promise<Response>,
) {
  return handleDeviceRequest(request, async (context) => {
    const parsed = schema.safeParse(
      await request.json().catch(() => undefined),
    );

    return parsed.success
      ? handler({ ...context, body: parsed.data })
      : deviceError("requisicao_invalida", 400);
  });
}
