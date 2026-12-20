"use client";
import { RequiredMark, RequiredFieldsNote } from "@/components/required-mark";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { documentKinds, maxFileSize } from "@/lib/validation";
import { documentLabels } from "@/lib/format";
export function UploadForm({ requestId, files }: { requestId: string; files: { kind: string; filename: string }[] }) {
  const inFlight = useRef(false);
  const [stage, setStage] = useState<"starting" | "uploading" | "confirming">("starting");
  const [selectedName, setSelectedName] = useState("");
  const stageLabels = { starting: "Starting…", uploading: "Uploading…", confirming: "Confirming…" };
  const [busy, setBusy] = useState<string>(); const [error, setError] = useState(""); const [message, setMessage] = useState(""); const router = useRouter();
  async function upload(file: File, kind: string) {
    if (inFlight.current) return;
    inFlight.current = true;
    let currentStage: "starting" | "uploading" | "confirming" = "starting";
    setError(""); setMessage(""); setBusy(kind); setStage("starting"); setSelectedName(file.name);
    try {
      if (!file.size) throw new Error("This file is empty. Choose a PDF, JPG or PNG that contains your document.");
      if (file.size > maxFileSize) throw new Error("Choose a file no larger than 10 MB.");
      if (!["application/pdf", "image/jpeg", "image/png"].includes(file.type)) throw new Error("Choose a PDF, JPG or PNG file.");
      const start = await fetch(`/api/requests/${requestId}/documents`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind, filename: file.name, mimeType: file.type, size: file.size }) });
      const data = await start.json().catch(() => null);
      if (!start.ok) throw new Error(typeof data?.error === "string" ? data.error : "The upload could not start. Refresh the page, check that you are signed in and choose the file again.");
      if (typeof data?.url !== "string" || typeof data?.id !== "string") throw new Error("The upload could not start. Refresh the page and choose the file again.");
      currentStage = "uploading"; setStage(currentStage);
      const put = await fetch(data.url, { method: "PUT", headers: { "Content-Type": file.type }, body: file });
      if (!put.ok) throw new Error("The storage service could not accept this file. Choose the file again to retry, or contact Help & Support if this continues.");
      currentStage = "confirming"; setStage(currentStage);
      const finish = await fetch(`/api/documents/${data.id}/complete`, { method: "POST" });
      const result = await finish.json().catch(() => null);
      if (!finish.ok) throw new Error(typeof result?.error === "string" ? `Document confirmation failed. ${result.error} Choose the file again to retry.` : "The file was uploaded but could not be confirmed. Choose it again to retry.");
      if (result?.ok !== true) throw new Error("The file could not be confirmed. Refresh the page to check its status before trying again.");
      setMessage(`${documentLabels[kind as keyof typeof documentLabels]} uploaded successfully.`); router.refresh();
    } catch (error) {
      if (error instanceof TypeError) setError(currentStage === "uploading"
        ? "The browser could not connect to document storage. Check your connection and try again. If it continues, contact Help & Support."
        : currentStage === "confirming" ? "The connection was interrupted while confirming your file. Refresh the page to check whether it was saved before retrying."
          : "The upload could not connect to the application. Check your connection, refresh the page and try again.");
      else setError(error instanceof Error ? error.message : "The upload could not finish. Choose the file again to retry.");
    } finally { setBusy(undefined); inFlight.current = false; }
  }
  return <section className="form-card"><p className="eyebrow">Private documents</p><h2>Upload your documents</h2><RequiredFieldsNote /><p className="helper">All three document types are required before submitting for review.</p><p className="helper">PDF, JPG or PNG · up to 10 MB each</p><div className="upload-list">{documentKinds.map((kind) => { const file = files.find((f) => f.kind === kind); return <label className={`upload-card ${file ? "uploaded" : ""}`} key={kind}><input aria-label={`${documentLabels[kind]} (required document)`} type="file" accept="application/pdf,image/jpeg,image/png" disabled={Boolean(busy)} onChange={(e) => { const file = e.target.files?.[0]; if (file) void upload(file, kind); e.target.value = ""; }} /><span className="upload-icon">{file ? "✓" : "+"}</span><span><b>{documentLabels[kind]}<RequiredMark /></b><small>{busy === kind ? selectedName : file?.filename || "No file uploaded"}</small></span><em>{busy === kind ? stageLabels[stage] : file ? "Replace" : "Upload"}</em></label>; })}</div>{busy && <p role="status" className="helper spaced">{stageLabels[stage]} {documentLabels[busy as keyof typeof documentLabels]}: {selectedName}</p>}{error && <p role="alert" className="form-error">{error}</p>}{message && <p role="status" className="action-success">{message}</p>}</section>;
}
