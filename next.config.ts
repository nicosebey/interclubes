import type { NextConfig } from "next";

// La POC lee la base en cada request (los datos cambian con cada resultado cargado),
// así que no usa Cache Components. Ver odd/tasks/poc.md, L6.
const nextConfig: NextConfig = {
  serverExternalPackages: ["better-sqlite3"],
};

export default nextConfig;
