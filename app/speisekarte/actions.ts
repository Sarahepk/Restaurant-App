"use server";

import { revalidatePath } from "next/cache";
import { saveDish } from "../../lib/menu";

export async function submitDish(id: number | null, form: FormData): Promise<Record<string, string>> {
  try {
    const errors = await saveDish(id, form);
    if (!Object.keys(errors).length) revalidatePath("/speisekarte");
    return errors;
  } catch (error) {
    console.error(error);
    return { form: "Speichern fehlgeschlagen. Bitte erneut versuchen." };
  }
}
