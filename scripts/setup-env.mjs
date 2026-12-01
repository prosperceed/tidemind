import { copyFileSync, existsSync, symlinkSync } from "node:fs";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const rootEnv = join(root, ".env");
const webEnv = join(root, "apps/web/.env");

if (!existsSync(rootEnv)) {
  copyFileSync(join(root, ".env.example"), rootEnv);
  console.info("Created .env from .env.example. The app runs offline with these defaults.");
} else {
  console.info(".env already exists, leaving it alone.");
}

if (!existsSync(webEnv)) {
  symlinkSync("../../.env", webEnv);
  console.info("Linked apps/web/.env to the root .env so Next.js reads the same values.");
}

console.info("\nNext: pnpm dev, then open http://localhost:3000");
