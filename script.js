/*
 * Movies and shows agenda Scriptable widget for iOS/iPadOS
 * An iPhone and iPad home screen widget, built with Scriptable, that shows your Up Next and upcoming episodes and movies. 
 * It reads your watch history from MDBList and gets schedules, release dates and artwork from TMDB.
 * Visit for more: https://github.com/rahmansunbeam/ioswidget-for-movies-shows
 */

const TITLE = "Movies and shows agenda";
const POSTERS = true;

const MOVIES = [
  ["category", 10, "popular"],
  // popular, trending, anticipated, similar
  ["genre", 0, "Science Fiction"],
  // Action, Adventure, Animation, Comedy, Crime, Documentary, Drama, Family, Fantasy, History, Horror, Music, Mystery, Romance, Thriller, War, Western
  ["studio", 0, "A24"],
  // Marvel Studios, Pixar, Studio Ghibli, Lucasfilm Ltd., Blumhouse Productions, Searchlight Pictures, DC Studios, Legendary Pictures
  ["keyword", 0, "superhero"],
  // time travel, dystopia, anime, biography, based on novel or book, based on video game, sequel, remake
  ["language", 0, "Korean"],
  // Japanese, Hindi, Bengali, Tamil, French, Spanish, Mandarin, or a code like "ko"
  ["list", 0, "username/list-name"],
  // from the list's address on mdblist.com/lists/, e.g. linaspurinis/top-watched-movies-of-the-week
];
const SHOWS = [
  ["category", 0, "popular"],
  // popular, trending, anticipated, similar
  ["genre", 0, "Sci-Fi & Fantasy"],
  // Action & Adventure, Animation, Comedy, Crime, Documentary, Drama, Family, Kids, Mystery, Reality, War & Politics, Western
  ["studio", 0, "HBO"],
  // Apple Studios, Netflix, Amazon MGM Studios, FX Productions, Marvel Studios, Lucasfilm Ltd., BBC Studios
  ["keyword", 0, "miniseries"],
  // anime, based on novel or book, time travel, dystopia, true crime, sitcom
  ["language", 0, "Korean"],
  // Japanese, Hindi, Bengali, Tamil, French, Spanish, Mandarin, or a code like "ko"
  ["list", 0, "username/list-name"],
  // from the list's address on mdblist.com/lists/
];
const UPNEXT_MAX_LARGE = 2, UPNEXT_MAX_XL = 3, UPNEXT_MAX_FULL = 5, UPNEXT_MAX_LOCK = 2;
const HORIZON_DAYS = 91;
const COLORS = { show: "#0A84FF", movie: "#FF9F0A" };
const TAG_RED = "#FF453A", BASE = "#1C1C1E", CARD = "#2C2C2E";
const ROW_W = 340, ROW_H = 46, GAP = 6, HERO_H = Math.round(1.6 * ROW_H), HEAD = 24, PAD = 16, TOP = 20, RADIUS = 7;
const FOCUS = 0.38, PILL_H = 22, PILL_PAD = 6;
const MIN = 60e3, HOUR = 60 * MIN, DAY = 24 * HOUR;
const EMPTY = "Nothing to watch 😫";
const VIEWS = [
  ["A", "Up next, upcoming movies and shows", { mode: "both" }],
  ["B", "Upcoming movies and shows only", { mode: "upcoming" }],
  ["C", "Upcoming movies only", { mode: "upcoming", only: "movies" }],
  ["D", "Upcoming shows only", { mode: "upcoming", only: "shows" }],
  ["E", "Up next only", { mode: "upnext" }],
];

const fm = FileManager.local();
const DIR = fm.joinPath(fm.documentsDirectory(), "showcal");
const IMG = fm.joinPath(DIR, "img");
for (const d of [DIR, IMG]) if (!fm.fileExists(d)) fm.createDirectory(d, true);

const PILL_FILE = fm.joinPath(DIR, "pill-widths");
let pillWidths = {};
try { if (fm.fileExists(PILL_FILE)) pillWidths = JSON.parse(fm.readString(PILL_FILE)); } catch (e) {}
const pillCap = () => Math.ceil(Math.max(pillWidths.Tomorrow || 0, pillWidths["999+ left"] || 0));
const pillSize = t => {
  if (!pillWidths.Tomorrow) return 0;
  const cap = pillCap();
  return Math.max(Math.ceil(pillWidths["10 left"] || 0), Math.min(cap, Math.ceil(pillWidths[t] || cap))) + 2 * PILL_PAD;
};
const keyOf = n => Keychain.contains(`showcal.${n}`) ? Keychain.get(`showcal.${n}`) : "";
const readJSON = p => { try { return fm.fileExists(p) ? JSON.parse(fm.readString(p)) : null; } catch (e) { return null; } };
function clearCache() {
  fm.remove(DIR);
  fm.createDirectory(IMG, true);
  pillWidths = {};
  down.clear();
}

async function cached(k, maxAge, fn) {
  const p = fm.joinPath(DIR, k.replace(/\W/g, "_") + ".json"), c = readJSON(p);
  const spread = 0.75 + ([...k].reduce((a, ch) => a + ch.charCodeAt(0), 0) % 50) / 100;
  if (c && Date.now() - c.t < (typeof maxAge === "function" ? maxAge(c.data) : maxAge) * spread) return c.data;
  try {
    const data = await fn();
    fm.writeString(p, JSON.stringify({ t: Date.now(), data }));
    return data;
  } catch (e) {
    if (c && Date.now() - c.t < 14 * DAY) return c.data;
    throw e;
  }
}

const down = new Set();
async function fetchFrom(url, load) {
  const host = url.split("/")[2];
  if (down.has(host)) throw new Error(`${host} unreachable`);
  const r = new Request(url);
  r.timeoutInterval = 8;
  let d;
  try { d = await load(r); } catch (e) { down.add(host); throw e; }
  const code = (r.response || {}).statusCode || 0;
  if (code === 429 || code >= 500) down.add(host);
  if (code >= 400) throw new Error(`HTTP ${code}`);
  return d;
}
const getJSON = url => fetchFrom(url, r => { r.headers = { Accept: "application/json" }; return r.loadJSON(); });
const qs = o => Object.entries(o).map(([a, b]) => `${a}=${encodeURIComponent(b)}`).join("&");
const mdb = (path, p = {}) => getJSON(`https://api.mdblist.com${path}?${qs({ ...p, apikey: keyOf("mdblist") })}`);
const tmdb = (path, p = {}) => getJSON(`https://api.themoviedb.org/3${path}?${qs({ ...p, api_key: keyOf("tmdb") })}`);

async function pool(items, n, fn) {
  const out = []; let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) { const k = i++; try { out[k] = await fn(items[k]); } catch (e) { out[k] = null; } }
  }));
  return out;
}

