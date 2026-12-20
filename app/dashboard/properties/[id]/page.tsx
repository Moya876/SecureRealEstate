import { notFound } from "next/navigation";
import { PropertyForm } from "@/components/property-form";
import { listProperties } from "@/lib/rental";
import { requirePersona } from "@/lib/session";
export default async function Page({ params }: { params: Promise<{ id: string }> }) { const { id } = await params; const property = (await listProperties(await requirePersona("landlord"))).find((p) => p.id === id); if (!property) notFound(); return <div className="narrow-content"><h1>Edit property</h1><PropertyForm property={property} /></div>; }
