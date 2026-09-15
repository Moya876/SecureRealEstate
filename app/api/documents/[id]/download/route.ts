import { apiActor, apiError } from "@/lib/http";
import { documentDownload } from "@/lib/rental";
export const runtime = "nodejs";
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try { return new Response(null, { status: 302, headers: { Location: await documentDownload(await apiActor(request), (await context.params).id), "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } }); } catch (e) { return apiError(e); }
}
