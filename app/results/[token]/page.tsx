import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Brand } from "@/components/brand";
import { sharedTenantResult } from "@/lib/rental";
import { AccessError } from "@/lib/policy";
import { date, dateTime, money, resultLabels } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Shared verification result", robots: { index: false, follow: false }, referrer: "no-referrer" };
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const result = await sharedTenantResult(token).catch((e) => { if (e instanceof AccessError) notFound(); throw e; });
  return <main className="content-page"><Brand />
    <p className="eyebrow spaced">Shared by the tenant</p><h1>Rental verification result</h1>
    <section className="result-card"><h2>{resultLabels[result.result!]}</h2>
      <dl className="details-grid">{[["Applicant", result.tenantName], ["Property", result.propertyName], ["Address", result.propertyAddress], ["Proposed monthly rent", money(result.monthlyRent)], ["Published", date(result.resultPublishedAt)], ["Link expires", dateTime(result.expiresAt)]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    </section>
    <p className="notice">This result applies only to the named property and proposed rent.{result.tenantInitiated && " The property details and proposed rent were supplied by the tenant, without a landlord invitation or confirmation."} It does not establish affordability for every property.</p>
    <p className="helper">The tenant has chosen to share this result. Source documents, exact income, bank details, and internal reviewer notes remain private. This link can expire or be revoked.</p>
  </main>;
}
