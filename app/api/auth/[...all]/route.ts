import { getAuth } from "@/lib/auth";
import { authConfigured } from "@/lib/env";
export const runtime = "nodejs";
async function handler(request: Request) {
  if (!authConfigured()) return Response.json({ message: "Sign-in is not configured yet." }, { status: 503 });
  return getAuth().handler(request);
}
export { handler as GET, handler as POST };
