import { redirect } from "next/navigation";

/** The projects moved to the home page. Old links still work. */
export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { situacao } = await searchParams;
  redirect(situacao === "concluidos" ? "/?ver=prontos" : "/");
}
