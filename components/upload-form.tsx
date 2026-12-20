"use client";
import { RequiredMark, RequiredFieldsNote } from "@/components/required-mark";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { documentKinds, maxFileSize } from "@/lib/validation";
import { documentLabels } from "@/lib/format";
export function UploadForm({ requestId, files }: { requestId: string; files: { kind: string; filename: string }[] }) {
  const [busy, setBusy] = useState<string>(); const [error, setError] = useState(""); const [message, setMessage] = useState(""); const router = useRouter();
  async function upload(file: File, kind: string) {
    setError(""); setMessage(""); setBusy(kind);
    try {
      if (file.size > maxFileSize) throw new Error("Choose a file smaller than 10 MB.");
      const start = await fetch(`/api/requests/${requestId}/documents`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind, filename: file.name, mimeType: file.type, size: file.size }) });
      const data = await start.json(); if (!start.ok) throw new Error(data.error || "Upload could not start.");
      const put = await fetch(data.url, { method: "PUT", headers: { "Content-Type": file.type }, body: file }); if (!put.ok) throw new Error("Upload failed. Please try again.");
      const finish = await fetch(`/api/documents/${data.id}/complete`, { method: "POST" });
      const result = await finish.json(); if (!finish.ok) throw new Error(result.error || "File could not be confirmed.");
      setMessage("Document uploaded."); router.refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Upload failed."); } finally { setBusy(undefined); }
  }
  return <section className="form-card"><p className="eyebrow">Private documents</p><h2>Upload your documents</h2><RequiredFieldsNote /><p className="helper">All three document types are required before submitting for review.</p><p className="helper">PDF, JPG or PNG · up to 10 MB each</p><div className="upload-list">{documentKinds.map((kind) => { const file = files.find((f) => f.kind === kind); return <label className={`upload-card ${file ? "uploaded" : ""}`} key={kind}><input aria-label={`${documentLabels[kind]} (required document)`} type="file" accept="application/pdf,image/jpeg,image/png" disabled={Boolean(busy)} onChange={(e) => { const file = e.target.files?.[0]; if (file) void upload(file, kind); e.target.value = ""; }} /><span className="upload-icon">{file ? "✓" : "+"}</span><span><b>{documentLabels[kind]}<RequiredMark /></b><small>{file?.filename || "No file uploaded"}</small></span><em>{busy === kind ? "Uploading…" : file ? "Replace" : "Upload"}</em></label>; })}</div>{error && <p role="alert" className="form-error">{error}</p>}{message && <p role="status" className="action-success">{message}</p>}</section>;
}
