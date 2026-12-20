"use client";
import { RequiredMark, RequiredFieldsNote } from "@/components/required-mark";
import { useState } from "react";
import { inviteAction } from "@/app/actions";
import { ActionForm } from "./action-form";
export function InviteForm({ properties, selected }: { properties: { id: string; name: string; address: string; monthlyRent: number }[]; selected?: string }) {
  const initial = properties.find((p) => p.id === selected) ?? properties[0];
  const [propertyId, setPropertyId] = useState(initial.id);
  const [rent, setRent] = useState(initial.monthlyRent);
  const property = properties.find((p) => p.id === propertyId)!;
  return <ActionForm action={inviteAction} label="Send invitation"><RequiredFieldsNote /><div className="form-section"><p className="eyebrow">Property</p><label><span>Choose a property<RequiredMark /></span><select required name="propertyId" value={propertyId} onChange={(e) => { setPropertyId(e.target.value); setRent(properties.find((p) => p.id === e.target.value)!.monthlyRent); }}>{properties.map((p) => <option value={p.id} key={p.id}>{p.name}</option>)}</select></label><div className="property-context">{property.address}</div><label><span>Proposed monthly rent (JMD)<RequiredMark /></span><input name="monthlyRent" type="number" min="1" max="100000000" required value={rent} onChange={(e) => setRent(Number(e.target.value))} /></label></div><div className="form-section"><p className="eyebrow">Tenant</p><label><span>Full name<RequiredMark /></span><input name="tenantName" required maxLength={120} /></label><label><span>Email address<RequiredMark /></span><input name="tenantEmail" type="email" required /></label><label><span>Invitation expiry<RequiredMark /></span><select required name="expiryDays" defaultValue="7"><option value="5">5 days</option><option value="7">7 days</option><option value="14">14 days</option></select></label></div><label className="confirmation-check"><input type="checkbox" required /><span><RequiredMark /> This invitation relates to an active rental application for this property.</span></label><p className="form-note">The tenant will review the request and consent before submitting. You receive a property-specific outcome; their documents and financial details remain private.</p></ActionForm>;
}
