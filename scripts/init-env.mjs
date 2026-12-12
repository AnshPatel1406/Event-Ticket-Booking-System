// ENTRY POINT: npm run env:init prepares local credentials on first use.
// The API and setup scripts read the resulting environment file.
// It copies .env.example to .env, filling JWT_SECRET and 
// DEMO_ADMIN_PASSWORD with random hex

import { randomBytes } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";

const template = await readFile(".env.example", "utf8");
const contents = template.replace(/^JWT_SECRET=$/m, "JWT_SECRET=" + randomBytes(32).toString("hex"))
  .replace(/^DEMO_ADMIN_PASSWORD=$/m, "DEMO_ADMIN_PASSWORD=" + randomBytes(24).toString("hex"));
try {
  // Exclusive creation protects existing credentials when setup is repeated.
  await writeFile(".env", contents, { flag: "wx", mode: 0o600 });
  console.log("Created .env with local credentials.");
} catch (error) {
  if (error.code !== "EEXIST") throw error;
  console.log("Using the existing .env.");
}
