"use server";

import { revalidatePath } from "next/cache";
import { advanceOrder, placeOrder } from "../../lib/orders";

export async function submitOrder(previous: string, form: FormData) {
  const error = form.has("id") ? await advanceOrder(form) : await placeOrder(form);
  if (!error) revalidatePath("/bestellungen");
  return error;
}
