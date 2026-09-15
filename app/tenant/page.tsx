import { requireUser } from "@/lib/session";
import { listTenantRequests } from "@/lib/rental";
import { RequestList } from "@/components/request-list";
export default async function Page() { const actor = await requireUser("/tenant"); const rows = await listTenantRequests(actor); return <><div className="page-title-row"><div><p className="eyebrow">Tenant workspace</p><h1>My submissions</h1><p className="page-subtitle">Open the link in your invitation email to start a new application. Use the same email address as the invitation.</p></div></div><RequestList rows={rows} base="/tenant" /></>; }
