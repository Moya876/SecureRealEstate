export type Persona = "tenant" | "landlord" | "admin";
export type PersonaAccount = { role: string; persona?: string | null };
export function personaFor(account: PersonaAccount | null): Persona | null {
  if (account?.role === "admin") return "admin";
  if (account?.role === "member" && (account.persona === "tenant" || account.persona === "landlord")) return account.persona;
  return null;
}
export function dashboardFor(account: PersonaAccount | null) {
  const persona = personaFor(account);
  return persona === "tenant" ? "/tenant" : persona === "landlord" ? "/dashboard" : persona === "admin" ? "/dashboard/admin" : "/choose-persona";
}
export function navigationFor(persona: Persona): [string, string][] {
  const links: [string, string][] = persona === "tenant"
    ? [["My submissions", "/tenant"], ["Start verification", "/tenant/new"], ["Shared results", "/tenant/shared"]]
    : persona === "landlord"
      ? [["Overview", "/dashboard"], ["Properties", "/dashboard/properties"], ["Requests", "/dashboard/requests"], ["Send tenant invite", "/dashboard/requests/new"]]
      : [["Review queue", "/dashboard/admin"]];
  return [...links, ["Notifications", "/notifications"], ["Account", "/account"], ["Help & Support", "/help"]];
}
