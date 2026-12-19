"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
export function NotificationRefresh() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return <button className="button ghost" type="button" disabled={pending} aria-busy={pending} onClick={() => startTransition(() => router.refresh())}>{pending ? "Refreshing…" : "Refresh"}</button>;
}
