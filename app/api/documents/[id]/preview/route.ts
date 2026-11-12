import { apiActor, apiError } from "@/lib/http";
import { documentPreview } from "@/lib/rental";

export const runtime = "nodejs";
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const document = await documentPreview(await apiActor(request), (await context.params).id);
    return new Response(document.body, { headers: {
      "Content-Type": document.mimeType,
      "Content-Disposition": "inline",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "Content-Security-Policy": "default-src 'none'; frame-ancestors 'self'; sandbox",
    } });
  } catch (error) {
    const response = apiError(error);
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  }
}
