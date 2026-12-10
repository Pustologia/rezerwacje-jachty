// Przygotowanie bazy podczas wdrożenia na Vercel (lokalnie i w CI nic nie robi).
// Migracje → dane startowe (flota, cennik, konto admina) → opcjonalnie dane demo (DEMO_DATA=1).
import { execSync } from "node:child_process";

if (process.env.VERCEL !== "1") process.exit(0);
if (!process.env.DATABASE_URL) {
  console.warn("UWAGA: brak DATABASE_URL – podłącz bazę Neon (Storage) i zrób Redeploy. Strona do tego czasu nie zadziała.");
  process.exit(0);
}
const run = (cmd) => execSync(cmd, { stdio: "inherit" });
run("npx prisma migrate deploy");
run("npx prisma db seed");
if (process.env.DEMO_DATA === "1") run("npx tsx prisma/demo.ts");