function ids(x) {
  const i = x.ids || {};
  return { imdb: i.imdb || x.imdb_id || null, tmdb: i.tmdb || x.tmdb_id || null, tvdb: i.tvdb || x.tvdb_id || null };
}
const idKeys = i => ["imdb", "tvdb", "tmdb"].filter(k => i[k]).map(k => `${k}:${i[k]}`);
const item = (x, type) => ({ title: x.title || x.name, type, ...ids(x) });

async function loadHistory() {
  const h = await cached("history3", 30 * MIN, async () => {
    const shows = [], movies = [], watched = {};
    let cursor = null, first = null;
    for (let page = 0; page < 20; page++) {
      const d = await mdb("/sync/watched", cursor ? { limit: 1000, cursor } : { limit: 1000 });
      const head = JSON.stringify((d.episodes || [])[0] || null);
      if (page && head === first) break;
      first = first || head;
      for (const s of d.shows || []) shows.push(item(s.show, "show"));
      for (const m of d.movies || []) movies.push({ ...item(m.movie || m, "movie"), at: Date.parse(m.last_watched_at) || 0 });
      for (const it of d.episodes || []) {
        const ep = it.episode, ks = idKeys(ids(ep.show || {}));
        if (!ks.length) continue;
        const w = ks.map(k => watched[k]).find(Boolean) || { eps: [], at: 0 };
        ks.forEach(k => watched[k] = w);
        w.eps.push(ep.season * 1000 + ep.number);
        w.at = Math.max(w.at, Date.parse(it.last_watched_at) || 0);
      }
      if (!d.pagination || !d.pagination.has_more || !d.pagination.next_cursor) break;
      cursor = d.pagination.next_cursor;
    }
    const lists = [], alias = {}, index = new Map();
    for (const [k, w] of Object.entries(watched)) {
      if (!index.has(w)) { index.set(w, lists.length); lists.push(w); }
      alias[k] = index.get(w);
    }
    return { shows, movies, lists, alias };
  });
  return { ...h, watched: Object.fromEntries(Object.entries(h.alias).map(([k, i]) => [k, h.lists[i]])) };
}

async function loadTitles(history) {
  const all = [...history.shows];
  try {
    all.push(...await cached("watchlist", 30 * MIN, async () => {
      const d = await mdb("/watchlist/items", { limit: 1000 });
      return [...(d.shows || []).map(x => item(x, "show")), ...(d.movies || []).map(x => item(x, "movie"))];
    }));
  } catch (e) { log(`watchlist: ${e}`); }
  const seen = new Set();
  return all.filter(it => {
    const ks = idKeys(it);
    if (!ks.length || ks.some(k => seen.has(k))) return false;
    ks.forEach(k => seen.add(k));
    return true;
  });
}

const upNextOrder = () => cached("upnext", 30 * MIN, async () => {
  const d = await mdb("/upnext", { limit: 100 });
  return (Array.isArray(d) ? d : d.shows || d.items || []).map(x => idKeys(ids(x.show || x)));
});

async function tmdbInfo(it) {
  return cached(`tmdb_${it.type}_${it.tmdb || it.imdb || it.tvdb}`, 7 * DAY, async () => {
    const kind = it.type === "movie" ? "movie" : "tv";
    let r = it.tmdb ? await tmdb(`/${kind}/${it.tmdb}`).catch(() => null) : null;
    if (!r && (it.imdb || it.tvdb)) {
      const f = await tmdb(`/find/${it.imdb || it.tvdb}`, { external_source: it.imdb ? "imdb_id" : "tvdb_id" });
      r = f[`${kind}_results`][0];
    }
    return { id: r.id, backdrop: r.backdrop_path, title: r.title || r.name };
  });
}

const ENDED = ["Ended", "Canceled"];
async function showData(it) {
  const info = await tmdbInfo({ ...it, type: "show" });
  return cached(`tmdb_tv2_${info.id}`, d => ENDED.includes(d.status) ? 7 * DAY : 8 * HOUR, async () => {
    const t = await tmdb(`/tv/${info.id}`);
    const seasons = (t.seasons || []).filter(x => x.season_number > 0 && x.episode_count > 0)
      .map(x => ({ n: x.season_number, c: x.episode_count })).sort((a, b) => a.n - b.n);
    const le = t.last_episode_to_air, nx = t.next_episode_to_air;
    let upcoming = [];
    if (nx) {
      const sea = await tmdb(`/tv/${info.id}/season/${nx.season_number}`);
      upcoming = (sea.episodes || []).filter(e => e.air_date && e.episode_number >= nx.episode_number)
        .map(e => ({ s: e.season_number, e: e.episode_number, at: localDay(e.air_date) }));
    }
    return { name: t.name, status: t.status, seasons, upcoming, last: le ? { s: le.season_number, e: le.episode_number } : null };
  });
}

function airedEps(sd) {
  const out = [], since = sd.upcoming.filter(e => e.at <= Date.now()).pop();
  const last = since && (!sd.last || code(since) > code(sd.last)) ? since : sd.last;
  if (!last) return out;
  for (const x of sd.seasons) {
    if (x.n > last.s) break;
    for (let e = 1; e <= (x.n === last.s ? last.e : x.c); e++) out.push({ s: x.n, e });
  }
  return out;
}

async function movieDates(id) {
  return cached(`tmdb_rd2_${id}`, DAY, async () => {
    const res = (await tmdb(`/movie/${id}/release_dates`)).results || [];
    const pick = types => {
      for (const cc of ["CA", "US", null]) {
        const d = (cc ? (res.find(r => r.iso_3166_1 === cc) || {}).release_dates || [] : res.flatMap(r => r.release_dates || []))
          .filter(x => types.includes(x.type)).map(x => ({ at: localDay(x.release_date), note: x.note || "" }))
          .sort((a, b) => a.at - b.at);
        if (d.length) return d.find(x => x.at >= startOfDay(Date.now())) || d[0];
      }
      return { at: null, note: "" };
    };
    const digital = pick([4]);
    return { Theatrical: pick([2, 3]).at, Digital: digital.at, where: digital.note.trim() };
  });
}

const localDay = iso => new Date(iso.slice(0, 10) + "T12:00:00").getTime();
const startOfDay = ms => new Date(ms).setHours(0, 0, 0, 0);
const daysFrom = (now, ms) => Math.round((startOfDay(ms) - startOfDay(now)) / DAY);
const inDays = d => d === 0 ? "Today" : d === 1 ? "Tomorrow" : `in ${d} d`;
const code = e => e.s * 1000 + e.e;
const pad = n => String(n).padStart(2, "0");
const SxE = e => `S${pad(e.s)}E${pad(e.e)}`;
function fmt(ms, pattern) {
  const df = new DateFormatter();
  df.locale = "en_CA";
  df.dateFormat = pattern;
  return df.string(new Date(ms)).toUpperCase().replace(/\./g, "");
}
const dayHead = k => ({ head: fmt(k, "EEEE d MMM"), color: k === startOfDay(Date.now()) ? Color.red() : null });

