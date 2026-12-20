import Link from "next/link";
import { requirePersona } from "@/lib/session";
import { listProperties, listLandlordRequests } from "@/lib/rental";
import { money } from "@/lib/format";
export default async function Page() {
  const actor = await requirePersona("landlord"); const [properties, requests] = await Promise.all([listProperties(actor), listLandlordRequests(actor)]);
  return <><div className="page-title-row"><div><p className="eyebrow">Property portfolio</p><h1>Your properties</h1><p className="page-subtitle">Save each rental unit once, then send invites for that property.</p></div><Link className="button primary" href="/dashboard/properties/new">Add property</Link></div>{!properties.length && <div className="empty-state"><h2>Start with your first property</h2><p>Add an address and monthly rent to invite your first applicant.</p></div>}<div className="property-list">{properties.map((p) => <article className="property-list-card" key={p.id}><div className="property-list-main"><p className="eyebrow">{p.unit || "Rental property"}</p><h2>{p.name}</h2><p>{p.address}</p><strong>{money(p.monthlyRent)}</strong></div><div className="property-list-stats"><span><b>{requests.filter((r) => r.propertyId === p.id).length}</b> requests</span><Link href={`/dashboard/properties/${p.id}`}>Edit property</Link></div><div className="property-list-actions"><Link className="button primary" href={`/dashboard/requests/new?property=${p.id}`}>Send tenant invite</Link><Link href={`/dashboard/requests?property=${p.id}`}>View requests →</Link></div></article>)}</div></>;
}
