import { apiActor, apiError } from "@/lib/http";
import { completeUpload } from "@/lib/rental";
export const runtime = "nodejs";
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try { await completeUpload(await apiActor(request, true), (await context.params).id); return Response.json({ ok: true }); } catch (e) { return apiError(e); }
}
