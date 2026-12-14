export const categories = ["Vorspeisen", "Hauptgerichte", "Pizza", "Pasta", "Grillgerichte", "Tagesgerichte", "Desserts", "Getränke", "Sonstiges"];

export function permitted(category: string, locationId: string) {
  return category !== "Grillgerichte" || locationId !== "spandau";
}

export type MenuDish = {
  id: number;
  name: string;
  category: string;
  priceCents: number;
  offerings: { locationId: string; priceCents: number | null }[];
};

export function menuPrice(dish: MenuDish, locationId: string) {
  const offer = dish.offerings.find(item => item.locationId === locationId);
  if (!offer || !permitted(dish.category, locationId)) return null;
  return offer.priceCents ?? dish.priceCents;
}
