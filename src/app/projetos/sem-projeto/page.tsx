import { notFound } from "next/navigation";

import { LooseParts } from "@/components/Projects/LooseParts";
import { loadParts, loadProjectNames } from "@/lib/projects";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function LoosePartsPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    notFound();
  }

  const [parts, projects] = await Promise.all([
    loadParts(supabase, null),
    loadProjectNames(supabase),
  ]);

  return <LooseParts parts={parts} projects={projects} />;
}
