import "server-only";
import { z } from "zod";
import { brandName } from "./brand";

export function getSupportContact() {
  const email = z.email().parse(process.env.SUPPORT_EMAIL?.trim() || "info@securerealestate.com");
  return { email, href: `mailto:${email}?subject=${encodeURIComponent(`${brandName} support request`)}` };
}
