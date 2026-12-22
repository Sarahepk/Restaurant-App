import { db } from "../../lib/db";
import { Navigation } from "../navigation";
import { Orders } from "./orders";

export const dynamic = "force-dynamic";

export default async function OrderPage() {
  const [sites, employees, dishes, tickets] = await Promise.all([
    db.location.findMany({ include: { tables: { orderBy: { id: "asc" } } }, orderBy: { name: "asc" } }),
    db.employee.findMany(),
    db.dish.findMany({ include: { offerings: true }, orderBy: { name: "asc" } }),
    db.ticket.findMany({
      include: { items: true, table: true, employee: true },
      orderBy: { id: "desc" },
    }),
  ]);
  return <><Navigation orders /><Orders {...{ sites, employees, dishes, tickets }} /></>;
}
