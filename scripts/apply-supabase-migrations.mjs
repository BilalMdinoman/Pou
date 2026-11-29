#!/usr/bin/env node
/**
 * Applies SQL migrations via Supabase Management API.
 * Usage: SUPABASE_ACCESS_TOKEN=sbp_... node scripts/apply-supabase-migrations.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_REF = process.env.SUPABASE_PROJECT_REF;
const TOKEN = process.env.SUPABASE_ACCESS_TOKEN;

if (!TOKEN || !PROJECT_REF) {
  console.error("Set SUPABASE_ACCESS_TOKEN and SUPABASE_PROJECT_REF.");
  process.exit(1);
}

const files = [
  "001_core_schema.sql",
  "002_email_integration.sql",
  "003_calendar_and_policies.sql",
  "004_email_oauth_unique.sql",
];

async function runQuery(sql) {
  const res = await fetch(
    `https://api.supabase.com/v1/projects/${PROJECT_REF}/database/query`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query: sql }),
    },
  );
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`${res.status} ${text}`);
  }
  return text;
}

for (const file of files) {
  const full = path.join(__dirname, "..", "supabase", "migrations", file);
  const sql = fs.readFileSync(full, "utf8");
  console.log(`Applying ${file}...`);
  const out = await runQuery(sql);
  console.log(out || "OK");
}

console.log("Migrations finished.");