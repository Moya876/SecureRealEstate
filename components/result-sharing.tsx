"use client";
import { RequiredMark, RequiredFieldsNote } from "@/components/required-mark";
import { useActionState, useRef, useState } from "react";
import { shareResultAction } from "@/app/actions";
import { dateTime } from "@/lib/format";

export function ResultSharing({ requestId, expiresAt }: { requestId: string; expiresAt: string | null }) {
  const [state, action, pending] = useActionState(shareResultAction, {});
  const input = useRef<HTMLInputElement>(null);
  const [copyStatus, setCopyStatus] = useState<{ url: string; copied: boolean }>();
  const latestExpiry = state.shareExpiresAt === undefined ? expiresAt : state.shareExpiresAt;
  async function copyLink() {
    if (!state.shareUrl) return;
    const url = state.shareUrl;
    try {
      await navigator.clipboard.writeText(url);
      setCopyStatus({ url, copied: true });
    } catch {
      input.current?.focus(); input.current?.select();
      setCopyStatus({ url, copied: false });
    }
  }
  return <section className="form-card spaced">
    <h2>Share your result</h2>
    <p>Sharing is optional. Anyone with your link can view your name, the property address, proposed monthly rent, final outcome, and publication date without an account. Your financial details, documents, reference contacts, and reviewer notes are excluded.</p>
    <p className="helper">Links expire after seven days. Creating a new link replaces the previous one. You can revoke access below.</p>
    <form action={action}><RequiredFieldsNote />
      <input type="hidden" name="id" value={requestId} />
      <label className="consent-row"><input type="checkbox" name="consent" required /><span><RequiredMark /> I want to share the result and the information listed above.</span></label>
      {state.error && <p role="alert" className="form-error">{state.error}</p>}
      <button type="submit" className="button primary" disabled={pending}>{pending ? "Creating link…" : "Create a sharing link"}</button>
      {state.shareUrl && <div className="notice"><label className="stack-label">Sharing link<input ref={input} aria-label="Result sharing link" readOnly value={state.shareUrl} onFocus={(e) => e.currentTarget.select()} /></label><div className="copy-link-controls"><button type="button" className="button ghost" disabled={pending} onClick={() => void copyLink()}>{copyStatus?.url === state.shareUrl && copyStatus.copied ? "Copied" : "Copy link"}</button>{copyStatus?.url === state.shareUrl && <p role="status" className="helper">{copyStatus.copied ? "Link copied to clipboard." : "Copy was unavailable. The link is selected so you can copy it manually."}</p>}</div><p className="helper">Your link is ready. Only send it to people you want to see your result.</p></div>}
    </form>
    {latestExpiry && <p className="helper spaced">Most recent link expires: <time dateTime={latestExpiry}>{dateTime(latestExpiry)}</time>.</p>}
    <form action={action} className="compact-action spaced"><input type="hidden" name="id" value={requestId} /><input type="hidden" name="intent" value="revoke" /><button className="button ghost" disabled={pending}>Revoke sharing link</button></form>
    {state.message && <p role="status" className="action-success">{state.message}</p>}
  </section>;
}
