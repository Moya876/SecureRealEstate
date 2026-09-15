import { Brand } from "./brand";
import { AuthForm } from "./auth-form";
import { safeReturnPath } from "@/lib/validation";
import { authConfigured } from "@/lib/env";
import Link from "next/link";
export async function AuthPage({ mode, searchParams }: { mode: "sign-in" | "sign-up" | "forgot-password" | "reset-password"; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  return <div className="auth-page"><div className="auth-wordmark"><Brand /></div>{authConfigured() ? <AuthForm mode={mode} next={safeReturnPath(params.next)} token={typeof params.token === "string" ? params.token : undefined} /> : <section className="auth-card"><h1>Account access is coming soon</h1><p>The application&apos;s services are being connected.</p><Link href="/" className="button ghost">Back to home</Link></section>}</div>;
}
