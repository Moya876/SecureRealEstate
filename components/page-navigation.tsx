import Link from "next/link";
export function PageNavigation() {
  return <nav className="page-navigation" aria-label="Page navigation"><Link href="/">← Home</Link><Link href="/dashboard">Dashboard</Link><Link href="/tenant">My submissions</Link></nav>;
}