async function source(kind, type, value, today, until, history) {
  if (type === "category") [type, value] = [value, ""];
  const tv = kind === "tv", iso = ms => new Date(ms).toISOString().slice(0, 10);
  const lookup = fn => cached(`tmdb_lookup_${kind}_${type}_${value}`, 7 * DAY, fn);
  const list = r => (r.results || r || []).map(m => ({ id: m.id, title: m.title || m.name, pop: m.popularity || 0 }));
  const window = first => tv
    ? [{ [`${first ? "first_" : ""}air_date.gte`]: iso(today), [`${first ? "first_" : ""}air_date.lte`]: iso(until) }]
    : first ? [{ "primary_release_date.gte": iso(today), "primary_release_date.lte": iso(until) }]
      : ["2|3", "4"].map(t => ({ region: "CA", with_release_type: t, "release_date.gte": iso(today), "release_date.lte": iso(until) }));
  const discover = async (extra, first = false) => {
    const found = new Map();
    for (const p of window(first))
      for (const m of list(await tmdb(`/discover/${kind}`, { sort_by: "popularity.desc", ...p, ...extra }))) found.set(m.id, m);
    return [...found.values()].sort((a, b) => b.pop - a.pop);
  };
  return cached(`${kind}_${type}_${value || ""}_${HORIZON_DAYS}`, DAY, async () => {
    if (type === "popular") return discover({});
    if (type === "trending") return list(await tmdb(`/trending/${kind}/week`));
    if (type === "anticipated") return discover({}, true);
    if (type === "genre") return discover({ with_genres: await lookup(async () =>
      (await tmdb(`/genre/${kind}/list`)).genres.find(g => g.name.toLowerCase() === value.toLowerCase()).id) });
    if (type === "studio") return discover({ with_companies: await lookup(async () => (await tmdb("/search/company", { query: value })).results[0].id) });
    if (type === "keyword") return discover({ with_keywords: await lookup(async () => (await tmdb("/search/keyword", { query: value })).results[0].id) });
    if (type === "language") return discover({ with_original_language: await lookup(async () => (await tmdb("/configuration/languages"))
      .find(l => [l.english_name, l.iso_639_1].some(x => x.toLowerCase() === value.toLowerCase())).iso_639_1) }, !tv);
    if (type === "similar") {
      const seen = tv ? history.shows.map(s => ({ ...s, at: (idKeys(s).map(k => history.watched[k]).find(Boolean) || {}).at || 0 }))
        : history.movies;
      const found = new Map();
      for (const it of seen.slice().sort((a, b) => b.at - a.at).slice(0, 5)) {
        const info = await tmdbInfo(it).catch(() => null);
        if (info) for (const m of list(await tmdb(`/${kind}/${info.id}/recommendations`))) found.set(m.id, m);
      }
      return [...found.values()].sort((a, b) => b.pop - a.pop);
    }
    if (type === "list") {
      const d = await mdb(`/lists/${value}/items`, { limit: 1000 });
      const items = (tv ? d.shows : d.movies || (Array.isArray(d) ? d : [])) || [];
      return (await pool(items.map(x => item(x, tv ? "show" : "movie")), 4, async it => {
        const info = await tmdbInfo(it);
        return { id: info.id, title: info.title || it.title };
      })).filter(Boolean);
    }
    throw new Error(`unknown type ${type}`);
  });
}

async function collect() {
  const now = Date.now(), today = startOfDay(now), until = now + HORIZON_DAYS * DAY;
  const history = await loadHistory().catch(e => { log(`history: ${e}`); return { shows: [], movies: [], watched: {} }; });
  const titles = await loadTitles(history), watched = history.watched;
  const fill = async (kind, config, have, detail, take) => {
    for (const [type, n, value] of config) {
      if (!(n > 0)) continue;
      try {
        const cands = (await source(kind, type, value, today, until, history)).filter(c => !have.has(c.id)).slice(0, n * 3);
        const details = await pool(cands, 4, detail);
        let added = 0;
        cands.forEach((c, i) => {
          if (added < n && !have.has(c.id) && details[i] && take(c, details[i])) { have.add(c.id); added++; }
        });
      } catch (e) { log(`${kind} ${type}: ${e}`); }
    }
  };
  const shows = (await pool(titles.filter(t => t.type === "show"), 4, async it => ({ it, sd: await showData(it) }))).filter(Boolean);
  if (keyOf("tmdb") && SHOWS.some(([, n]) => n > 0)) {
    const it = c => ({ type: "show", tmdb: c.id, title: c.title });
    await fill("tv", SHOWS, new Set(await pool(shows, 4, async x => (await tmdbInfo({ ...x.it, type: "show" })).id)),
      c => showData(it(c)),
      (c, sd) => sd.upcoming.some(e => e.at >= today && e.at <= until) && shows.push({ it: it(c), sd }));
  }
  const upnext = [], episodes = [], upcoming = [];
  const rank = new Map();
  (await upNextOrder().catch(e => { log(`upnext: ${e}`); return []; }))
    .forEach((ks, i) => ks.forEach(k => rank.has(k) || rank.set(k, i)));
  const pos = it => idKeys(it).map(k => rank.get(k)).find(i => i != null);

  for (const { it, sd } of shows) {
    const w = idKeys(it).map(k => watched[k]).find(Boolean);
    const title = sd.name || it.title;
    if (w) {
      const seen = new Set(w.eps), last = Math.max(...w.eps);
      const aired = airedEps(sd), left = aired.filter(e => code(e) > last && !seen.has(code(e)));
      if (left.length) upnext.push({
        it, title, kind: "show", sub: SxE(left[0]), progress: 1 - left.length / aired.length,
        tag: left[0].e === 1 ? "Premiere" : "", right: left.length > 999 ? "999+ left" : `${left.length} left`,
      });
    }
    const lastSeason = (sd.seasons[sd.seasons.length - 1] || {}).n;
    for (const e of sd.upcoming) {
      if (e.at < today || e.at > until) continue;
      const count = (sd.seasons.find(x => x.n === e.s) || {}).c || 0;
      const tag = e.e === 1 ? (e.s === 1 ? "Brand new show" : "Premiere")
        : e.e === count && count > 1 ? (ENDED.includes(sd.status) && e.s === lastSeason ? "Series finale" : "Finale") : "";
      const progress = w && count ? Math.min(1, w.eps.filter(c => Math.floor(c / 1000) === e.s).length / count) : null;
      episodes.push({ it, title, kind: "show", at: e.at, sub: SxE(e), tag, ep: e, progress, right: inDays(daysFrom(now, e.at)) });
    }
  }

  const drops = new Map();
  for (const r of episodes) {
    const k = `${idKeys(r.it)[0]}|${startOfDay(r.at)}|${r.ep.s}`;
    drops.set(k, [...(drops.get(k) || []), r]);
  }
  for (const group of drops.values()) {
    group.sort((a, b) => a.ep.e - b.ep.e);
    const first = group[0], last = group[group.length - 1];
    upcoming.push(group.length === 1 ? first : {
      ...first, sub: `${SxE(first.ep)}–E${pad(last.ep.e)}`,
      tag: first.ep.e === 1 && last.tag ? "Full season" : first.tag || last.tag,
    });
  }

  if (keyOf("tmdb")) {
    const have = new Set();
    const add = (it, id, title, d) => {
      const rows = ["Theatrical", "Digital"].filter(t => d[t] >= today && d[t] <= until).map(type => ({
        it, title, kind: "movie", at: d[type], sub: type === "Digital" && d.where ? `Digital | ${d.where}` : type,
        right: inDays(daysFrom(now, d[type])),
      }));
      upcoming.push(...rows);
      return rows.length;
    };
    await pool(titles.filter(t => t.type === "movie"), 4, async it => {
      const info = await tmdbInfo(it);
      have.add(info.id);
      add(it, info.id, info.title || it.title, await movieDates(info.id));
    });
    await fill("movie", MOVIES, have, c => movieDates(c.id),
      (c, d) => add({ type: "movie", tmdb: c.id, title: c.title }, c.id, c.title, d));
  }

  upcoming.sort((a, b) => a.at - b.at);
  return { upnext: upnext.filter(r => pos(r.it) != null).sort((a, b) => pos(a.it) - pos(b.it)), upcoming };
}

