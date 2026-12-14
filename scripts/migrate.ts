import { migrate } from "drizzle-orm/postgres-js/migrator";
import { connect } from "./lib/db";

const { sql, db } = connect();
migrate(db, { migrationsFolder: "./drizzle" })
  .then(() => console.log("✔ Migrations applied"))
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => sql.end());
