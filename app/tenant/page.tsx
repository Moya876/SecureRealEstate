import Link from "next/link";
import { requireUser } from "@/lib/session";
import { listTenantRequests } from "@/lib/rental";
import { RequestList } from "@/components/request-list";
export default async function Page() { const actor = await requireUser("/tenant"); const rows = await listTenantRequests(actor); return <><div className="page-title-row"><div><p className="eyebrow">Tenant workspace</p><h1>My submissions</h1><p className="page-subtitle">Start your own verification without an invitation, free during testing. If a landlord has already invited you, open their email link using the same email address.</p></div><Link className="button primary" href="/tenant/new">Start free verification</Link></div><RequestList rows={rows} base="/tenant" /></>; }