function parseView(param) {
  const v = VIEWS.find(([k]) => k === param.trim().toUpperCase());
  return { mode: null, only: null, ...(v && v[2]) };
}

let web = null;
async function measure(items) {
  try {
    if (!web) { web = new WebView(); await web.loadHTML("<canvas></canvas>"); }
    return await web.evaluateJavaScript(`(() => {
      const c = document.createElement("canvas").getContext("2d");
      return ${JSON.stringify(items)}.map(([t, f, m]) => {
        c.font = f;
        const w = s => c.measureText(s).width;
        if (w(t) > m) { while (t.length > 1 && w(t + "…") > m) t = t.slice(0, -1); t = t.trimEnd() + "…"; }
        return [t, w(t)];
      });
    })()`);
  } catch (e) { return Object.assign(items.map(([t]) => [t, t.length * 7]), { rough: true }); }
}

function canvas(w, h) {
  const dc = new DrawContext();
  dc.size = new Size(w, h); dc.respectScreenScale = true; dc.opaque = true;
  dc.setFillColor(new Color(BASE)); dc.fillRect(new Rect(0, 0, w, h));
  const fill = (pth, color) => { dc.addPath(pth); dc.setFillColor(color); dc.fillPath(); };
  const text = (t, x, y, rw, font, color, rh = 30) => {
    dc.setFont(font); dc.setTextColor(color); dc.drawTextInRect(t, new Rect(x, y, rw, rh));
  };
  return { dc, fill, text };
}

async function art(it, name, w, h, paint) {
  const info = keyOf("tmdb") ? await tmdbInfo(it).catch(() => null) : null;
  if (!info || !info.backdrop) return null;
  const p = fm.joinPath(IMG, `${name}_${info.backdrop.replace(/\W/g, "")}.png`);
  if (fm.fileExists(p)) return fm.readImage(p);
  const src = await fetchFrom(`https://image.tmdb.org/t/p/w780${info.backdrop}`, r => r.loadImage()).catch(() => null);
  if (!src) return null;
  const { dc } = canvas(w, h);
  paint(dc, src);
  const img = dc.getImage();
  fm.writeImage(p, img);
  return img;
}
const cover = (dc, src, area, h, x) => {
  const sc = Math.max(area / src.size.width, h / src.size.height);
  const dw = src.size.width * sc, dh = src.size.height * sc;
  dc.drawImageInRect(src, new Rect(x(dw), Math.min(0, Math.max(h - dh, h / 2 - dh * FOCUS)), dw, dh));
};

const rowImage = (it, h = ROW_H, w = ROW_W) => art(it, `v6_${Math.round(w)}x${h}`, w, h, (dc, src) => {
  cover(dc, src, w * 0.8, h, dw => w - dw);
  for (let x = 0; x < w; x++) {
    const t = Math.min(1, Math.max(0, (x / w - 0.12) / 0.8));
    dc.setFillColor(new Color(BASE, 1 - 0.9 * t * t * (3 - 2 * t)));
    dc.fillRect(new Rect(x, 0, 1, h));
  }
});

function pillImage(progress, w, glass) {
  const dc = new DrawContext();
  dc.size = new Size(w, PILL_H); dc.respectScreenScale = true; dc.opaque = false;
  const capsule = (ctx, color) => {
    const pth = new Path(); pth.addRoundedRect(new Rect(0, 0, w, PILL_H), PILL_H / 2, PILL_H / 2);
    ctx.addPath(pth); ctx.setFillColor(color); ctx.fillPath();
  };
  capsule(dc, new Color("#FFFFFF", glass ? 0.18 : 0.55));
  const fw = Math.round(w * (progress || 0));
  if (fw > 0) {
    const f = new DrawContext();
    f.size = new Size(fw, PILL_H); f.respectScreenScale = true; f.opaque = false;
    capsule(f, new Color("#FFFFFF", glass ? 0.45 : 1));
    dc.drawImageInRect(f.getImage(), new Rect(0, 0, fw, PILL_H));
  }
  return dc.getImage();
}

async function imdbRating(it) {
  const type = it.type === "movie" ? "movie" : "show";
  const path = it.imdb ? `/imdb/${type}/${it.imdb}` : it.tmdb ? `/tmdb/${type}/${it.tmdb}` : null;
  if (!path) return null;
  return cached(`rating_${path}`, 7 * DAY, async () => {
    const r = ((await mdb(path)).ratings || []).find(x => x.source === "imdb");
    return r && r.value ? r.value : null;
  }).catch(() => null);
}

const tileImage = it => art(it, "tile2", 170, 170, (dc, src) => {
  cover(dc, src, 170, 170, dw => (170 - dw) / 2);
  for (let y = 0; y < 170; y++) {
    dc.setFillColor(new Color(BASE, 0.1 + 0.85 * Math.pow(y / 170, 1.6)));
    dc.fillRect(new Rect(0, y, 170, 1));
  }
});

