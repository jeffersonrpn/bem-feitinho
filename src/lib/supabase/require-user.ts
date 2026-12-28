import { createSupabaseServerClient } from "./server";

/** Server actions are public endpoints, so each one checks the login. */
export async function requireUser() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Entre na sua conta para continuar.");
  }

  return { supabase, user };
}
