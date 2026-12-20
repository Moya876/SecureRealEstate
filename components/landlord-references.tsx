"use client";
import { RequiredMark, RequiredFieldsNote } from "@/components/required-mark";
import { useState } from "react";
import type { LandlordReference } from "@/lib/validation";

const emptyReference = (): LandlordReference => ({ name: "", phone: "", email: "", rentalAddress: "", startDate: "", endDate: "" });
export function LandlordReferences({ initialReferences, readOnly = false }: { initialReferences: LandlordReference[]; readOnly?: boolean }) {
  const [references, setReferences] = useState(initialReferences);
  function update(index: number, field: keyof LandlordReference, value: string) {
    setReferences((current) => current.map((reference, position) => position === index ? { ...reference, [field]: value } : reference));
  }
  return <section className="section-stack" aria-labelledby="landlord-references-heading">
    <div><h2 id="landlord-references-heading">Previous-landlord references</h2><p className="helper">{readOnly ? "Reference details supplied by the tenant. These are private to the tenant and authorized reviewers." : "Optional: add up to three references to support your application. You can continue without one. Ask each person before sharing their contact details. Only you and authorized reviewers can see these references."}</p></div>
    {!references.length && <p className="helper">No previous-landlord references added.</p>}
    {references.map((reference, index) => readOnly ? <article key={index}>
      <h3>Reference {index + 1}</h3><dl className="details-grid">{[["Name", reference.name], ["Phone", reference.phone], ["Email", reference.email], ["Rental address", reference.rentalAddress], ["Tenancy start", reference.startDate], ["Tenancy end", reference.endDate]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || "Not provided"}</dd></div>)}</dl>
    </article> : <fieldset key={index} className="stack-form"><legend>Reference {index + 1}</legend><RequiredFieldsNote />
      <div className="form-section">
        <label><span>Previous landlord name<RequiredMark /></span><input name={`reference.${index}.name`} value={reference.name} onChange={(event) => update(index, "name", event.target.value)} required minLength={2} maxLength={150} /></label>
        <label><span>Phone{!reference.email.trim() && <RequiredMark />} <span className="helper">(phone or email required)</span></span><input type="tel" name={`reference.${index}.phone`} value={reference.phone} onChange={(event) => update(index, "phone", event.target.value)} maxLength={40} required={!reference.email.trim()} /></label>
        <label><span>Email{!reference.phone.trim() && <RequiredMark />}</span><input type="email" required={!reference.phone.trim()} name={`reference.${index}.email`} value={reference.email} onChange={(event) => update(index, "email", event.target.value)} maxLength={254} /></label>
        <label>Rental address (optional)<input name={`reference.${index}.rentalAddress`} value={reference.rentalAddress} onChange={(event) => update(index, "rentalAddress", event.target.value)} maxLength={300} /></label>
        <label>Tenancy start (optional)<input type="date" name={`reference.${index}.startDate`} value={reference.startDate} onChange={(event) => update(index, "startDate", event.target.value)} /></label>
        <label>Tenancy end (optional)<input type="date" name={`reference.${index}.endDate`} value={reference.endDate} min={reference.startDate || undefined} onChange={(event) => update(index, "endDate", event.target.value)} /></label>
      </div>
      <button type="button" className="button ghost" aria-label={`Remove reference ${index + 1}`} onClick={() => setReferences((current) => current.filter((_, position) => position !== index))}>Remove reference</button>
    </fieldset>)}
    {!readOnly && references.length < 3 && <div><button type="button" className="button ghost" onClick={() => setReferences((current) => [...current, emptyReference()])}>Add previous landlord</button></div>}
  </section>;
}
