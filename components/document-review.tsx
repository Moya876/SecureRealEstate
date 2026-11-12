"use client";
import { useEffect, useState } from "react";
import { documentLabels } from "@/lib/format";

type Document = { id: string; kind: keyof typeof documentLabels; filename: string; size: number };
export function DocumentReview({ files }: { files: Document[] }) {
  const [selectedId, setSelectedId] = useState(files[0]?.id || "");
  const selected = files.find((file) => file.id === selectedId) || files[0];
  const [attempt, setAttempt] = useState(0);
  if (!selected) return <article className="form-card"><h2>Documents</h2><p className="helper">No completed uploads are available for this application.</p></article>;
  return <article className="form-card review-documents">
    <h2>Review documents</h2>
    <p className="helper">Private evidence · Only authorized reviewers can open these documents.</p>
    <div className="review-file-list" aria-label="Uploaded documents">
      {files.map((file) => <button type="button" key={file.id} aria-pressed={file.id === selected.id} onClick={() => setSelectedId(file.id)} className={`review-file ${file.id === selected.id ? "selected" : ""}`}>
        <strong>{documentLabels[file.kind]}</strong><span>{file.filename}</span><small>{(file.size / 1024).toFixed(1)} KB</small>
      </button>)}
    </div>
    <div className="review-document-toolbar"><strong>{selected.filename}</strong><a className="button ghost small" href={`/api/documents/${selected.id}/download`} target="_blank" rel="noreferrer">Download original</a></div>
    <DocumentPreview key={`${selected.id}:${attempt}`} file={selected} retry={() => setAttempt((value) => value + 1)} />
    <p className="helper">If your browser cannot display this file, use Download original. Document access is recorded.</p>
  </article>;
}

function DocumentPreview({ file, retry }: { file: Document; retry: () => void }) {
  const [preview, setPreview] = useState<{ id: string; url: string; type: string }>();
  const [error, setError] = useState("");
  const id = file.id;
  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    let objectUrl: string | undefined;
    async function load() {
      try {
        const response = await fetch(`/api/documents/${id}/preview`, { signal: controller.signal, cache: "no-store" });
        if (!response.ok) {
          throw new Error(response.status === 403 ? "Your reviewer session has expired or you no longer have access. Sign in again to continue." : "This document could not be loaded. Try again or download a copy.");
        }
        const blob = await response.blob();
        if (!["application/pdf", "image/jpeg", "image/png"].includes(blob.type)) throw new Error("This file cannot be previewed. Download it to review.");
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(blob);
        setPreview({ id, url: objectUrl, type: blob.type });
      } catch (error) {
        if (!controller.signal.aborted) setError(error instanceof Error ? error.message : "Document could not be loaded.");
      }
    }
    void load();
    return () => { controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [id]);
  if (error) return <div className="form-error" role="alert"><p>{error}</p><button type="button" className="button ghost small" onClick={retry}>Retry preview</button></div>;
  if (!preview) return <p role="status">Loading document…</p>;
  return <div className="review-document-viewer">
    {preview.type === "application/pdf" ? <iframe src={preview.url} title={`Document preview: ${file.filename}`} referrerPolicy="no-referrer" /> : /* eslint-disable-next-line @next/next/no-img-element -- Private session-bound blob; never sent to the image optimizer. */
    <img src={preview.url} alt={`Document preview: ${file.filename}`} />}
  </div>;
}
