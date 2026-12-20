import Link from "next/link";
import { requirePersona } from "@/lib/session";
import { listLandlordRequests, listProperties } from "@/lib/rental";
import { RequestList } from "@/components/request-list";
import { statusLabels } from "@/lib/format";
export default async function Page({ searchParams }: { searchParams: Promise<{ property?: string; status?: string }> }) {
  const query = await searchParams; const actor = await requirePersona("landlord"); const [rows, properties] = await Promise.all([listLandlordRequests(actor), listProperties(actor)]);
  return <><div className="page-title-row"><div><p className="eyebrow">Landlord workspace</p><h1>Verification requests</h1></div><Link href="/dashboard/requests/new" className="button primary">Send tenant invite</Link></div><form key={`${query.property || ""}:${query.status || ""}`} className="request-controls spaced" action="/dashboard/requests"><label className="property-filter">Property<select name="property" defaultValue={query.property || ""}><option value="">All properties</option>{properties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label className="property-filter">Status<select name="status" defaultValue={query.status || ""}><option value="">All statuses</option>{Object.entries(statusLabels).map(([key, value]) => <option key={key} value={key}>{value}</option>)}</select></label><button className="button" type="submit">Apply filters</button>{(query.property || query.status) && <Link href="/dashboard/requests" className="button ghost">Clear filters</Link>}</form><RequestList rows={rows.filter((r) => (!query.property || r.propertyId === query.property) && (!query.status || r.status === query.status))} /></>;
}
