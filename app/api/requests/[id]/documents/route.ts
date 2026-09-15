import { apiActor, apiError } from "@/lib/http";
import { beginUpload } from "@/lib/rental";
export const runtime = "nodejs";
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try { const actor = await apiActor(request, true); return Response.json(await beginUpload(actor, (await context.params).id, await request.json()), { headers: { "Cache-Control": "no-store" } }); } catch (e) { return apiError(e); }
}
