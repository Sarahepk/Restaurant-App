import { members, memberFields } from "../../lib/guests";
import { db } from "../../lib/db";
import { Navigation } from "../navigation";
import { Orders } from "./orders";

export const dynamic = "force-dynamic";

export default async function OrderPage() {
  const [sites, employees, dishes, tickets, guests] = await Promise.all([
    db.location.findMany({ include: { tables: { orderBy: { id: "asc" } } }, orderBy: { name: "asc" } }),
    db.employee.findMany(),
    db.dish.findMany({ include: { offerings: true }, orderBy: { name: "asc" } }),
    db.ticket.findMany({
      include: { guest: { select: memberFields }, items: true, table: true, employee: true },
      orderBy: { id: "desc" },
    }),
    members(),
  ]);
  return <><Navigation orders /><Orders {...{ sites, employees, dishes, tickets, guests }} /></>;
}
