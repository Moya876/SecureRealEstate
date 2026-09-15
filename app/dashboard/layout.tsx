import { Workspace } from "@/components/workspace";
export const dynamic = "force-dynamic";
export default function Layout({ children }: { children: React.ReactNode }) { return <Workspace>{children}</Workspace>; }
