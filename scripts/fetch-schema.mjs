// Downloads TMDB's official OpenAPI schema into schema/tmdb-api.json (npm run codegen:schema).
// Only when the schema needs updating: the types in src/lib/tmdb/schema.d.ts are generated from the saved copy.
import { writeFile } from "node:fs/promises";

const url = "https://developer.themoviedb.org/openapi/tmdb-api.json";
const response = await fetch(url);
if (!response.ok) {
  console.error(`Schema non scaricato: ${response.status} da ${url}`);
  process.exit(1);
}
const schema = await response.json();
await writeFile(new URL("../schema/tmdb-api.json", import.meta.url), JSON.stringify(schema));
console.log(`Schema salvato: ${Object.keys(schema.paths).length} percorsi.`);
