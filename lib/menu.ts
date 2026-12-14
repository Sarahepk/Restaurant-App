import { db } from "./db.ts";
import { categories, permitted } from "./menu-fields.ts";

function cents(value: string) {
  if (!/^\d{1,7}([.,]\d{1,2})?$/.test(value)) return null;
  const [whole, fraction = ""] = value.split(/[.,]/);
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0")) || null;
}

export async function saveDish(id: number | null, form: FormData) {
  const read = (key: string) => String(form.get(key) ?? "").trim();
  const errors: Record<string, string> = {};
  const name = read("name");
  const category = read("category");
  const priceCents = cents(read("price"));
  const hint = "Bitte einen Preis von 0,01 bis 9999999,99 € eingeben.";
  if (!name || name.length > 100) errors.name = "Bitte einen Namen mit 1 bis 100 Zeichen eingeben.";
  if (!categories.includes(category)) errors.category = "Bitte eine Kategorie auswählen.";
  if (!priceCents) errors.price = hint;

  const locations = await db.location.findMany();
  const offerings = [];
  for (const locationId of new Set(form.getAll("location").map(String))) {
    if (!locations.some(location => location.id === locationId)) {
      errors.location = "Unbekannter Standort.";
      continue;
    }
    if (!permitted(category, locationId)) errors.location = "In Spandau sind keine Grillgerichte möglich.";
    const key = "price-" + locationId;
    const value = read(key);
    const override = cents(value);
    if (value && !override) errors[key] = hint;
    offerings.push({ locationId, priceCents: override });
  }
  if (!priceCents || Object.keys(errors).length) return errors;

  const data = { name, category, priceCents };
  if (id === null) {
    await db.dish.create({ data: { ...data, offerings: { create: offerings } } });
  } else {
    await db.dish.update({
      where: { id },
      data: { ...data, offerings: { deleteMany: {}, create: offerings } },
    });
  }
  return errors;
}
