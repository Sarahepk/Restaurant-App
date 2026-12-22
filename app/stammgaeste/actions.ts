"use server";

import { revalidatePath } from "next/cache";
import { db } from "../../lib/db";

export async function register(_previous: { error?: string; id?: number }, form: FormData) {
  const name = String(form.get("name") ?? "").trim();
  const phone = String(form.get("phone") ?? "").trim();
  if (!name || name.length > 120) return { error: "Bitte einen Namen mit bis zu 120 Zeichen eingeben." };
  if (phone && (!/^[+\d ()/.-]{1,32}$/.test(phone) || !/\d/.test(phone))) return { error: "Bitte die Telefonnummer prüfen." };
  const guest = await db.guest.create({ data: { name, phone: phone || null } });
  revalidatePath("/stammgaeste");
  return { id: guest.id };
}