async function peekImage(it, h, w) {
  const base = await rowImage(it, ROW_H, w);
  const { dc } = canvas(w, h);
  if (base) dc.drawImageInRect(base, new Rect(0, 0, w, ROW_H));
  else { dc.setFillColor(new Color(CARD)); dc.fillRect(new Rect(0, 0, w, ROW_H)); }
  for (let y = 0; y < h; y++) {
    const f = (y / h - 0.45) / 0.55;
    if (f > 0) { dc.setFillColor(new Color(BASE, Math.min(1, Math.pow(f, 1.3)))); dc.fillRect(new Rect(0, y, w, 1)); }
  }
  return dc.getImage();
}

function addText(parent, s, font, color, shadow) {
  const t = parent.addText(s);
  t.font = font; t.textColor = color; t.lineLimit = 1;
  if (shadow) { t.shadowColor = new Color("#000000", 0.6); t.shadowRadius = 3; t.shadowOffset = new Point(0, 1); }
  return t;
}

function addBar(parent, kind, h, alpha = 1) {
  const bar = parent.addStack();
  bar.size = new Size(4, h); bar.cornerRadius = 2;
  bar.backgroundColor = new Color(COLORS[kind], alpha);
}

function addTitle(parent, r, rating) {
  const col = parent.addStack();
  col.layoutVertically();
  addText(col, r.title, Font.semiboldSystemFont(15), Color.white(), true);
  if (rating) {
    const line = col.addStack();
    line.centerAlignContent();
    const full = Math.round(rating / 2);
    addText(line, "IMDb  ", Font.mediumSystemFont(13), new Color("#FFFFFF", 0.8), true);
    addText(line, "★".repeat(full), Font.systemFont(12), new Color("#F5C518"), true);
    addText(line, "★".repeat(5 - full), Font.systemFont(12), new Color("#FFFFFF", 0.3), true);
  }
  const sub = col.addStack();
  sub.centerAlignContent();
  addText(sub, r.sub, Font.systemFont(13), new Color("#FFFFFF", 0.8), true);
  if (r.tag) {
    addText(sub, " | ", Font.systemFont(13), new Color("#FFFFFF", 0.8), true);
    addText(sub, r.tag, new Font("HelveticaNeue-BoldItalic", 13), new Color(TAG_RED), true);
  }
}

function addRow(parent, r, img, hero) {
  const h = hero ? HERO_H : ROW_H;
  const row = parent.addStack();
  row.size = new Size(0, h);
  row.layoutHorizontally();
  if (hero) { row.topAlignContent(); row.setPadding(6, 0, 6, 0); } else row.centerAlignContent();
  row.cornerRadius = RADIUS;
  if (img) row.backgroundImage = img; else row.backgroundColor = new Color("#FFFFFF", 0.1);
  row.addSpacer(6);
  addBar(row, r.kind, h - 12);
  row.addSpacer(8);
  addTitle(row, r, hero && hero.rating);
  row.addSpacer();
  if (r.right) {
    const box = hero ? row.addStack() : row;
    if (hero) { box.layoutVertically(); box.addSpacer((ROW_H - PILL_H) / 2 - 6); }
    addPill(box, r);
  }
  row.addSpacer(8);
}

function addPill(parent, r) {
  const pill = parent.addStack();
  pill.cornerRadius = PILL_H / 2;
  const pw = pillSize(r.right);
  if (pw) { pill.size = new Size(pw, PILL_H); pill.setPadding(0, PILL_PAD, 0, PILL_PAD); pill.backgroundImage = pillImage(r.progress, pw, !POSTERS); }
  else { pill.setPadding(4, PILL_PAD, 4, PILL_PAD); pill.backgroundColor = new Color("#FFFFFF", POSTERS ? 0.55 : 0.18); }
  pill.centerAlignContent();
  addText(pill, r.right, Font.semiboldSystemFont(12), POSTERS ? Color.black() : Color.white());
}

function addPeek(parent, r, h, img) {
  const row = parent.addStack();
  row.size = new Size(0, h);
  row.layoutHorizontally(); row.topAlignContent();
  row.cornerRadius = RADIUS;
  if (img) row.backgroundImage = img; else row.backgroundColor = new Color("#FFFFFF", 0.05);
  row.addSpacer(6);
  const side = row.addStack();
  side.layoutVertically();
  side.addSpacer(6);
  addBar(side, r.kind, Math.min(ROW_H - 12, h - 6), 0.6);
  row.addSpacer(8);
  if (h >= 24) {
    const col = row.addStack();
    col.layoutVertically();
    col.addSpacer(5);
    addText(col, r.title, Font.semiboldSystemFont(15), new Color("#FFFFFF", 0.6), true);
  }
  row.addSpacer();
}

async function posterWidget(w, r, img, label, pill) {
  const rating = await imdbRating(r.it);
  if (img) w.backgroundImage = img;
  w.addSpacer();
  if (label) {
    addText(w, r.right ? `${label} | ${r.right.toUpperCase()}` : label, Font.semiboldSystemFont(11), new Color("#FFFFFF", 0.75), true);
    w.addSpacer(4);
  }
  const line = w.addStack();
  line.centerAlignContent();
  addBar(line, r.kind, ROW_H - 12 + (rating ? 16 : 0));
  line.addSpacer(8);
  addTitle(line, r, rating);
  if (pill && r.right) { line.addSpacer(); addPill(line, r); }
  return w;
}

