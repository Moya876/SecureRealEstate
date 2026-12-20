import { requireAdmin } from "@/lib/session";
export default async function Layout({ children }: { children: React.ReactNode }) { await requireAdmin(); return <>{children}</>; }
