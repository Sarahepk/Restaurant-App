import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../generated/prisma/client.ts";

const globalDb = globalThis as typeof globalThis & { bellaVistaDb?: PrismaClient };

export const db = globalDb.bellaVistaDb?.ticket ? globalDb.bellaVistaDb : new PrismaClient({
  adapter: new PrismaBetterSqlite3({ url: process.env.DATABASE_URL ?? "file:./prisma/dev.db" }),
});

if (process.env.NODE_ENV !== "production") globalDb.bellaVistaDb = db;
