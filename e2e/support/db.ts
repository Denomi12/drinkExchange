import pg from "pg";
import { DATABASE_URL } from "./env";

const APP_TABLES =
  '"order_items", "orders", "price_history", "drinks", "users", "session"';
const SNAPSHOT_TABLES = ["users", "drinks"] as const;

async function withClient<T>(
  fn: (client: pg.Client) => Promise<T>,
): Promise<T> {
  const client = new pg.Client({ connectionString: DATABASE_URL });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}

export const truncateAll = () =>
  withClient((c) => c.query(`TRUNCATE ${APP_TABLES} CASCADE`));

export const query = (sql: string, params: unknown[] = []) =>
  withClient((c) => c.query(sql, params));

export const saveSnapshot = () =>
  withClient(async (c) => {
    await c.query("DROP SCHEMA IF EXISTS e2e_snapshot CASCADE");
    await c.query("CREATE SCHEMA e2e_snapshot");
    for (const table of SNAPSHOT_TABLES) {
      await c.query(
        `CREATE TABLE e2e_snapshot."${table}" AS TABLE public."${table}"`,
      );
    }
  });

export const resetDb = () =>
  withClient(async (c) => {
    await c.query("BEGIN");
    await c.query(`TRUNCATE ${APP_TABLES} CASCADE`);
    for (const table of SNAPSHOT_TABLES) {
      await c.query(
        `INSERT INTO public."${table}" SELECT * FROM e2e_snapshot."${table}"`,
      );
    }
    await c.query("UPDATE drinks SET price_updated_at = now()");
    await c.query("COMMIT");
  });
