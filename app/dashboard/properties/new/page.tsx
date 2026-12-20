import { requirePersona } from "@/lib/session";
import { PropertyForm } from "@/components/property-form";
export default async function Page() { await requirePersona("landlord"); return <div className="narrow-content"><div className="form-heading"><p className="eyebrow">Your portfolio</p><h1>Add a property</h1></div><PropertyForm /></div>; }
