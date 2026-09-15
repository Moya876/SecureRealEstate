"use client";
import { ReactNode, useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import type { ActionState } from "@/app/actions";
export function ActionForm({ action, children, label, className = "form-card", confirm }: { action: (state: ActionState, data: FormData) => Promise<ActionState>; children?: ReactNode; label: string; className?: string; confirm?: string }) {
  const [state, formAction, pending] = useActionState(action, {});
  const router = useRouter();
  useEffect(() => { if (state.redirectTo) router.push(state.redirectTo); else if (state.message) router.refresh(); }, [state, router]);
  return <form action={formAction} className={className} onSubmit={(e) => { if (confirm && !window.confirm(confirm)) e.preventDefault(); }}>
    {children}
    {state.error && <p className="form-error" role="alert">{state.error}</p>}
    {state.message && <p className="action-success" role="status">{state.message}</p>}
    <button type="submit" className="button primary" disabled={pending}>{pending ? "Saving…" : label}</button>
  </form>;
}
