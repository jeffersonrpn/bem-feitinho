import { redirect } from "next/navigation";

/** The saved prices moved to the home page. Old links still work. */
export default function HistoryPage() {
  redirect("/?ver=precos");
}
