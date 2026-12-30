import { WorkTable } from "@/components/Home/WorkTable";
import { Welcome } from "@/components/Welcome/Welcome";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { ver } = await searchParams;
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return user ? (
    <WorkTable supabase={supabase} open={ver} />
  ) : (
    <Welcome isAuthenticated={false} />
  );
}
