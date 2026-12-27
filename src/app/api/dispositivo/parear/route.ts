import { deviceError, pairingRequestSchema } from "@/lib/assistant/contract";
import { generateDeviceToken, hashCredential } from "@/lib/assistant/credentials";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const parsed = pairingRequestSchema.safeParse(
    await request.json().catch(() => undefined),
  );

  if (!parsed.success) {
    return deviceError("requisicao_invalida", 400);
  }

  try {
    const supabase = createSupabaseAdminClient();
    // Deleting and reading in one statement makes the code single-use.
    const { data: pairing, error: pairingError } = await supabase
      .from("assistant_pairing_codes")
      .delete()
      .eq("code_hash", hashCredential(parsed.data.codigo))
      .gt("expires_at", new Date().toISOString())
      .select("user_id")
      .maybeSingle();

    if (pairingError) {
      throw pairingError;
    }

    if (!pairing) {
      return deviceError("codigo_invalido", 404);
    }

    const token = generateDeviceToken();
    const { error: deviceInsertError } = await supabase
      .from("assistant_devices")
      .insert({ user_id: pairing.user_id, token_hash: hashCredential(token) });

    if (deviceInsertError) {
      throw deviceInsertError;
    }

    return Response.json({ token }, { status: 201 });
  } catch (error) {
    console.error("Failed to pair assistant device.", error);
    return deviceError("erro_interno", 500);
  }
}
