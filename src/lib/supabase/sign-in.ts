import { createSupabaseBrowserClient } from "./client";

/** Leaves the page for the Google login, which comes back to the home page. */
export async function signInWithGoogle() {
  const callbackUrl = new URL("/auth/callback", window.location.origin);
  const { error } = await createSupabaseBrowserClient().auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: callbackUrl.toString() },
  });

  if (error) {
    throw error;
  }
}
