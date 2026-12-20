import { requirePersona } from "@/lib/session";
import { Workspace } from "@/components/workspace";
export const dynamic = "force-dynamic";
export default async function Layout({ children }: { children: React.ReactNode }) { await requirePersona("tenant", "/tenant"); return <Workspace>{children}</Workspace>; }