async function buildWidget(family, param) {
  const w = new ListWidget();
  w.backgroundColor = new Color(BASE);
  w.setPadding(TOP, PAD, PAD, PAD);
  w.refreshAfterDate = new Date(Date.now() + 30 * MIN);
  const note = s => { addText(w, s, Font.systemFont(13), Color.gray()).lineLimit = 0; w.addSpacer(6); };
  if (!keyOf("mdblist")) { note("Run this script in Scriptable to set it up."); return w; }

  const large = family === "large" || family === "extraLarge";
  const view = parseView(param);
  let mode = view.mode || (large ? "both" : "upnext");
  let data;
  try { data = await collect(); }
  catch (e) { note(`Data unavailable\n${e.message || e}`); return w; }
  if (view.only) data.upcoming = data.upcoming.filter(r => r.kind === (view.only === "movies" ? "movie" : "show"));
  if (view.mode === "upnext") data.upcoming = [];
  else if (!data.upnext.length) mode = "upcoming";

  const tops = mode === "upcoming" ? [] : data.upnext;
  if (family.startsWith("accessory")) {
    w.setPadding(0, 0, 0, 0);
    const list = [...tops, ...data.upcoming].slice(0, UPNEXT_MAX_LOCK);
    if (!list.length) { addText(w, EMPTY, Font.systemFont(12), Color.white()); return w; }
    if (family === "accessoryInline") addText(w, `${list[0].title} | ${list[0].sub}`, Font.systemFont(12), Color.white());
    if (family === "accessoryRectangular") list.forEach((r, i) => {
      if (i) w.addSpacer(4);
      const line = w.addStack();
      line.centerAlignContent();
      const bar = line.addStack();
      bar.size = new Size(2.5, 28); bar.cornerRadius = 1.25; bar.backgroundColor = Color.white();
      line.addSpacer(6);
      const col = line.addStack();
      col.layoutVertically();
      addText(col, r.title, Font.semiboldSystemFont(13), Color.white());
      addText(col, [r.sub, r.right].filter(Boolean).join(" | "), Font.systemFont(11), new Color("#FFFFFF", 0.75));
    });
    return w;
  }

  if (family === "small") {
    const r = tops[0] || data.upcoming[0];
    if (!r) { note(EMPTY); return w; }
    return posterWidget(w, r, POSTERS && await tileImage(r.it), r === tops[0] ? "" : fmt(r.at, "EEE d MMM"));
  }

  const sc = Device.screenSize(), sw = Math.min(sc.width, sc.height), sl = Math.max(sc.width, sc.height);
  const [wide, mh, lh, xw] = Device.isPad()
    ? sl >= 1366 ? [379, 170, 379, 800] : sl >= 1180 ? [342, 155, 342, 715] : sl >= 1133 ? [306, 141, 306, 634]
      : sl >= 1080 ? [320, 146, 320, 669] : [306, 141, 306, 634]
    : sw >= 428 ? [364, 170, 382, 0] : sw >= 414 ? [360, 169, 379, 0] : sw >= 402 ? [344, 162, 366, 0]
      : sw >= 393 ? [339, 158, 354, 0] : sw >= 390 ? [338, 158, 354, 0] : sw >= 375 ? [329, 155, 345, 0] : [292, 141, 324, 0];
  const cw = family === "extraLarge" ? (xw - 2 * PAD - 14) / 2 : wide - 2 * PAD;
  const avail = (large ? lh : mh) - TOP - PAD;
  const H = avail - 2, pre = PAD - GAP;

  if (family === "medium") {
    const r = tops[0] || data.upcoming[0];
    const head = r && r !== tops[0] ? dayHead(startOfDay(r.at)) : { head: "UP NEXT" };
    addText(w, head.head, Font.semiboldSystemFont(14), head.color || Color.gray());
    if (!r) { w.addSpacer(6); note(EMPTY); return w; }
    return posterWidget(w, r, POSTERS && await rowImage(r.it, mh, wide), "", true);
  }

  const days = new Map();
  for (const r of data.upcoming) {
    const k = startOfDay(r.at);
    days.set(k, [...(days.get(k) || []), r]);
  }
  const agenda = [...days].map(([k, rows]) => ({ k, rows }));
  const ups = data.upnext.slice();
  const max = mode === "upnext" ? Infinity
    : family === "large" ? UPNEXT_MAX_LARGE : UPNEXT_MAX_XL;

  const column = hero => {
    const c = { plan: [], used: 0, hero };
    c.fits = n => c.used + n <= H;
    c.add = (it, h) => { c.plan.push(it); c.used += h; };
    c.rowH = () => c.hero ? HERO_H : ROW_H;
    c.row = r => { c.add({ r, hero: c.hero }, c.rowH() + GAP); c.hero = false; };
    return c;
  };
  const fillUpNext = (c, first = true) => {
    c.add(first ? { head: "UP NEXT" } : { gap: HEAD }, HEAD);
    for (let n = 0; n < max && ups.length && c.fits(c.rowH()); n++) c.row(ups.shift());
    c.upEnd = c.plan.length;
  };
  const fillAgenda = c => {
    while (agenda.length) {
      const d = agenda[0], p = c.plan.length ? pre : 0;
      if (!c.fits(HEAD + c.rowH() + p)) break;
      c.add({ ...dayHead(d.k), pre: p }, HEAD + p);
      c.day = d.k;
      while (d.rows.length && c.fits(c.rowH())) c.row(d.rows.shift());
      if (d.rows.length) break;
      agenda.shift();
    }
  };

  const cols = [column(family === "extraLarge" && mode !== "upcoming")];
  if (family === "extraLarge") {
    cols.push(column(false));
    if (mode === "upnext") { fillUpNext(cols[0]); fillUpNext(cols[1], false); }
    else {
      if (mode === "both") fillUpNext(cols[0]);
      fillAgenda(cols[0]); fillAgenda(cols[1]);
    }
  } else {
    if (mode !== "upcoming") fillUpNext(cols[0]);
    if (mode !== "upnext") fillAgenda(cols[0]);
  }

  const first = cols[0];
  if (mode === "both") while (ups.length && first.fits(ROW_H)) {
    first.plan.splice(first.upEnd++, 0, { r: ups.shift() });
    first.used += ROW_H + GAP;
  }

  const end = cols[cols.length - 1];
  let rem = avail - end.used - 2;
  const next = mode === "upnext" ? ups[0] && { r: ups[0] } : agenda[0] && { r: agenda[0].rows[0], d: agenda[0] };
  if (next && next.d && end.day !== next.d.k) {
    if (rem >= HEAD + pre + 14) { end.plan.push({ ...dayHead(next.d.k), pre }); rem -= HEAD + pre; }
    else rem = 0;
  }
  if (next && rem >= 14) end.plan.push({ peek: next.r, h: Math.floor(rem) });

  const rows = cols.flatMap(c => c.plan.filter(p => p.r || p.peek));
  const imgs = new Map((await pool(rows, 4, async p => {
    if (p.hero) p.hero = { rating: await imdbRating(p.r.it) };
    if (!POSTERS) return null;
    if (p.peek) return peekImage(p.peek.it, p.h, cw);
    const h = p.hero ? HERO_H : ROW_H;
    return rowImage(p.r.it, h, cw);
  })).map((img, i) => [rows[i], img]));
  const render = (box, plan) => {
    plan.forEach((p, i) => {
      if (p.gap) box.addSpacer(p.gap);
      else if (p.head) {
        if (p.pre) box.addSpacer(p.pre);
        addText(box, p.head, Font.semiboldSystemFont(14), p.color || Color.gray());
        box.addSpacer(6);
      }
      else if (p.peek) addPeek(box, p.peek, p.h, imgs.get(p));
      else { addRow(box, p.r, imgs.get(p), p.hero); if (i < plan.length - 1) box.addSpacer(GAP); }
    });
    box.addSpacer();
  };
  if (!rows.length) { note(EMPTY); return w; }
  if (cols.length === 1) { render(w, cols[0].plan); return w; }
  const wrap = w.addStack();
  wrap.layoutHorizontally(); wrap.topAlignContent();
  cols.forEach((c, i) => {
    if (i) wrap.addSpacer(14);
    const box = wrap.addStack();
    box.layoutVertically();
    render(box, c.plan);
  });
  w.addSpacer();
  return w;
}

