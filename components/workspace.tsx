import { dashboardFor, personaFor } from "@/lib/personas";
import { ReactNode } from "react";
import { requireUser } from "@/lib/session";
import { getNotificationCounts } from "@/lib/notifications";
import { Brand } from "./brand";
import { Navigation, SignOut, WorkspaceBreadcrumbs } from "./navigation";
export async function Workspace({ children }: { children: ReactNode }) {
  const actor = await requireUser();
  const persona = personaFor(actor)!;
  const { unread } = await getNotificationCounts(actor);
  return <div className="app-shell"><header className="app-header workspace-header"><Brand inverse /><Navigation persona={persona} unreadCount={unread} /><div className="workspace-account"><span>{actor.name} · {persona === "admin" ? "Admin" : persona === "tenant" ? "Tenant" : "Landlord"}</span><SignOut /></div></header><main className="dashboard-content"><WorkspaceBreadcrumbs dashboardHref={dashboardFor(actor)} persona={persona} />{children}</main></div>;
}
