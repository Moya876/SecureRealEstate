import { ReactNode } from "react";
import { requireUser } from "@/lib/session";
import { getNotificationCounts } from "@/lib/notifications";
import { Brand } from "./brand";
import { Navigation, SignOut, WorkspaceBreadcrumbs } from "./navigation";
export async function Workspace({ children }: { children: ReactNode }) {
  const actor = await requireUser();
  const { unread } = await getNotificationCounts(actor);
  return <div className="app-shell"><header className="app-header workspace-header"><Brand inverse /><Navigation admin={actor.role === "admin"} unreadCount={unread} /><div className="workspace-account"><span>{actor.name}</span><SignOut /></div></header><main className="dashboard-content"><WorkspaceBreadcrumbs />{children}</main></div>;
}
