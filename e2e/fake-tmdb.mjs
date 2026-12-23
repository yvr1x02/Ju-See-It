// A fake TMDB for the end-to-end tests: no request reaches the real TMDB.
// Only the endpoints the app uses, with invented films, people and platforms. Started by playwright.config.ts.
import { createServer } from "node:http";

const port = Number(process.env.FAKE_TMDB_PORT ?? 3998);
const token = process.env.E2E_TMDB_TOKEN;

const genreNames = {
  "it-IT": ["Azione", "Commedia", "Dramma", "Fantascienza"],
  "en-US": ["Action", "Comedy", "Drama", "Science Fiction"],
  "pl-PL": ["Akcja", "Komedia", "Dramat", "Sci-Fi"],
  "es-ES": ["Acción", "Comedia", "Drama", "Ciencia ficción"],
};

// Platforms: ids are TMDB's real ones, the rest is invented.
const platforms = {
  8: { provider_id: 8, provider_name: "Netflix", logo_path: null, display_priorities: { IT: 1, PL: 1, ES: 1, US: 1 } },
  119: { provider_id: 119, provider_name: "Amazon Prime Video", logo_path: null, display_priorities: { IT: 2, PL: 2, ES: 2, US: 2 } },
  337: { provider_id: 337, provider_name: "Disney Plus", logo_path: null, display_priorities: { IT: 3, PL: 3, ES: 3, US: 3 } },
  2: { provider_id: 2, provider_name: "Apple TV", logo_path: null, display_priorities: { IT: 4, PL: 4, ES: 4, US: 4 } },
  35: { provider_id: 35, provider_name: "Rakuten TV", logo_path: null, display_priorities: { IT: 5, PL: 5, ES: 5, US: 5 } },
};
const offer = (...ids) => ids.map((id) => ({ ...platforms[id], display_priority: platforms[id].display_priorities.IT }));

const people = {
  201: {
    id: 201,
    name: "Marta Valli",
    known_for_department: "Directing",
    birthday: "1971-03-14",
    deathday: null,
    place_of_birth: "Trieste, Italia",
    biography: { "it-IT": "Regista e sceneggiatrice triestina.", "en-US": "Director and screenwriter from Trieste." },
  },
  202: {
    id: 202,
    name: "Tomás Ruiz",
    known_for_department: "Acting",
    birthday: "1980-11-02",
    deathday: null,
    place_of_birth: "Sevilla, España",
    biography: { "en-US": "Spanish actor." },
  },
  203: {
    id: 203,
    name: "Ada Brenner",
    gender: 1,
    known_for_department: "Directing",
    birthday: "1950-01-20",
    deathday: "2019-06-30",
    place_of_birth: null,
    biography: {},
  },
};

const daysFromNow = (days) => new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

const movies = {
  101: {
    id: 101,
    collection: 901,
    title: { "it-IT": "La stella del mattino", "en-US": "The Morning Star" },
    original_title: "La stella del mattino",
    overview: { "it-IT": "Una cartografa rientra a Trieste dopo vent'anni.", "en-US": "A mapmaker returns to Trieste after twenty years." },
    release_date: "2021-04-09",
    runtime: 118,
    genres: [3],
    vote_average: 7.6,
    vote_count: 1840,
    directors: [201],
    cast: [[202, "Luca"]],
    // In Italian cinemas since 20 days ago: "Ora al cinema" and the showtimes.
    release_dates: {
      IT: [
        { type: 3, certification: "T", release_date: `${daysFromNow(-20)}T00:00:00.000Z` },
        // In streaming in two days: the digital release on the Uscite page.
        { type: 4, certification: "T", release_date: `${daysFromNow(2)}T00:00:00.000Z` },
      ],
    },
    providers: {
      IT: { flatrate: offer(337, 8), rent: offer(2), buy: offer(2) },
      PL: { flatrate: offer(119) },
    },
    videos: [{ site: "YouTube", key: "fake-trailer", type: "Trailer", official: true, iso_639_1: "it" }],
    recommendations: [103],
  },
  102: {
    id: 102,
    title: { "it-IT": "Il giardino di sale", "en-US": "The Salt Garden" },
    original_title: "Il giardino di sale",
    overview: { "it-IT": "Due sorelle ereditano una salina.", "en-US": "Two sisters inherit a salt pan." },
    release_date: "2099-03-01",
    runtime: 95,
    genres: [3],
    vote_average: 0,
    vote_count: 0,
    directors: [201],
    cast: [],
    release_dates: { IT: [{ type: 3, certification: "", release_date: "2099-03-01T00:00:00.000Z" }] },
    providers: {},
    videos: [],
    recommendations: [],
  },
  103: {
    id: 103,
    collection: 901,
    title: { "it-IT": "Notte d'ottobre", "en-US": "October Night" },
    original_title: "October Night",
    overview: { "en-US": "A night train, a missing letter." },
    release_date: "1994-10-21",
    runtime: 101,
    genres: [1, 4],
    vote_average: 8.1,
    vote_count: 950,
    directors: [203],
    cast: [[202, "Il capotreno"]],
    release_dates: { US: [{ type: 3, certification: "R", release_date: "1994-10-21T00:00:00.000Z" }] },
    providers: { IT: { flatrate: offer(8), free: offer(35) } },
    videos: [{ site: "YouTube", key: "fake-october", type: "Trailer", official: true, iso_639_1: "en" }],
    recommendations: [101],
  },
};

