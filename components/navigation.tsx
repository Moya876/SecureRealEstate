"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
export function Navigation({ admin = false, unreadCount = 0 }: { admin?: boolean; unreadCount?: number }) {
  const path = usePathname();
  const links = [["Overview", "/dashboard"], ["Properties", "/dashboard/properties"], ["Requests", "/dashboard/requests"], ["My submissions", "/tenant"], ["Shared results", "/tenant/shared"], ...(admin ? [["Review queue", "/dashboard/admin"]] : []), ["Notifications", "/notifications"], ["Account", "/account"], ["Help", "/help"]];
  const activeHref = links.map(([, href]) => href).filter((href) => path === href || path.startsWith(`${href}/`)).sort((a, b) => b.length - a.length)[0];
  return <nav aria-label="Workspace navigation">{links.map(([label, href]) => <Link href={href} key={href} className={href === activeHref ? "nav-active" : ""} aria-current={href === activeHref ? "page" : undefined} aria-label={href === "/notifications" && unreadCount > 0 ? `Notifications, ${unreadCount} unread` : undefined}>{label}{href === "/notifications" && unreadCount > 0 && <span className="notification-badge" aria-hidden="true">{unreadCount > 99 ? "99+" : unreadCount}</span>}</Link>)}</nav>;
}
export function SignOut() { const router = useRouter(); return <button className="header-signout" type="button" onClick={async () => { await authClient.signOut(); router.replace("/sign-in"); router.refresh(); }}>Sign out</button>; }

export function WorkspaceBreadcrumbs() {
  const path = usePathname();
  const parent = path.startsWith("/dashboard/admin/") ? ["Review queue", "/dashboard/admin"]
    : path.startsWith("/dashboard/properties/") ? ["Properties", "/dashboard/properties"]
    : path.startsWith("/dashboard/requests/") ? ["Requests", "/dashboard/requests"]
    : path.startsWith("/tenant/") ? ["My submissions", "/tenant"] : undefined;
  return <nav className="page-navigation" aria-label="Page navigation"><Link href="/">Home</Link><Link href="/dashboard">Dashboard</Link>{parent && <Link href={parent[1]}>← {parent[0]}</Link>}</nav>;
}
