import { apiActor, apiError } from "@/lib/http";
import { accountPhoto } from "@/lib/profile";

export const runtime = "nodejs";
export async function GET(request: Request) {
  const headers = {
    "Cache-Control": "private, no-store", "Vary": "Cookie",
    "X-Content-Type-Options": "nosniff", "Cross-Origin-Resource-Policy": "same-origin",
  };
  try {
    const photo = await accountPhoto(await apiActor(request));
    if (!photo) return new Response(null, { status: 404, headers });
    return new Response(photo.body, { headers: { ...headers, "Content-Type": photo.mimeType, "Content-Disposition": "inline" } });
  } catch (error) {
    const response = apiError(error);
    for (const [name, value] of Object.entries(headers)) response.headers.set(name, value);
    return response;
  }
}