// A film that comes out in two days, whenever the tests run: "In uscita questa settimana".
const inTwoDays = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
movies[104] = {
  id: 104,
  title: { "it-IT": "Il faro di vetro", "en-US": "The Glass Lighthouse" },
  original_title: "Il faro di vetro",
  overview: { "it-IT": "Un guardiano del faro e un'estate senza vento.", "en-US": "A lighthouse keeper and a windless summer." },
  release_date: inTwoDays,
  runtime: 104,
  genres: [3],
  vote_average: 0,
  vote_count: 0,
  directors: [203],
  cast: [],
  release_dates: { IT: [{ type: 3, certification: "", release_date: `${inTwoDays}T00:00:00.000Z` }] },
  providers: {},
  videos: [],
  recommendations: [],
};
movies[105] = {
  id: 105,
  title: { "it-IT": "Tutti a tavola", "en-US": "Everyone to the Table" },
  original_title: "Tutti a tavola",
  overview: { "it-IT": "Una cena di famiglia che va storta.", "en-US": "A family dinner that goes wrong." },
  // New on streaming in Italy: a digital release 10 days ago.
  release_date: daysFromNow(-10),
  runtime: 88,
  genres: [2],
  vote_average: 6.4,
  vote_count: 400,
  directors: [203],
  // A director who appears as herself: TMDB writes "Self".
  cast: [[203, "Self"]],
  release_dates: { IT: [{ type: 4, certification: "", release_date: `${daysFromNow(-10)}T00:00:00.000Z` }] },
  providers: {},
  videos: [],
  recommendations: [],
};
const popularity = { 101: 80, 102: 5, 103: 60, 104: 30, 105: 20 };

// Keywords: "psychological thriller" makes Notte d'ottobre psychological (search, Stasera); the rest is noise
// that the app must drop.
// One saga ("collection" in TMDB), with two of the films above.
const collections = {
  901: { name: { "it-IT": "La saga della notte", "en-US": "The Night Saga" }, parts: [101, 103] },
};

const keywords = {
  101: [
    { id: 818, name: "based on novel or book" },
    { id: 9001, name: "homecoming" },
    { id: 4, name: "trieste, italy" },
  ],
  103: [
    { id: 9001, name: "homecoming" },
    { id: 9003, name: "night train" },
    { id: 9010, name: "psychological thriller" },
  ],
  104: [{ id: 9001, name: "homecoming" }],
};

// Only "Il giardino di sale" has pictures (for the full-screen viewer): the tests answer image.tmdb.org themselves.
const images = { 102: { poster: "/e2e-poster.png", backdrop: "/e2e-backdrop.png" } };

const titleOf = (movie, language) => movie.title[language] ?? movie.title["en-US"];

function movieSummary(movie, language) {
  return {
    id: movie.id,
    title: titleOf(movie, language),
    original_title: movie.original_title,
    poster_path: images[movie.id]?.poster ?? null,
    release_date: movie.release_date,
    vote_average: movie.vote_average,
    popularity: popularity[movie.id] ?? 1,
    backdrop_path: images[movie.id]?.backdrop ?? null,
    overview: movie.overview[language] ?? "",
    genre_ids: movie.genres,
    adult: false,
  };
}

function personSummary(person) {
  return { id: person.id, name: person.name, gender: person.gender ?? 0, profile_path: null, known_for_department: person.known_for_department, adult: false };
}

