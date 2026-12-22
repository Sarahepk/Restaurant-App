import { db } from "../../lib/db";
import { memberFields } from "../../lib/guests";
import { Navigation } from "../navigation";
import { Directory } from "./directory";

export const dynamic = "force-dynamic";

export default async function GuestsPage() {
  const guests = await db.guest.findMany({
    orderBy: { id: "desc" },
    select: {
      ...memberFields,
      visits: { orderBy: { day: "desc" }, select: { day: true, location: { select: { name: true } } } },
    },
  });
  return <><Navigation guests /><Directory guests={guests} /></>;
}