async function askKeys(force) {
  let changed = false;
  for (const [n, label] of [["mdblist", "MDBList"], ["tmdb", "TMDB"]]) {
    if (!force && keyOf(n)) continue;
    const a = new Alert();
    a.title = `${label} API key`;
    a.message = keyOf(n) ? "Leave empty to keep the saved key." : "";
    a.addSecureTextField("Paste your key", "");
    a.addAction("Save"); a.addCancelAction("Keep current");
    if (await a.presentAlert() !== 0 || !a.textFieldValue(0).trim()) continue;
    Keychain.set(`showcal.${n}`, a.textFieldValue(0).trim());
    changed = true;
  }
  return changed;
}

async function check() {
  down.clear();
  const test = (label, fn) => fn().then(() => `${label}: connected`, e => `${label}: ${e.message || e}`);
  return [await test("MDBList", () => mdb("/upnext", { limit: 1 })), await test("TMDB", () => tmdb("/configuration"))];
}

const hashOf = t => ([...t].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7) >>> 0).toString(36);
async function rowCard(r, hero) {
  const w = ROW_W, h = hero ? HERO_H : ROW_H, base = await rowImage(r.it, h);
  const rating = hero ? await imdbRating(r.it) : null, subY = rating ? 43 : 25;
  r.cardFile = fm.joinPath(IMG, `card_${hashOf(JSON.stringify([idKeys(r.it), r.kind, r.fit, r.tag, r.progress, rating, h, pillSize(r.right)]))}.png`);
  if (base && fm.fileExists(r.cardFile)) return fm.readImage(r.cardFile);
  const { dc, fill, text } = canvas(w, h + GAP);
  const round = (x, y, rw, rh, rad, color) => {
    const pth = new Path(); pth.addRoundedRect(new Rect(x, y, rw, rh), rad, rad); fill(pth, color);
  };
  if (base) dc.drawImageInRect(base, new Rect(0, 0, w, h)); else round(0, 0, w, h, 0, new Color(CARD));
  round(6, 6, 4, h - 12, 2, new Color(COLORS[r.kind]));
  const pw = pillSize(r.right), tagW = r.right ? pw + 8 : 0;
  text(r.fit.title, 18, 6, w - 6 - tagW, Font.semiboldSystemFont(15), Color.white());
  if (rating) {
    const full = Math.round(rating / 2);
    text("IMDb", 18, 25, 40, Font.mediumSystemFont(13), new Color("#FFFFFF", 0.8));
    text("★".repeat(full), 56, 25, 80, Font.systemFont(12), new Color("#F5C518"));
    text("★".repeat(5 - full), 56 + full * 12.4, 25, 80, Font.systemFont(12), new Color("#FFFFFF", 0.3));
  }
  text(r.fit.sub, 18, subY, w - 6 - tagW, Font.systemFont(13), new Color("#FFFFFF", 0.8));
  if (r.fit.tag) {
    const x = 22 + r.fit.subW;
    text("|", x, subY, 12, Font.systemFont(13), new Color("#FFFFFF", 0.8));
    text(r.fit.tag, x + 10, subY, w - x - 10, new Font("HelveticaNeue-BoldItalic", 13), new Color(TAG_RED));
  }
  if (r.right) {
    const y = (ROW_H - PILL_H) / 2;
    dc.drawImageInRect(pillImage(r.progress, pw), new Rect(w - 8 - pw, y, pw, PILL_H));
    dc.setTextAlignedCenter();
    text(r.fit.right, w - 8 - pw, y + 3.5, pw, Font.semiboldSystemFont(12), Color.black());
  }
  for (const [cx, cy, sx, sy] of [[0, 0, 1, 1], [w, 0, -1, 1], [0, h, 1, -1], [w, h, -1, -1]]) {
    const pth = new Path();
    pth.move(new Point(cx, cy));
    const k = 0.5523 * RADIUS;
    pth.addLine(new Point(cx + sx * RADIUS, cy));
    pth.addCurve(new Point(cx, cy + sy * RADIUS),
      new Point(cx + sx * (RADIUS - k), cy), new Point(cx, cy + sy * (RADIUS - k)));
    pth.closeSubpath();
    fill(pth, new Color(BASE));
  }
  const img = dc.getImage();
  if (base) fm.writeImage(r.cardFile, img);
  return img;
}

function headerImage(summary) {
  const w = ROW_W, { dc, fill, text } = canvas(w, 96);
  text(TITLE, 0, 4, w, Font.boldSystemFont(22), Color.white());
  let x = 0;
  for (const [label, key, width] of [["MDBList", "mdblist", 50], ["TMDB", "tmdb", 37]]) {
    text(label, x, 36, w, Font.systemFont(13), Color.gray());
    x += width + 6;
    const c = new Path(); c.addEllipse(new Rect(x, 37, 15, 15));
    fill(c, new Color(keyOf(key) ? "#30D158" : TAG_RED));
    if (keyOf(key)) {
      const k = new Path();
      k.move(new Point(x + 4.2, 44.6)); k.addLine(new Point(x + 6.6, 47)); k.addLine(new Point(x + 11, 41.8));
      dc.addPath(k); dc.setStrokeColor(Color.white()); dc.setLineWidth(1.8); dc.strokePath();
    }
    x += 35;
  }
  text(summary, 0, 57, w, Font.systemFont(13), Color.gray(), 36);
  return dc.getImage();
}

function dayImage(d, h) {
  const { dc, text } = canvas(ROW_W, h);
  text(d.head, 2, 4, ROW_W, Font.semiboldSystemFont(14), d.color || Color.gray());
  d.rows.forEach((r, i) => { if (r.card) dc.drawImageInRect(r.card, new Rect(0, 28 + i * (ROW_H + GAP), ROW_W, ROW_H + GAP)); });
  return dc.getImage();
}