const page = (results) => ({ page: 1, results, total_pages: 1, total_results: results.length });
const matches = (text, query) => text.toLowerCase().includes(query.trim().toLowerCase());

function send(response, status, body) {
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify(body));
}

function notFound(response) {
  return send(response, 404, { status_code: 34, status_message: "The resource you requested could not be found." });
}

// A film's cast and directors, as /credits and append_to_response=credits give them.
function movieCredits(movie) {
  return {
    cast: movie.cast.map(([personId, character]) => ({ id: personId, name: people[personId].name, gender: people[personId].gender ?? 0, character, profile_path: null })),
    crew: movie.directors.map((personId) => ({ id: personId, name: people[personId].name, job: "Director", profile_path: null })),
  };
}

function discover(params, language) {
  const cast = Number(params.get("with_cast")) || null;
  const crew = Number(params.get("with_crew")) || null;
  const genres = (params.get("with_genres") ?? "").split("|").map(Number).filter(Boolean);
  const wantedKeywords = (params.get("with_keywords") ?? "").split("|").map(Number).filter(Boolean);
  const maxRuntime = Number(params.get("with_runtime.lte")) || null;
  const from = params.get("primary_release_date.gte") ?? params.get("release_date.gte");
  const to = params.get("primary_release_date.lte") ?? params.get("release_date.lte");
  const wanted = params.get("with_watch_providers")?.split("|").map(Number) ?? [];
  const region = params.get("watch_region") ?? "";
  // With release types, TMDB matches the dates of those releases in the country ("region"), not the film's first date.
  const types = (params.get("with_release_type") ?? "").split("|").map(Number).filter(Boolean);
  const releaseRegion = params.get("region") ?? "";
  const inRange = (date) => (!from || date >= from) && (!to || date <= to);
  const released = (movie) =>
    types.length && releaseRegion
      ? (movie.release_dates[releaseRegion] ?? []).some((item) => types.includes(item.type) && inRange(item.release_date.slice(0, 10)))
      : inRange(movie.release_date);
  return Object.values(movies)
    .filter((movie) => !cast || movie.cast.some(([id]) => id === cast))
    .filter((movie) => !crew || movie.directors.includes(crew))
    .filter((movie) => !genres.length || movie.genres.some((id) => genres.includes(id)))
    .filter((movie) => !wantedKeywords.length || (keywords[movie.id] ?? []).some((item) => wantedKeywords.includes(item.id)))
    .filter((movie) => !maxRuntime || movie.runtime <= maxRuntime)
    .filter(released)
    .filter((movie) => !wanted.length || (movie.providers[region]?.flatrate ?? []).some((p) => wanted.includes(p.provider_id)))
    .map((movie) => movieSummary(movie, language));
}

function credits(person, language) {
  const cast = [];
  const crew = [];
  for (const movie of Object.values(movies)) {
    for (const [id, character] of movie.cast) if (id === person.id) cast.push({ ...movieSummary(movie, language), character });
    if (movie.directors.includes(person.id)) crew.push({ ...movieSummary(movie, language), job: "Director", department: "Directing" });
  }
  // A second crew job for the same director: the app must keep only "Director".
  if (person.id === 201) crew.push({ ...movieSummary(movies[103], language), job: "Writer", department: "Writing" });
  return { id: person.id, cast, crew };
}

// Accounts: every login gets a fresh copy of Julia's list, so tests running in parallel don't share it.
const requestTokens = new Set();
const sessions = new Map();
const demoListId = "7001";

// Each login gets its own copy, so tests that change the account don't disturb each other.
// "Halloween" is one of Julia's own lists (Liste), with "Notte d'ottobre" in it.
function newAccountState(account) {
  return { account, watchlist: [102, 101], rated: new Map([[103, 8]]), favorites: [103], lists: new Map([[nextListId++, { name: "Halloween", items: [103] }]]) };
}
// Julia is the usual account; "Log in as Marco" logs in a second person, for the shared lists. Every login
// gets its own account id, so tests running in parallel don't meet in the same shared lists.
let nextAccountId = 4242;
const marcoTokens = new Set();
let nextListId = 8001;

const randomHex = (length) => Array.from({ length }, () => Math.floor(Math.random() * 16).toString(16)).join("");

async function readJson(request) {
  let raw = "";
  for await (const chunk of request) raw += chunk;
  try {
    return JSON.parse(raw || "{}");
  } catch {
    return {};
  }
}

