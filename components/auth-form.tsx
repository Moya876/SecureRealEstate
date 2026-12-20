"use client";
import { RequiredMark, RequiredFieldsNote } from "./required-mark";
import { brandName } from "@/lib/brand";

import { FormEvent, useId, useState } from "react";
import Link from "next/link";
import { authClient } from "@/lib/auth-client";
export function AuthForm({ mode, next, token, initialPersona = "" }: { mode: "sign-in" | "sign-up" | "forgot-password" | "reset-password"; next: string; token?: string; initialPersona?: "tenant" | "landlord" | "" }) {
  const passwordId = useId();
  const [showPassword, setShowPassword] = useState(false);
  const [persona, setPersona] = useState<"tenant" | "landlord" | "">(initialPersona);
  const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const [message, setMessage] = useState("");
  const title = { "sign-in": "Welcome back", "sign-up": "Create your account", "forgot-password": "Reset your password", "reset-password": "Choose a new password" }[mode];
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setMessage(""); const data = new FormData(event.currentTarget);
    const email = String(data.get("email") || "").trim().toLowerCase(); const password = String(data.get("password") || "");
    const callbackURL = window.location.origin + next;
    try {
      const result = mode === "sign-in" ? await authClient.signIn.email({ email, password, callbackURL }) : mode === "sign-up" ? await authClient.signUp.email({ email, password, name: String(data.get("name")), persona: persona || undefined, callbackURL }) : mode === "forgot-password" ? await authClient.requestPasswordReset({ email, redirectTo: `${window.location.origin}/reset-password?next=${encodeURIComponent(next)}` }) : await authClient.resetPassword({ newPassword: password, token: token || "" });
      if (result.error) throw new Error(result.error.message || "Please try again.");
      if (mode === "sign-in") window.location.assign(next);
      else setMessage(mode === "sign-up" ? "Check your email to verify your account, then sign in." : mode === "forgot-password" ? "If this account exists, a password reset link has been requested." : "Password updated. You can now sign in.");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not continue."); } finally { setBusy(false); }
  }
  return <form className="auth-card" onSubmit={submit}><p className="eyebrow">{brandName}</p><h1>{title}</h1><p>Use the workspace assigned to your email address.</p>{mode === "sign-up" && <><RequiredFieldsNote /><label><span>Account type<RequiredMark /></span><select name="persona" required value={persona} onChange={(event) => setPersona(event.target.value as "tenant" | "landlord")}><option value="" disabled>Choose Tenant or Landlord</option><option value="tenant">Tenant</option><option value="landlord">Landlord</option></select></label><p className="helper">One account type per email. You cannot switch account types after signup. Use a separate email for another account type.</p></>}{mode === "sign-up" && <label>Your name<input name="name" autoComplete="name" minLength={2} required /></label>}{mode !== "reset-password" && <label>Email<input name="email" type="email" autoComplete="email" required /></label>}{mode !== "forgot-password" && <div className="password-field"><label htmlFor={passwordId}>Password</label><div className="password-entry"><input id={passwordId} name="password" type={showPassword ? "text" : "password"} autoComplete={mode === "sign-in" ? "current-password" : "new-password"} aria-describedby={`${passwordId}-help`} minLength={12} required /><button className="password-toggle" type="button" aria-controls={passwordId} aria-pressed={showPassword} aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword((visible) => !visible)}>{showPassword ? "Hide" : "Show"}</button></div><small id={`${passwordId}-help`} className="helper">At least 12 characters</small></div>}{error && <p role="alert" className="form-error">{error}</p>}{message && <p role="status" className="action-success">{message}</p>}<button className="button primary full" disabled={busy} type="submit">{busy ? "Please wait…" : mode === "sign-in" ? "Sign in" : mode === "sign-up" ? "Create account" : "Continue"}</button><div className="auth-links"><Link href={`${mode === "sign-in" ? "/sign-up" : "/sign-in"}?next=${encodeURIComponent(next)}`}>{mode === "sign-in" ? "Create an account" : "Sign in"}</Link>{mode === "sign-in" && <Link href={`/forgot-password?next=${encodeURIComponent(next)}`}>Forgot password?</Link>}</div></form>;
}
