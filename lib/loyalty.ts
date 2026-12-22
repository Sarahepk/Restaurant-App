export type Member = { id: number; name: string; phone: string | null; _count: { visits: number } };

export function matches(guest: Member, query: string) {
  const digits = query.replace(/\D/g, "");
  return guest.name.toLowerCase().includes(query.trim().toLowerCase()) ||
    (!!digits && !!guest.phone?.replace(/\D/g, "").includes(digits));
}

export function rate(visits: number) {
  return visits >= 10 ? 15 : 0;
}

export function billAmounts(items: { quantity: number; priceCents: number }[], percent: number) {
  const subtotal = items.reduce((sum, i) => sum + i.quantity * i.priceCents, 0);
  const discount = Number((BigInt(subtotal) * BigInt(percent) + BigInt(50)) / BigInt(100));
  return { subtotal, discount, total: subtotal - discount };
}
