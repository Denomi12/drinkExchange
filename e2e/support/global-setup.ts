import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { query, saveSnapshot, truncateAll } from "./db";
import { DATABASE_URL } from "./env";
import { MANAGER, WAITER } from "./users";

const backendDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../backend",
);

function backend(args: string[]) {
  execFileSync("npx", args, {
    cwd: backendDir,
    stdio: "inherit",
    env: {
      ...process.env,
      DATABASE_URL,
      SESSION_SECRET: "e2e-session-secret-ni-skrivnost",
    },
  });
}

export default async function globalSetup() {
  await truncateAll();
  backend(["prisma", "db", "seed"]);
  for (const user of [MANAGER, WAITER]) {
    backend([
      "tsx",
      "src/scripts/create-manager.ts",
      "--email",
      user.email,
      "--name",
      user.name,
      "--password",
      user.password,
    ]);
  }
  await query("UPDATE users SET role = 'WAITER' WHERE email = $1", [
    WAITER.email,
  ]);
  await saveSnapshot();
}
