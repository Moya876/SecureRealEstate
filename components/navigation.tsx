"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { navigationFor, type Persona } from "@/lib/personas";
import { authClient } from "@/lib/auth-client";
export function Navigation({ persona, unreadCount = 0 }: { persona: Persona; unreadCount?: number }) {
  const path = usePathname();
  const links = navigationFor(persona);
  const activeHref = links.map(([, href]) => href).filter((href) => path === href || path.startsWith(`${href}/`)).sort((a, b) => b.length - a.length)[0];
  return <nav aria-label="Workspace navigation">{links.map(([label, href]) => <Link href={href} key={href} className={href === activeHref ? "nav-active" : ""} aria-current={href === activeHref ? "page" : undefined} aria-label={href === "/notifications" && unreadCount > 0 ? `Notifications, ${unreadCount} unread` : undefined}>{label}{href === "/notifications" && unreadCount > 0 && <span className="notification-badge" aria-hidden="true">{unreadCount > 99 ? "99+" : unreadCount}</span>}</Link>)}</nav>;
}
export function SignOut() { const router = useRouter(); return <button className="header-signout" type="button" onClick={async () => { await authClient.signOut(); router.replace("/sign-in"); router.refresh(); }}>Sign out</button>; }

export function WorkspaceBreadcrumbs({ dashboardHref, persona }: { dashboardHref: string; persona: Persona }) {
  const path = usePathname();
  const parent = persona === "admin" && path.startsWith("/dashboard/admin/") ? ["Review queue", "/dashboard/admin"]
    : persona === "landlord" && path.startsWith("/dashboard/properties/") ? ["Properties", "/dashboard/properties"]
    : persona === "landlord" && path.startsWith("/dashboard/requests/") ? ["Requests", "/dashboard/requests"]
    : persona === "tenant" && path.startsWith("/tenant/") ? ["My submissions", "/tenant"] : undefined;
  return <nav className="page-navigation" aria-label="Page navigation"><Link href="/">Home</Link><Link href={dashboardHref}>Dashboard</Link>{parent && <Link href={parent[1]}>← {parent[0]}</Link>}</nav>;
}
