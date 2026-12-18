import "server-only";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { user, userProfiles } from "@/db/schema";
import { AccessError, type Actor } from "./policy";
import { profileInput, profilePhotoInput } from "./validation";
import { deleteProfilePhotoObject, readDocument, writeProfilePhoto } from "./storage";
import { throttle } from "./rate-limit";

function verified(actor: Actor) {
  if (!actor.emailVerified) throw new AccessError("Verify your email first.");
}

export async function getAccountProfile(actor: Actor) {
  verified(actor);
  const [record] = await getDb().select({
    name: user.name, email: user.email, phone: userProfiles.phone,
    additionalPhone: userProfiles.additionalPhone, address: userProfiles.address,
    photoKey: userProfiles.photoKey, updatedAt: userProfiles.updatedAt,
  }).from(user).leftJoin(userProfiles, eq(user.id, userProfiles.userId)).where(eq(user.id, actor.id));
  if (!record) throw new AccessError();
  return {
    name: record.name, email: record.email, phone: record.phone || "",
    additionalPhone: record.additionalPhone || "", address: record.address || "",
    photoVersion: record.photoKey ? record.updatedAt!.getTime().toString() : null,
  };
}

export async function saveAccountProfile(actor: Actor, input: unknown) {
  verified(actor);
  const value = profileInput.parse(input);
  await throttle(`profile:${actor.id}`, 20);
  await getDb().transaction(async (tx) => {
    const [owner] = await tx.select({ id: user.id }).from(user).where(eq(user.id, actor.id)).for("update");
    if (!owner) throw new AccessError();
    await tx.insert(userProfiles).values({ userId: actor.id, ...value }).onConflictDoUpdate({ target: userProfiles.userId, set: value });
  });
}

export async function saveAccountPhoto(actor: Actor, file: File) {
  verified(actor);
  if (!(file instanceof File)) throw new AccessError("Choose a JPG or PNG photo first.");
  const { mimeType, size } = profilePhotoInput.parse({ mimeType: file.type, size: file.size });
  const body = Buffer.from(await file.arrayBuffer());
  const valid = mimeType === "image/png"
    ? body.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    : body[0] === 255 && body[1] === 216 && body[2] === 255;
  if (body.length !== size || !valid) throw new AccessError("The photo contents do not match its file type. Choose another JPG or PNG.");
  await getAccountProfile(actor);
  await throttle(`profile-photo:${actor.id}`, 10);
  const key = `profiles/${actor.id}/${randomUUID()}`;
  await writeProfilePhoto(key, mimeType, body);
  let previousKey: string | null = null;
  try {
    await getDb().transaction(async (tx) => {
      // Serialize replacement/removal for this account. Contact edits preserve photo fields.
      const [owner] = await tx.select({ id: user.id }).from(user).where(eq(user.id, actor.id)).for("update");
      if (!owner) throw new AccessError();
      const [previous] = await tx.select({ key: userProfiles.photoKey }).from(userProfiles).where(eq(userProfiles.userId, actor.id));
      previousKey = previous?.key || null;
      const photo = { photoKey: key, photoMimeType: mimeType, photoSize: size };
      await tx.insert(userProfiles).values({ userId: actor.id, ...photo }).onConflictDoUpdate({ target: userProfiles.userId, set: photo });
    });
  } catch (error) {
    await deleteProfilePhotoObject(key).catch(() => undefined);
    throw error;
  }
  // Failed cleanup leaves an inaccessible object, not a broken current photo.
  if (previousKey) await deleteProfilePhotoObject(previousKey).catch(() => undefined);
}

export async function removeAccountPhoto(actor: Actor) {
  verified(actor);
  await throttle(`profile-photo:${actor.id}`, 10);
  let previousKey: string | null = null;
  await getDb().transaction(async (tx) => {
    const [owner] = await tx.select({ id: user.id }).from(user).where(eq(user.id, actor.id)).for("update");
    if (!owner) throw new AccessError();
    const [previous] = await tx.select({ key: userProfiles.photoKey }).from(userProfiles).where(eq(userProfiles.userId, actor.id));
    previousKey = previous?.key || null;
    await tx.update(userProfiles).set({ photoKey: null, photoMimeType: null, photoSize: null }).where(eq(userProfiles.userId, actor.id));
  });
  if (previousKey) await deleteProfilePhotoObject(previousKey).catch(() => undefined);
}

export async function accountPhoto(actor: Actor) {
  verified(actor);
  const [photo] = await getDb().select({ key: userProfiles.photoKey, mimeType: userProfiles.photoMimeType, size: userProfiles.photoSize }).from(userProfiles).where(eq(userProfiles.userId, actor.id));
  if (!photo?.key || !photo.mimeType || !photo.size) return null;
  if (!["image/jpeg", "image/png"].includes(photo.mimeType)) throw new AccessError();
  return { body: await readDocument(photo.key, photo.size), mimeType: photo.mimeType };
}
