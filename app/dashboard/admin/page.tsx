import { requireAdmin } from "@/lib/session";
import { reviewQueue } from "@/lib/rental";
import { RequestList } from "@/components/request-list";
export default async function Page() { const rows = await reviewQueue(await requireAdmin()); return <><div className="page-title-row"><div><p className="eyebrow">Reviewer workspace</p><h1>Review queue</h1><p className="page-subtitle">Submitted applications ready for a private review.</p></div></div><RequestList rows={rows} base="/dashboard/admin" /></>; }
