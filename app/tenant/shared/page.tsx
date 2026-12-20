import Link from "next/link";
import { date, dateTime, money, resultLabels } from "@/lib/format";
import { listTenantSharedResults } from "@/lib/rental";
import { requirePersona } from "@/lib/session";

export default async function Page() {
  const rows = await listTenantSharedResults(await requirePersona("tenant", "/tenant/shared"));
  const now = new Date();
  return <>
    <div className="page-title-row"><div><p className="eyebrow">Tenant workspace</p><h1>Shared results</h1><p className="page-subtitle">See which results have a sharing link and when access expires. Open the application to replace or revoke its link.</p></div><Link className="button ghost" href="/tenant?view=complete">Completed verifications</Link></div>
    {rows.length ? <div className="section-stack">{rows.map((row) => {
      const active = row.expiresAt !== null && row.expiresAt > now;
      return <article className="form-card" key={row.id}>
        <span className={`status ${active ? "complete" : "review"}`}>{active ? "Link active" : "Link expired"}</span>
        <h2>{row.propertyName}</h2>
        <p>{row.propertyAddress}</p>
        <dl className="details-grid">
          <div><dt>Proposed monthly rent</dt><dd>{money(row.monthlyRent)}</dd></div>
          <div><dt>Result</dt><dd>{row.result && resultLabels[row.result]}</dd></div>
          <div><dt>Published</dt><dd>{date(row.resultPublishedAt)}</dd></div>
          <div><dt>Link expires</dt><dd>{dateTime(row.expiresAt)}</dd></div>
        </dl>
        <Link className="button primary" href={`/tenant/${row.id}`}>Manage sharing</Link>
      </article>;
    })}</div> : <div className="empty-state"><h2>No shared results</h2><p>Open a completed verification to create a sharing link. Revoked links no longer appear here.</p><Link className="button primary" href="/tenant?view=complete">View completed verifications</Link></div>}
    <p className="privacy-footnote">Sharing is optional. Links expire after seven days. Private documents, financial details, reference contacts and reviewer notes are excluded.</p>
  </>;
}
