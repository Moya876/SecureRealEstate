import Link from "next/link";
import { optionalUser } from "@/lib/session";
import { dashboardFor } from "@/lib/personas";
export async function PageNavigation() {
  const actor = await optionalUser();
  return <nav className="page-navigation" aria-label="Page navigation"><Link href="/">← Home</Link><Link href={actor ? dashboardFor(actor) : "/sign-in"}>Dashboard</Link></nav>;
}
