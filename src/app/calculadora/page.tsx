import { Welcome } from "@/components/Welcome/Welcome";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function CalculatorSelectionPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return <Welcome isAuthenticated={Boolean(user)} />;
}