// TMDB's own approval page, reduced to its links.
function authenticatePage(url, response) {
  const token = decodeURIComponent(url.pathname.split("/").pop() ?? "");
  const back = url.searchParams.get("redirect_to") ?? "";
  const join = back.includes("?") ? "&" : "?";
  const approve = `${back}${join}request_token=${encodeURIComponent(token)}&approved=true`;
  const deny = `${back}${join}request_token=${encodeURIComponent(token)}&denied=true`;
  const asMarco = `/authenticate-as-marco?${new URLSearchParams({ token, next: approve })}`;
  response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  response.end(
    `<!doctype html><html lang="en"><title>Fake TMDB</title><main><h1>Fake TMDB</h1><a href="${approve}">Approve</a> <a href="${asMarco.replaceAll("&", "&amp;")}">Log in as Marco</a> <a href="${deny}">Deny</a></main></html>`,
  );
}

// Marks the token as Marco's, then goes on like "Approve".
function approveAsMarco(url, response) {
  marcoTokens.add(url.searchParams.get("token") ?? "");
  response.writeHead(302, { Location: url.searchParams.get("next") ?? "/" });
  response.end();
}

const unauthorized = { status: 401, body: { success: false, status_code: 3, status_message: "Authentication failed: You do not have permissions to access the service." } };
const success = { status: 201, body: { success: true, status_code: 1, status_message: "Success." } };

function accountRoute(request, url, body) {
  const path = url.pathname;
  const language = url.searchParams.get("language") ?? "en-US";
  if (path === "/3/authentication/token/new" && request.method === "GET") {
    const token = `tok${randomHex(37)}`;
    requestTokens.add(token);
    return { status: 200, body: { success: true, expires_at: "2099-01-01 00:00:00 UTC", request_token: token } };
  }
  if (path === "/3/authentication/session/new" && request.method === "POST") {
    if (!requestTokens.delete(body.request_token)) return unauthorized;
    const sessionId = randomHex(40);
    const marco = marcoTokens.delete(body.request_token);
    sessions.set(sessionId, newAccountState({ id: nextAccountId++, ...(marco ? { name: "Marco", username: "marco" } : { name: "Julia", username: "julia" }) }));
    return { status: 200, body: { success: true, session_id: sessionId } };
  }
  if (path === "/3/authentication/session" && request.method === "DELETE") {
    sessions.delete(body.session_id);
    return { status: 200, body: { success: true } };
  }

  const isAccountPath =
    /^\/3\/account\/\d+/.test(path) ||
    /^\/3\/movie\/\d+\/(account_states|rating)$/.test(path) ||
    // The user's own lists; the demo list is read without a session, in route().
    (/^\/3\/list(\/|$)/.test(path) && url.searchParams.has("session_id"));
  if (!isAccountPath) return null;
  const state = sessions.get(url.searchParams.get("session_id") ?? "");
  if (!state) return unauthorized;

  let match = path.match(/^\/3\/account\/\d+$/);
  if (match) return { status: 200, body: { ...state.account, iso_639_1: "it", iso_3166_1: "IT" } };

  if (/^\/3\/account\/\d+\/lists$/.test(path)) {
    return { status: 200, body: page([...state.lists].map(([id, list]) => ({ id, name: list.name, item_count: list.items.length, list_type: "movie", iso_639_1: "it" }))) };
  }
  if (path === "/3/list" && request.method === "POST") {
    if (!body.name) return { status: 422, body: { status_code: 5 } };
    const id = nextListId++;
    state.lists.set(id, { name: body.name, items: [] });
    return { status: 201, body: { success: true, status_code: 1, list_id: id } };
  }
  match = path.match(/^\/3\/list\/(\d+)(\/(add_item|remove_item|item_status))?$/);
  if (match) {
    const list = state.lists.get(Number(match[1]));
    if (!list) return { status: 404, body: { status_code: 34 } };
    if (match[3] === "item_status") return { status: 200, body: { id: Number(match[1]), item_present: list.items.includes(Number(url.searchParams.get("movie_id"))) } };
    if (match[3]) {
      list.items = list.items.filter((id) => id !== body.media_id);
      if (match[3] === "add_item") list.items.unshift(body.media_id);
      return { status: 201, body: { status_code: 12 } };
    }
    if (request.method === "DELETE") {
      state.lists.delete(Number(match[1]));
      // As on TMDB: the list is gone, but the answer says 500 (status_code 11).
      return { status: 500, body: { success: false, status_code: 11, status_message: "Internal error: Something went wrong, contact TMDb." } };
    }
    return {
      status: 200,
      body: { id: match[1], name: list.name, description: "", item_count: list.items.length, items: list.items.map((id) => ({ ...movieSummary(movies[id], language), media_type: "movie" })) },
    };
  }

  match = path.match(/^\/3\/account\/\d+\/(watchlist|rated|favorite)\/movies$/);
  if (match) {
    const ids = match[1] === "watchlist" ? [...state.watchlist] : match[1] === "favorite" ? [...state.favorites] : [...state.rated.keys()];
    // The lists are kept newest first, as TMDB gives them with created_at.desc.
    if (url.searchParams.get("sort_by") === "created_at.asc") ids.reverse();
    return {
      status: 200,
      body: page(ids.map((id) => ({ ...movieSummary(movies[id], language), ...(match[1] === "rated" ? { rating: state.rated.get(id) } : {}) }))),
    };
  }
  match = path.match(/^\/3\/account\/\d+\/(watchlist|favorite)$/);
  if (match && request.method === "POST") {
    const key = match[1] === "watchlist" ? "watchlist" : "favorites";
    const flag = match[1] === "watchlist" ? body.watchlist : body.favorite;
    state[key] = state[key].filter((id) => id !== body.media_id);
    if (flag) state[key].unshift(body.media_id);
    return success;
  }
  match = path.match(/^\/3\/movie\/(\d+)\/(account_states|rating)$/);
  if (match) {
    const id = Number(match[1]);
    if (!movies[id]) return { status: 404, body: { status_code: 34 } };
    if (match[2] === "account_states") {
      const rating = state.rated.get(id);
      return { status: 200, body: { id, watchlist: state.watchlist.includes(id), favorite: state.favorites.includes(id), rated: rating ? { value: rating } : false } };
    }
    if (request.method === "POST") {
      state.rated.delete(id);
      state.rated = new Map([[id, body.value], ...state.rated]);
      return success;
    }
    if (request.method === "DELETE") {
      state.rated.delete(id);
      return { status: 200, body: { success: true, status_code: 13 } };
    }
  }
  return null;
}

