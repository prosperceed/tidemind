import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";

/** The repository root `.env`, which `pnpm bootstrap` creates from `.env.example`. */
export const ROOT_ENV_PATH = fileURLToPath(new URL("../../.env", import.meta.url));

/**
 * Loads the root `.env` into `process.env` for the db scripts, which run from
 * `db/` and would not see it otherwise. Variables already set in the
 * environment win, so CI secrets and shell exports are never overridden.
 * Returns the names it set, never the values.
 */
export function loadRootEnv(path: string = ROOT_ENV_PATH, target: NodeJS.ProcessEnv = process.env): string[] {
  if (!existsSync(path)) return [];
  const parsed = parseEnv(readFileSync(path, "utf8"));
  const loaded: string[] = [];
  for (const [key, value] of Object.entries(parsed)) {
    if (target[key] === undefined || target[key] === "") {
      target[key] = value;
      loaded.push(key);
    }
  }
  return loaded;
}
