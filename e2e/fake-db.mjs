// A Postgres for the end-to-end tests, in memory: PGlite behind a socket, so the app connects to it with
// DATABASE_URL exactly as it does to Neon. Empty at every start; the app makes the tables. PGlite takes one
// connection at a time (its multiplexer mixes up queries running together), so the app gets DATABASE_POOL_MAX=1.
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

const port = Number(process.env.FAKE_DB_PORT ?? 3997);
const db = await PGlite.create();
const server = new PGLiteSocketServer({ db, port, host: "127.0.0.1", maxConnections: 1 });
await server.start();
console.log(`Fake database on postgres://postgres:postgres@127.0.0.1:${port}/postgres`);

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, async () => {
    await server.stop();
    await db.close();
    process.exit(0);
  });
}
