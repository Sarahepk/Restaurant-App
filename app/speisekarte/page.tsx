import { db } from "../../lib/db";
import { Menu } from "./menu";

export const dynamic = "force-dynamic";

export default async function MenuPage() {
  const [dishes, locations] = await Promise.all([
    db.dish.findMany({ include: { offerings: true }, orderBy: { name: "asc" } }),
    db.location.findMany({ orderBy: { name: "asc" } }),
  ]);
  return <Menu dishes={dishes} locations={locations} />;
}
