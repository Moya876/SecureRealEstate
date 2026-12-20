import Link from "next/link";
import { InviteForm } from "@/components/invite-form";
import { listProperties } from "@/lib/rental";
import { requirePersona } from "@/lib/session";
export default async function Page({ searchParams }: { searchParams: Promise<{ property?: string }> }) { const properties = await listProperties(await requirePersona("landlord")); return <div className="narrow-content"><h1>Invite a tenant</h1>{properties.length ? <InviteForm properties={properties} selected={(await searchParams).property} /> : <div className="empty-state"><p>Add a property before sending your first invitation.</p><Link href="/dashboard/properties/new" className="button primary">Add property</Link></div>}</div>; }
