// A fake Streaming Availability API for the end-to-end tests (ADR-0006): no request reaches the real one.
// Only /shows/movie/{tmdbId}?country=it, with invented dates relative to today. Started by playwright.config.ts.
import { createServer } from "node:http";

const port = Number(process.env.FAKE_STREAMING_PORT ?? 3996);
const key = process.env.E2E_STREAMING_KEY;

const day = 24 * 60 * 60;
const today = () => Math.floor(Date.now() / 1000 / day) * day;
const service = (id, name) => ({ id, name, homePage: `https://${id}.example`, themeColorCode: "#000000", imageSet: {} });
const option = (id, name, extra) => ({
  service: service(id, name),
  type: "subscription",
  link: `https://${id}.example/watch`,
  audios: [],
  subtitles: [],
  expiresSoon: false,
  availableSince: today() - 400 * day,
  ...extra,
});

// TMDB id → the film's options in Italy. Computed at each request, so the dates follow the day of the test.
const films = {
  // "La stella del mattino" leaves Disney+ in five days.
  101: () => [option("disney", "Disney+", { expiresOn: today() + 5 * day, expiresSoon: true })],
  // "Il giardino di sale" arrived on Netflix three days ago.
  102: () => [option("netflix", "Netflix", { availableSince: today() - 3 * day })],
};

createServer((request, response) => {
  const url = new URL(request.url ?? "/", `http://localhost:${port}`);
  const send = (status, body) => {
    response.writeHead(status, { "Content-Type": "application/json" });
    response.end(JSON.stringify(body));
  };
  if (url.pathname === "/") return send(200, { ok: true });
  if (request.headers["x-api-key"] !== key) return send(401, { message: "Invalid API key" });
  const match = url.pathname.match(/^\/shows\/movie\/(\d+)$/);
  const film = match && films[match[1]];
  if (!film) return send(404, { message: "Show not found" });
  const country = url.searchParams.get("country");
  send(200, { itemType: "show", showType: "movie", id: match[1], tmdbId: `movie/${match[1]}`, streamingOptions: country === "it" ? { it: film() } : {} });
}).listen(port);
