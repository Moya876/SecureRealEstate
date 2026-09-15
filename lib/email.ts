import "server-only";
import { Resend } from "resend";
import { requiredEnv } from "./env";
export async function sendEmail(input: { to: string; subject: string; text: string; key?: string }) {
  const client = new Resend(requiredEnv("RESEND_API_KEY"));
  const { data, error } = await client.emails.send({ from: requiredEnv("RESEND_FROM_EMAIL"), to: input.to, subject: input.subject, text: input.text }, input.key ? { idempotencyKey: input.key } : undefined);
  if (error || !data) throw new Error("The email provider could not accept the message. Please retry.");
  return data.id;
}