async function fullPage() {
  const table = new UITable();
  table.showSeparators = false;
  let per = 1;
  const columns = () => {
    const s = Device.screenSize();
    const wide = Device.isInLandscapeLeft() || Device.isInLandscapeRight() || s.width > s.height;
    const w = wide ? Math.max(s.width, s.height) - (Device.isPad() ? 0 : 124) : Math.min(s.width, s.height);
    return Math.max(1, Math.floor((w - 32) / (ROW_W + 16)));
  };
  const bg = new Color(BASE), panel = new Color(CARD), closed = new Set();
  let menuOpen = false, views = false, info = [], ups = { rows: [] }, days = [], summary = "";

  const load = async () => {
    let data = { upnext: [], upcoming: [] }, error = "";
    try { data = await collect(); } catch (e) { error = e.message || String(e); }
    const hist = readJSON(fm.joinPath(DIR, "history3.json"));
    const mins = hist ? Math.round((Date.now() - hist.t) / MIN) : null;
    const movies = data.upcoming.filter(r => r.kind === "movie").length;
    summary = error || `${data.upnext.length} shows in progress, ${data.upcoming.length - movies} upcoming episodes, ${movies} upcoming movies, ` +
      (mins == null ? "not updated yet" : mins < 1 ? "updated just now" : `updated ${mins} min ago`);
    ups = { id: "upnext", head: "UP NEXT", rows: data.upnext.slice(0, UPNEXT_MAX_FULL) };
    ups.rows.forEach(r => r.hero = true);
    days = [];
    for (const r of data.upcoming) {
      const k = startOfDay(r.at), g = days[days.length - 1];
      if (g && g.id === k) g.rows.push(r);
      else days.push({ id: k, ...dayHead(k), rows: [r] });
    }
    if (!pillWidths[inDays(HORIZON_DAYS)]) {
      const labels = ["Today", "Tomorrow", "999+ left", ...Array.from({ length: 999 }, (_, i) => `${i + 1} left`),
        ...Array.from({ length: HORIZON_DAYS - 1 }, (_, i) => inDays(i + 2))];
      const widths = await measure(labels.map(t => [t, "600 12px -apple-system", 1e4]));
      pillWidths = Object.fromEntries(labels.map((t, i) => [t, widths[i][1]]));
      if (!widths.rough) fm.writeString(PILL_FILE, JSON.stringify(pillWidths));
    }
    const all = [...ups.rows, ...days.flatMap(g => g.rows)];
    const m = await measure(all.flatMap(r => {
      const max = ROW_W - 26 - (r.right ? pillSize(r.right) + 8 : 0);
      return [[r.title, "600 15px -apple-system", max], [r.sub, "13px -apple-system", max],
        [r.right || "", "600 12px -apple-system", pillCap()]];
    }));
    all.forEach((r, i) => r.fit = { title: m[3 * i][0], sub: m[3 * i + 1][0], subW: m[3 * i + 1][1], right: m[3 * i + 2][0] });
    const room = r => ROW_W - 40 - (r.right ? pillSize(r.right) + 8 : 0) - r.fit.subW;
    const tagged = all.filter(r => r.tag && room(r) >= 20);
    const tags = await measure(tagged.map(r => [r.tag, "italic 700 13px 'Helvetica Neue'", room(r)]));
    tagged.forEach((r, i) => r.fit.tag = tags[i][0]);
    (await pool(all, 4, r => rowCard(r, r.hero))).forEach((img, i) => all[i].card = img);
    const keep = new Set(all.map(r => r.cardFile));
    for (const f of fm.listContents(IMG)) {
      const p = fm.joinPath(IMG, f);
      if (f.startsWith("card_") ? !keep.has(p) : Date.now() - fm.modificationDate(p) > 14 * DAY) fm.remove(p);
    }
  };

  const tableRow = (height, color, onSelect) => {
    const row = new UITableRow();
    row.height = height; row.backgroundColor = color;
    if (onSelect) { row.dismissOnSelect = false; row.onSelect = onSelect; }
    table.addRow(row);
    return row;
  };
  const cell = (row, text, font, color, weight, right) => {
    const c = row.addText(text);
    c.titleFont = font; c.titleColor = color; c.widthWeight = weight;
    if (right) c.rightAligned();
  };
  const grid = (h, imgs) => {
    const row = tableRow(h, bg);
    for (let k = 0; k < per; k++) {
      const c = imgs[k] ? row.addImage(imgs[k]) : row.addText("");
      c.widthWeight = 1;
      if (per > 1) c.centerAligned(); else c.leftAligned();
    }
  };

  const draw = () => {
    per = columns();
    table.removeAllRows();
    tableRow(104, bg).addImage(headerImage(summary)).leftAligned();
    const header = (label, open, toggle, color = Color.gray(), count = "") => {
      const row = tableRow(40, bg, toggle);
      cell(row, label, Font.semiboldSystemFont(14), color, 80);
      cell(row, open ? "▼" : `${count}  ▶`.trim(), Font.semiboldSystemFont(14), color, 20, true);
    };
    const section = (g, label = g.head, color = g.color, count = g.rows.length) => {
      const open = !closed.has(g.id);
      header(label, open, () => { open ? closed.add(g.id) : closed.delete(g.id); draw(); }, color || Color.gray(), String(count));
      return open;
    };
    const option = (label, action, color = Color.white(), arrow) => {
      const row = tableRow(44, panel, action);
      cell(row, label, Font.systemFont(16), color, 85);
      if (arrow) cell(row, arrow, Font.semiboldSystemFont(14), Color.gray(), 15, true);
    };
    const run = (busy, task) => async () => { info = [busy]; draw(); info = await task(); draw(); };

    header("MENU", menuOpen, () => { menuOpen = !menuOpen; info = []; views = false; draw(); });
    if (menuOpen) {
      option("Change keys", () => { askKeys(true).then(c => { if (c) clearCache(); return load(); }).then(draw); });
      option("Check connection", run("Checking…", check));
      option("Refresh all data", run("Refreshing…", async () => { clearCache(); await load(); return ["Data refreshed"]; }));
      option("Select widget view", () => { views = !views; info = []; draw(); }, undefined, views ? "▼" : "▶");
      if (views) for (const [k, v] of VIEWS) option(`    ${k}   ${v}`, () => {
        Pasteboard.copy(k);
        info = ["Copied. Long-press the widget, Edit Widget, paste into Parameter."];
        views = false; draw();
      }, new Color("#0A84FF"));
      info.forEach(line => cell(tableRow(22, panel), line, Font.systemFont(13), new Color("#8E8E93"), 100));
      tableRow(12, bg);
    }
    if (!ups.rows.length && !days.length) cell(tableRow(44, bg), EMPTY, Font.systemFont(15), Color.gray(), 100);
    if (ups.rows.length && section(ups)) for (let i = 0; i < ups.rows.length; i += per)
      grid(HERO_H + GAP, ups.rows.slice(i, i + per).map(r => r.card));
    if (per > 1 && days.length) {
      if (section({ id: "upcoming" }, "UPCOMING", null, days.reduce((n, d) => n + d.rows.length, 0)))
        for (let i = 0; i < days.length; i += per) {
          const chunk = days.slice(i, i + per);
          const h = 28 + Math.max(...chunk.map(d => d.rows.length)) * (ROW_H + GAP);
          grid(h, chunk.map(d => dayImage(d, h)));
        }
    } else for (const d of days) if (section(d)) for (const r of d.rows) grid(ROW_H + GAP, [r.card]);
    table.reload();
  };

  await load();
  draw();
  await table.present(true);
}

if (config.runsInWidget) Script.setWidget(await buildWidget(config.widgetFamily, args.widgetParameter || ""));
else { await askKeys(false); await fullPage(); }
Script.complete();