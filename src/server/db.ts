import "server-only";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "@/generated/prisma/client";

// Una sola instancia por proceso (el servidor de desarrollo recarga módulos).
const globalParaPrisma = globalThis as unknown as { prisma?: PrismaClient };

function crear(): PrismaClient {
  const url = process.env.DATABASE_URL ?? "file:./prisma/dev.db";
  return new PrismaClient({ adapter: new PrismaBetterSqlite3({ url }) });
}

export const db = globalParaPrisma.prisma ?? crear();
if (process.env.NODE_ENV !== "production") globalParaPrisma.prisma = db;
