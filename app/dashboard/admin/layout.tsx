import { redirect } from "next/navigation";
import { requireUser } from "@/lib/session";
export default async function Layout({ children }: { children: React.ReactNode }) { const actor = await requireUser(); if (actor.role !== "admin") redirect("/dashboard"); return <>{children}</>; }