function route(url) {
  const params = url.searchParams;
  const language = params.get("language") ?? "en-US";
  const path = url.pathname;

  // TMDB's keyword search by name: only the invented keywords above.
  if (path === "/3/search/keyword") {
    const query = (params.get("query") ?? "").toLowerCase();
    const all = Object.values(keywords).flat();
    const found = [...new Map(all.filter((item) => item.name.includes(query)).map((item) => [item.id, item])).values()];
    return page(found);
  }
  if (path === "/3/genre/movie/list") {
    const names = genreNames[language] ?? genreNames["en-US"];
    return { genres: names.map((name, index) => ({ id: index + 1, name })) };
  }
  if (path === "/3/search/multi") {
    const query = params.get("query") ?? "";
    return page([
      ...Object.values(movies)
        .filter((movie) => matches(titleOf(movie, language), query) || matches(movie.original_title, query))
        .map((movie) => ({ ...movieSummary(movie, language), media_type: "movie" })),
      ...Object.values(people)
        .filter((person) => matches(person.name, query))
        .map((person) => ({ ...personSummary(person), media_type: "person" })),
      // Series are in TMDB's answer: the app leaves them out.
      ...(matches("Stella polare", query) ? [{ id: 900, name: "Stella polare", media_type: "tv" }] : []),
    ]);
  }
  if (path === "/3/search/person") {
    const query = params.get("query") ?? "";
    return page(Object.values(people).filter((person) => matches(person.name, query)).map(personSummary));
  }
  // One page is enough for the invented films: later pages are empty, as past the end on TMDB.
  if (path === "/3/discover/movie") return page(Number(params.get("page") ?? 1) > 1 ? [] : discover(params, language));
  if (path === "/3/movie/now_playing") return page([101, 103].map((id) => movieSummary(movies[id], language)));
  if (path === "/3/trending/movie/week") return page([103, 101, 102].map((id) => movieSummary(movies[id], language)));
  if (path === `/3/list/${demoListId}`) {
    return { id: demoListId, name: "Classici per cominciare", item_count: 2, items: [103, 101].map((id) => ({ ...movieSummary(movies[id], language), media_type: "movie" })) };
  }
  if (path === "/3/watch/providers/movie") return { results: Object.values(platforms) };
  if (path === "/3/watch/providers/regions") {
    return {
      results: [
        { iso_3166_1: "IT", english_name: "Italy", native_name: "Italia" },
        { iso_3166_1: "PL", english_name: "Poland", native_name: "Polonia" },
        { iso_3166_1: "ES", english_name: "Spain", native_name: "Spagna" },
        { iso_3166_1: "US", english_name: "United States of America", native_name: "Stati Uniti" },
      ],
    };
  }

  let match = path.match(/^\/3\/movie\/(\d+)(\/[a-z_/]+)?$/);
  if (match) {
    const movie = movies[match[1]];
    if (!movie) return null;
    const id = movie.id;
    switch (match[2] ?? "") {
      case "":
        return {
          ...movieSummary(movie, language),
          overview: movie.overview[language] ?? "",
          tagline: "",
          backdrop_path: images[id]?.backdrop ?? null,
          runtime: movie.runtime,
          ...((params.get("append_to_response") ?? "").split(",").includes("keywords") ? { keywords: { keywords: keywords[id] ?? [] } } : {}),
          ...((params.get("append_to_response") ?? "").split(",").includes("credits") ? { credits: movieCredits(movie) } : {}),
          vote_count: movie.vote_count,
          genres: movie.genres.map((genreId) => ({ id: genreId, name: (genreNames[language] ?? genreNames["en-US"])[genreId - 1] })),
          belongs_to_collection: movie.collection ? { id: movie.collection, name: collections[movie.collection].name[language] ?? collections[movie.collection].name["en-US"] } : null,
        };
      case "/credits":
        return { id, ...movieCredits(movie) };
      case "/keywords":
        return { id, keywords: keywords[id] ?? [] };
      case "/videos":
        // Like TMDB: only the videos in the asked language.
        return { id, results: movie.videos.filter((video) => video.iso_639_1 === language.slice(0, 2)) };
      case "/release_dates":
        return { id, results: Object.entries(movie.release_dates).map(([iso_3166_1, release_dates]) => ({ iso_3166_1, release_dates })) };
      case "/watch/providers":
        return {
          id,
          results: Object.fromEntries(
            Object.entries(movie.providers).map(([country, offers]) => [country, { link: `https://www.themoviedb.org/movie/${id}/watch?locale=${country}`, ...offers }]),
          ),
        };
      case "/recommendations":
        return page(movie.recommendations.map((other) => movieSummary(movies[other], language)));
      default:
        return null;
    }
  }

  match = path.match(/^\/3\/collection\/(\d+)$/);
  if (match) {
    const collection = collections[match[1]];
    if (!collection) return null;
    // TMDB's order is not always the release order: the newer film comes first here on purpose.
    return { id: Number(match[1]), name: collection.name[language] ?? collection.name["en-US"], parts: collection.parts.map((id) => movieSummary(movies[id], language)) };
  }

  match = path.match(/^\/3\/person\/(\d+)(\/movie_credits)?$/);
  if (match) {
    const person = people[match[1]];
    if (!person) return null;
    if (match[2]) return credits(person, language);
    return { ...personSummary(person), biography: person.biography[language] ?? "", birthday: person.birthday, deathday: person.deathday, place_of_birth: person.place_of_birth };
  }
  return null;
}

createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", `http://localhost:${port}`);
  if (url.pathname === "/") return send(response, 200, { ok: true });
  if (url.pathname.startsWith("/authenticate/")) return authenticatePage(url, response);
  if (url.pathname === "/authenticate-as-marco") return approveAsMarco(url, response);
  if (request.headers.authorization !== `Bearer ${token}`) {
    return send(response, 401, { status_code: 7, status_message: "Invalid API key" });
  }
  // A query that triggers TMDB's rate limit, to test how the app handles 429.
  if (url.searchParams.get("query") === "troppe richieste") {
    response.writeHead(429, { "Content-Type": "application/json", "Retry-After": "7" });
    return response.end(JSON.stringify({ status_code: 25, status_message: "Your request count is over the allowed limit." }));
  }
  const account = accountRoute(request, url, request.method === "GET" ? {} : await readJson(request));
  if (account) return send(response, account.status, account.body);
  const body = route(url);
  return body ? send(response, 200, body) : notFound(response);
}).listen(port);
