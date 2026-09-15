"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
export function Navigation({ admin = false }: { admin?: boolean }) {
  const path = usePathname();
  const links = [["Overview", "/dashboard"], ["Properties", "/dashboard/properties"], ["Requests", "/dashboard/requests"], ["My submissions", "/tenant"], ...(admin ? [["Review queue", "/dashboard/admin"]] : [])];
  return <nav aria-label="Workspace navigation">{links.map(([label, href]) => <Link href={href} key={href} className={href === "/dashboard" ? path === href ? "nav-active" : "" : path.startsWith(href) ? "nav-active" : ""}>{label}</Link>)}</nav>;
}
export function SignOut() { const router = useRouter(); return <button className="header-signout" type="button" onClick={async () => { await authClient.signOut(); router.replace("/sign-in"); router.refresh(); }}>Sign out</button>; }
