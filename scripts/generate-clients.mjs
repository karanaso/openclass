#!/usr/bin/env node
/**
 * Generate both Prisma clients. Safe to run from `postinstall` before the
 * repository has copied `prisma/` into the working directory.
 */
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const canonicalPath = resolve(root, "prisma/schema.prisma");
const npx = process.platform === "win32" ? "npx.cmd" : "npx";

if (!existsSync(canonicalPath)) {
  process.exit(0);
}

function run(command, args) {
  const result = spawnSync(command, args, {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, PRISMA_HIDE_UPDATE_MESSAGE: "1" },
  });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

run(process.execPath, ["scripts/sync-prisma-schema.mjs", ...process.argv.slice(2)]);
run(npx, ["prisma", "generate"]);
run(npx, ["prisma", "generate", "--schema", "prisma/sqlite/schema.prisma"]);
