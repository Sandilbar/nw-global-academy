/**
 * Local development PostgreSQL (real PostgreSQL binaries shipped via `embedded-postgres`).
 * Not used in production — production uses DATABASE_URL (Netlify DB / Neon / Supabase / any Postgres).
 *
 *   npm run db:local         # start Postgres on 127.0.0.1:5433 (data in ./.data/pg)
 *   npm run db:local:stop    # stop it
 *
 * We drive `pg_ctl` directly because on Windows `pg_ctl` drops administrator privileges
 * (PostgreSQL refuses to run as an elevated user).
 */
import EmbeddedPostgres from "embedded-postgres";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import postgres from "postgres";

const dir = path.resolve(".data/pg");
const port = Number(process.env.LOCAL_PG_PORT ?? 5433);
const platformPkg =
  process.platform === "win32"
    ? "windows-x64"
    : process.platform === "darwin"
      ? process.arch === "arm64"
        ? "darwin-arm64"
        : "darwin-x64"
      : process.arch === "arm64"
        ? "linux-arm64"
        : "linux-x64";
const binDir = path.resolve("node_modules/@embedded-postgres", platformPkg, "native/bin");
const pgCtl = path.join(binDir, process.platform === "win32" ? "pg_ctl.exe" : "pg_ctl");

function ctl(args: string[]) {
  return spawnSync(pgCtl, args, { stdio: "inherit" });
}

async function start() {
  if (!fs.existsSync(path.join(dir, "PG_VERSION"))) {
    fs.mkdirSync(path.dirname(dir), { recursive: true });
    const pg = new EmbeddedPostgres({
      databaseDir: dir,
      user: "postgres",
      password: "postgres",
      port,
      persistent: true,
      autoRehydrateSymlinks: true,
      onLog: () => {},
    });
    await pg.initialise();
  }
  const status = spawnSync(pgCtl, ["-D", dir, "status"]);
  if (status.status !== 0) {
    const r = spawnSync(pgCtl, ["-D", dir, "-o", `-p ${port} -c listen_addresses=127.0.0.1`, "-l", path.join(dir, "..", "pg.log"), "-w", "start"], { stdio: "ignore" });
    if (r.status !== 0) throw new Error("pg_ctl start failed — see .data/pg.log");
  }
  const sql = postgres({ host: "127.0.0.1", port, user: "postgres", password: "postgres", database: "postgres", onnotice: () => {} });
  const rows = await sql`select 1 from pg_database where datname = 'nwglobal'`;
  if (rows.length === 0) await sql.unsafe("create database nwglobal encoding 'UTF8' template template0 lc_collate 'C' lc_ctype 'C'");
  await sql.end();
  console.log(`\n✔ Local PostgreSQL running: postgres://postgres:postgres@127.0.0.1:${port}/nwglobal`);
  console.log("  Stop it with: npm run db:local:stop\n");
}

const cmd = process.argv[2] ?? "start";
if (cmd === "stop") {
  ctl(["-D", dir, "-m", "fast", "stop"]);
} else {
  start().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
}
