// A fake TMDB for the end-to-end tests: no request reaches the real TMDB.
// Only the endpoints the app uses, with invented data. Started by playwright.config.ts.
import { createServer } from "node:http";

const port = Number(process.env.FAKE_TMDB_PORT ?? 3998);
const token = process.env.E2E_TMDB_TOKEN;

const genreNames = {
  "it-IT": ["Azione", "Commedia", "Dramma", "Fantascienza"],
  "en-US": ["Action", "Comedy", "Drama", "Science Fiction"],
  "pl-PL": ["Akcja", "Komedia", "Dramat", "Sci-Fi"],
  "es-ES": ["Acción", "Comedia", "Drama", "Ciencia ficción"],
};

function send(response, status, body) {
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify(body));
}

createServer((request, response) => {
  const url = new URL(request.url ?? "/", `http://localhost:${port}`);
  if (url.pathname === "/") return send(response, 200, { ok: true });
  if (request.headers.authorization !== `Bearer ${token}`) {
    return send(response, 401, { status_code: 7, status_message: "Invalid API key" });
  }
  if (url.pathname === "/3/genre/movie/list") {
    const names = genreNames[url.searchParams.get("language") ?? ""] ?? genreNames["en-US"];
    return send(response, 200, { genres: names.map((name, index) => ({ id: index + 1, name })) });
  }
  return send(response, 404, { status_code: 34, status_message: "Not found" });
}).listen(port);
