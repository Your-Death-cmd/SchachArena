"use strict";
/* SchachArena Server – Node ohne Framework, von vincent.code
   Konten (scrypt+Salt), Statistiken, Rangliste, Multiplayer-Räume mit
   Raumcode + Link (Server prüft jeden Zug mit der eigenen Engine, Uhren serverseitig).
   Speicherung: Neon Postgres (DATABASE_URL, Tabelle schacharena_state JSONB)
   oder data.json als Fallback. Räume leben nur im Speicher. */
const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const E = require("./engine.js");

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;
const DATA_FILE = process.env.DATA_FILE || path.join(ROOT, "data.json");

let state = { users: {}, sessions: {}, studies: [] };
let pgPool = null;
let saveTimer = null;
const rooms = new Map(); // code -> room
const tournaments = new Map(); // id -> Arena-Turnier (nur Speicher)

const TIME_CONTROLS = {
  "1+0": { base: 60, inc: 0, cat: "bullet" }, "2+1": { base: 120, inc: 1, cat: "bullet" },
  "3+0": { base: 180, inc: 0, cat: "blitz" }, "3+2": { base: 180, inc: 2, cat: "blitz" },
  "5+0": { base: 300, inc: 0, cat: "blitz" }, "5+3": { base: 300, inc: 3, cat: "blitz" },
  "10+0": { base: 600, inc: 0, cat: "rapid" }, "10+5": { base: 600, inc: 5, cat: "rapid" },
  "15+10": { base: 900, inc: 10, cat: "rapid" },
  "30+0": { base: 1800, inc: 0, cat: "classical" }, "30+20": { base: 1800, inc: 20, cat: "classical" },
  "∞": { base: 0, inc: 0, cat: "classical" },
};
function parseTimeControl(name) {
  if (TIME_CONTROLS[name]) return { name, tc: TIME_CONTROLS[name] };
  const m = /^(\d+)\+(\d+)$/.exec(String(name || ""));
  if (!m) return null;
  const min = Number(m[1]), inc = Number(m[2]);
  if (min < 1 || min > 180 || inc > 60) return null;
  const base = min * 60;
  const cat = base < 180 ? "bullet" : base < 600 ? "blitz" : base < 1800 ? "rapid" : "classical";
  return { name: min + "+" + inc, tc: { base, inc, cat } };
}

async function initStorage() {
  if (process.env.DATABASE_URL) {
    try {
      const { Pool } = require("pg");
      pgPool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
      await pgPool.query("CREATE TABLE IF NOT EXISTS schacharena_state (id INT PRIMARY KEY, data JSONB NOT NULL)");
      const r = await pgPool.query("SELECT data FROM schacharena_state WHERE id = 1");
      if (r.rows.length) state = Object.assign(state, r.rows[0].data);
      if (!Array.isArray(state.studies)) state.studies = [];
      console.log("Dauerhafte Datenbank verbunden (Neon Postgres)");
      return;
    } catch (e) {
      console.error("Datenbank-Fehler, nutze data.json:", e.message);
      pgPool = null;
    }
  }
  try { state = Object.assign(state, JSON.parse(fs.readFileSync(DATA_FILE, "utf8"))); } catch (e) { /* neu */ }
  if (!Array.isArray(state.studies)) state.studies = [];
  console.log("Speicherung: data.json");
}
function persist() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    try {
      if (pgPool) {
        await pgPool.query(
          "INSERT INTO schacharena_state (id, data) VALUES (1, $1) ON CONFLICT (id) DO UPDATE SET data = $1",
          [JSON.stringify(state)]);
      } else {
        const tmp = DATA_FILE + ".tmp";
        fs.writeFileSync(tmp, JSON.stringify(state));
        fs.renameSync(tmp, DATA_FILE);
      }
    } catch (e) { console.error("Speichern fehlgeschlagen:", e.message); }
  }, 150);
}

function hashPassword(password, salt) { return crypto.scryptSync(password, salt, 64).toString("hex"); }
function emptyCat() { return { elo: 800, wins: 0, losses: 0, draws: 0, games: 0 }; }
function makeUser(name, password, email) {
  const salt = crypto.randomBytes(16).toString("hex");
  return {
    name, email: email || "", salt, hash: hashPassword(password, salt),
    elo: 800, puzzleElo: 800, wins: 0, losses: 0, draws: 0, games: 0,
    puzzlesSolved: 0, stormBest: 0, racerWins: 0, beaten: {},
    byCat: { bullet: emptyCat(), blitz: emptyCat(), rapid: emptyCat(), classical: emptyCat() },
    eloHistory: [800], created: Date.now(), lastActive: Date.now(), playSeconds: 0, tournamentPoints: 0, recentGames: [], catHistory: {}, streakBest: 0,
  };
}
function checkPassword(user, password) {
  const a = Buffer.from(hashPassword(password, user.salt), "hex");
  const b = Buffer.from(user.hash, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
function publicProfile(u) {
  return {
    name: u.name, elo: u.elo, puzzleElo: u.puzzleElo, wins: u.wins, losses: u.losses,
    draws: u.draws, games: u.games, puzzlesSolved: u.puzzlesSolved,
    stormBest: u.stormBest || 0, racerWins: u.racerWins || 0, beaten: u.beaten || {},
    byCat: u.byCat || {}, eloHistory: u.eloHistory || [u.elo], created: u.created || Date.now(), lastActive: u.lastActive || Date.now(), playSeconds: u.playSeconds || 0, tournamentPoints: u.tournamentPoints || 0, recentGames: u.recentGames || [], catHistory: u.catHistory || {}, streakBest: u.streakBest || 0,
  };
}
function authUser(req) {
  const h = req.headers.authorization || "";
  const token = h.startsWith("Bearer ") ? h.slice(7) : "";
  const key = token && state.sessions[token];
  return key ? state.users[key] : null;
}
function sendJson(res, code, obj) {
  res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(obj));
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on("data", (c) => { size += c.length; if (size > 65536) { reject(new Error("zu groß")); req.destroy(); } else chunks.push(c); });
    req.on("end", () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}")); } catch (e) { reject(e); } });
    req.on("error", reject);
  });
}
const MIME = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };
const STATIC_OK = new Set(["index.html", "style.css", "extra.css", "app.js", "extra.js", "arena2.js", "arena2.css", "icons.js", "icons.css", "engine.js", "manifest.json", "sw.js", "icon.svg", "icon-192.png", "icon-512.png", "datenschutz.html", "impressum.html"]);
function serveStatic(res, urlPath) {
  const file = urlPath === "/" ? "index.html" : decodeURIComponent(urlPath.slice(1));
  if (!STATIC_OK.has(file)) { res.writeHead(404); return res.end("Nicht gefunden"); }
  fs.readFile(path.join(ROOT, file), (err, data) => {
    if (err) { res.writeHead(404); return res.end("Nicht gefunden"); }
    res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream" });
    res.end(data);
  });
}
const clampInt = (v, min, max, dflt) => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : dflt;
};

/* ---------- Multiplayer-Räume ---------- */
function roomCode() {
  const abc = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let code;
  do { code = Array.from({ length: 6 }, () => abc[crypto.randomInt(abc.length)]).join(""); } while (rooms.has(code));
  return code;
}
function clockLeft(room, color, now) {
  if (!room.tc.base) return null;
  let left = room.clocks[color];
  if (room.status === "playing" && room.s.turn === color && room.lastMoveAt)
    left -= (now - room.lastMoveAt) / 1000;
  return Math.max(0, left);
}
/* Raum-Chat: room.chat[] mit {name, text, at, color}; color = "w"|"b"|"s"|"system" */
function addChat(room, name, text, color) {
  if (!Array.isArray(room.chat)) room.chat = [];
  const msg = { name: String(name || "System").slice(0, 24), text: String(text || "").slice(0, 300), at: Date.now(), color: color || "system" };
  room.chat.push(msg);
  if (room.chat.length > 100) room.chat = room.chat.slice(-100);
  return msg;
}
function sysChat(room, text) { return addChat(room, "System", text, "system"); }
function endChat(room) {
  if (room.endAnnounced) return;
  room.endAnnounced = true;
  sysChat(room, "Partie endet " + (room.result || "") + (room.reason ? " (" + room.reason + ")" : "") + ".");
}
function spectatorOf(room, token) {
  if (!token || !Array.isArray(room.spectators)) return null;
  return room.spectators.find((s) => s.token === token) || null;
}
function checkFlag(room, now) {
  if (room.status !== "playing" || !room.tc.base) return;
  const turn = room.s.turn;
  if (clockLeft(room, turn, now) <= 0) {
    room.status = "over";
    room.result = turn === "w" ? "0-1" : "1-0";
    room.reason = "Zeit abgelaufen";
    room.clocks[turn] = 0;
    endChat(room);
  }
}
function roomView(room, token) {
  const now = Date.now();
  checkFlag(room, now);
  const spec = spectatorOf(room, token);
  const me = room.players.w && room.players.w.token === token ? "w"
    : room.players.b && room.players.b.token === token ? "b"
    : spec ? "s" : null;
  const specCount = Array.isArray(room.spectators) ? room.spectators.length : 0;
  return {
    code: room.code, tc: room.tcName, status: room.status, me,
    spectator: me === "s", isSpectator: me === "s",
    fen: E.toFEN(room.s), sans: room.sans, turn: room.s.turn,
    players: {
      w: room.players.w ? { name: room.players.w.name, elo: room.players.w.elo } : null,
      b: room.players.b ? { name: room.players.b.name, elo: room.players.b.elo } : null,
    },
    clocks: { w: clockLeft(room, "w", now), b: clockLeft(room, "b", now) },
    inc: room.tc.inc, result: room.result, reason: room.reason,
    drawOffer: room.drawOffer, lastMove: room.lastMove,
    chat: (Array.isArray(room.chat) ? room.chat : []).slice(-100),
    spectators: specCount, spectatorCount: specCount,
  };
}
function cleanRooms() {
  const now = Date.now();
  for (const [code, room] of rooms)
    if (now - room.updatedAt > 2 * 60 * 60 * 1000) rooms.delete(code);
}
setInterval(cleanRooms, 10 * 60 * 1000).unref();

async function handleRoom(req, res, urlPath, query) {
  if (req.method === "POST" && urlPath === "/api/room/create") {
    const body = await readBody(req);
    const parsed = parseTimeControl(body.tc) || parseTimeControl("10+5");
    const tcName = parsed.name;
    const name = String(body.name || "Gast").trim().slice(0, 24) || "Gast";
    const color = body.color === "b" ? "b" : body.color === "r" ? (Math.random() < 0.5 ? "w" : "b") : "w";
    const token = crypto.randomBytes(18).toString("hex");
    const room = {
      code: roomCode(), tcName, tc: parsed.tc, s: E.startState(),
      players: { w: null, b: null }, sans: [], status: "waiting",
      clocks: { w: parsed.tc.base, b: parsed.tc.base },
      lastMoveAt: null, result: null, reason: null, drawOffer: null, lastMove: null,
      chat: [], spectators: [], endAnnounced: false,
      updatedAt: Date.now(),
    };
    room.players[color] = { name, elo: clampInt(body.elo, 100, 3500, 800), token };
    sysChat(room, name + " hat den Raum erstellt (" + tcName + "). Warte auf Gegner …");
    rooms.set(room.code, room);
    return sendJson(res, 200, { token, color, room: roomView(room, token) });
  }
  if (req.method === "POST" && urlPath === "/api/room/join") {
    const body = await readBody(req);
    const room = rooms.get(String(body.code || "").trim().toUpperCase());
    if (!room) return sendJson(res, 404, { error: "Raum nicht gefunden. Code prüfen!" });
    const free = !room.players.w ? "w" : !room.players.b ? "b" : null;
    if (!free) return sendJson(res, 409, { error: "Raum ist schon voll." });
    const token = crypto.randomBytes(18).toString("hex");
    room.players[free] = {
      name: String(body.name || "Gast").trim().slice(0, 24) || "Gast",
      elo: clampInt(body.elo, 100, 3500, 800), token,
    };
    room.status = "playing";
    room.lastMoveAt = Date.now();
    room.updatedAt = Date.now();
    sysChat(room, room.players[free].name + " ist beigetreten. Die Partie startet – viel Glück!");
    return sendJson(res, 200, { token, color: free, room: roomView(room, token) });
  }
  if (req.method === "POST" && urlPath === "/api/room/spectate") {
    const body = await readBody(req);
    const room = rooms.get(String(body.code || "").trim().toUpperCase());
    if (!room) return sendJson(res, 404, { error: "Raum nicht gefunden. Code prüfen!" });
    if (!Array.isArray(room.spectators)) room.spectators = [];
    if (room.spectators.length >= 200) return sendJson(res, 409, { error: "Zu viele Zuschauer in diesem Raum." });
    const name = String(body.name || "Zuschauer").trim().slice(0, 24) || "Zuschauer";
    const token = crypto.randomBytes(18).toString("hex");
    room.spectators.push({ name, token, at: Date.now() });
    room.updatedAt = Date.now();
    sysChat(room, "👁 " + name + " schaut jetzt zu.");
    return sendJson(res, 200, { token, spectatorToken: token, color: "s", name, room: roomView(room, token) });
  }
  if (req.method === "POST" && urlPath === "/api/room/chat") {
    const body = await readBody(req);
    const room = rooms.get(String(body.code || "").trim().toUpperCase());
    if (!room) return sendJson(res, 404, { error: "Raum nicht gefunden." });
    const text = String(body.text || "").trim().slice(0, 300);
    if (!text) return sendJson(res, 400, { error: "Nachricht ist leer." });
    let name = null, color = null;
    if (room.players.w && room.players.w.token === body.token) { name = room.players.w.name; color = "w"; }
    else if (room.players.b && room.players.b.token === body.token) { name = room.players.b.name; color = "b"; }
    else {
      const spec = spectatorOf(room, body.token);
      if (spec) { name = spec.name; color = "s"; }
    }
    if (!color) return sendJson(res, 403, { error: "Nur Spieler und Zuschauer dieses Raums können chatten." });
    const message = addChat(room, name, text, color);
    room.updatedAt = Date.now();
    return sendJson(res, 200, { message, chat: room.chat.slice(-100), room: roomView(room, body.token) });
  }
  if (req.method === "GET" && urlPath === "/api/room/state") {
    const room = rooms.get(String(query.get("code") || "").toUpperCase());
    if (!room) return sendJson(res, 404, { error: "Raum nicht gefunden." });
    return sendJson(res, 200, { room: roomView(room, query.get("token") || "") });
  }
  if (req.method === "POST" && urlPath === "/api/room/move") {
    const body = await readBody(req);
    const room = rooms.get(String(body.code || "").trim().toUpperCase());
    if (!room) return sendJson(res, 404, { error: "Raum nicht gefunden." });
    const view = roomView(room, body.token);
    if (view.me === "s") return sendJson(res, 403, { error: "Zuschauer können nicht ziehen.", room: view });
    if (!view.me) return sendJson(res, 403, { error: "Du bist kein Spieler in diesem Raum." });
    if (room.status !== "playing") return sendJson(res, 409, { error: "Partie läuft nicht.", room: view });
    if (room.s.turn !== view.me) return sendJson(res, 409, { error: "Nicht dein Zug.", room: view });
    const m = E.uciToMove(room.s, String(body.uci || ""));
    if (!m) return sendJson(res, 400, { error: "Illegaler Zug.", room: view });
    const now = Date.now();
    if (room.tc.base) {
      room.clocks[view.me] = clockLeft(room, view.me, now) + room.tc.inc;
    }
    room.sans.push(E.moveSAN(room.s, m));
    room.s = E.applyMove(room.s, m);
    room.lastMove = { from: m.from, to: m.to };
    room.drawOffer = null;
    room.lastMoveAt = now;
    room.updatedAt = now;
    const st = E.gameStatus(room.s);
    if (st.over) { room.status = "over"; room.result = st.result; room.reason = st.reason; endChat(room); }
    return sendJson(res, 200, { room: roomView(room, body.token) });
  }
  if (req.method === "POST" && (urlPath === "/api/room/resign" || urlPath === "/api/room/draw")) {
    const body = await readBody(req);
    const room = rooms.get(String(body.code || "").trim().toUpperCase());
    if (!room) return sendJson(res, 404, { error: "Raum nicht gefunden." });
    const view = roomView(room, body.token);
    if (view.me === "s") return sendJson(res, 403, { error: "Zuschauer können nicht aufgeben oder Remis anbieten.", room: view });
    if (!view.me) return sendJson(res, 403, { error: "Du bist kein Spieler in diesem Raum." });
    if (room.status === "playing") {
      const myName = room.players[view.me].name;
      if (urlPath.endsWith("resign")) {
        room.status = "over";
        room.result = view.me === "w" ? "0-1" : "1-0";
        room.reason = "Aufgegeben";
        sysChat(room, myName + " gibt auf. 🏳️");
        endChat(room);
      } else if (room.drawOffer && room.drawOffer !== view.me) {
        room.status = "over"; room.result = "½-½"; room.reason = "Remis vereinbart"; room.drawOffer = null;
        sysChat(room, myName + " nimmt das Remis an. 🤝");
        endChat(room);
      } else {
        room.drawOffer = view.me;
        sysChat(room, myName + " bietet Remis an. 🤝");
      }
      room.updatedAt = Date.now();
    }
    return sendJson(res, 200, { room: roomView(room, body.token) });
  }
  return sendJson(res, 404, { error: "Unbekannte API." });
}

/* ---------- Arena-Turniere (nur Speicher) ---------- */
function tournamentStatus(t, now) {
  now = now || Date.now();
  return now < t.startsAt ? "upcoming" : now >= t.endsAt ? "finished" : "running";
}
function tournamentView(t) {
  const now = Date.now();
  const standings = [...t.players.values()]
    .map((p) => ({ name: p.name, elo: p.elo, points: p.points, score: p.points, games: p.games, wins: p.wins, draws: p.draws, losses: p.losses, streak: p.streak, bestStreak: p.bestStreak }))
    .sort((a, b) => b.points - a.points || b.wins - a.wins || b.elo - a.elo || a.name.localeCompare(b.name));
  return {
    id: t.id, name: t.name, tc: t.tc, minutes: t.minutes, host: t.host,
    status: tournamentStatus(t, now), startsAt: t.startsAt, endsAt: t.endsAt, createdAt: t.createdAt,
    playerCount: t.players.size, players: standings, standings,
  };
}
function cleanTournaments() {
  const now = Date.now();
  for (const [id, t] of tournaments) if (now - t.endsAt > 24 * 60 * 60 * 1000) tournaments.delete(id);
}
async function handleTournaments(req, res, urlPath) {
  cleanTournaments();
  if (req.method === "GET" && urlPath === "/api/tournaments") {
    const order = { running: 0, upcoming: 1, finished: 2 };
    const list = [...tournaments.values()].map(tournamentView)
      .sort((a, b) => order[a.status] - order[b.status] || a.startsAt - b.startsAt);
    return sendJson(res, 200, { tournaments: list });
  }
  if (req.method === "POST" && urlPath === "/api/tournaments/create") {
    const body = await readBody(req);
    const parsed = parseTimeControl(body.tc) || parseTimeControl("3+2");
    const minutes = clampInt(body.minutes, 1, 1440, 60);
    const host = String(body.host || "Gast").trim().slice(0, 24) || "Gast";
    const now = Date.now();
    let startsAt = now + clampInt(body.startInMinutes, 0, 10080, 0) * 60000;
    if (Number.isFinite(Number(body.startsAt)) && Number(body.startsAt) > now) startsAt = Number(body.startsAt);
    const t = {
      id: crypto.randomBytes(6).toString("hex"),
      name: String(body.name || "Arena-Turnier").trim().slice(0, 60) || "Arena-Turnier",
      tc: parsed.name, minutes, host, createdAt: now,
      startsAt, endsAt: startsAt + minutes * 60000,
      players: new Map(),
    };
    t.players.set(host.toLowerCase(), {
      name: host, elo: clampInt(body.elo != null ? body.elo : body.hostElo, 100, 3500, 800),
      points: 0, games: 0, wins: 0, draws: 0, losses: 0, streak: 0, bestStreak: 0,
    });
    tournaments.set(t.id, t);
    return sendJson(res, 200, { tournament: tournamentView(t) });
  }
  if (req.method === "POST" && urlPath === "/api/tournaments/join") {
    const body = await readBody(req);
    const t = tournaments.get(String(body.id || ""));
    if (!t) return sendJson(res, 404, { error: "Turnier nicht gefunden." });
    if (tournamentStatus(t) === "finished") return sendJson(res, 409, { error: "Turnier ist schon vorbei.", tournament: tournamentView(t) });
    const name = String(body.name || "Gast").trim().slice(0, 24) || "Gast";
    const key = name.toLowerCase();
    const existing = t.players.get(key);
    if (existing) existing.elo = clampInt(body.elo, 100, 3500, existing.elo);
    else t.players.set(key, {
      name, elo: clampInt(body.elo, 100, 3500, 800),
      points: 0, games: 0, wins: 0, draws: 0, losses: 0, streak: 0, bestStreak: 0,
    });
    return sendJson(res, 200, { tournament: tournamentView(t) });
  }
  if (req.method === "POST" && urlPath === "/api/tournaments/score") {
    const body = await readBody(req);
    const t = tournaments.get(String(body.id || ""));
    if (!t) return sendJson(res, 404, { error: "Turnier nicht gefunden." });
    const status = tournamentStatus(t);
    if (status !== "running") return sendJson(res, 409, { error: status === "upcoming" ? "Turnier hat noch nicht begonnen." : "Turnier ist schon vorbei.", tournament: tournamentView(t) });
    const name = String(body.name || "").trim().slice(0, 24);
    if (!name) return sendJson(res, 400, { error: "Name nötig." });
    // points: 2 = Sieg, 1 = Remis, 0 = Niederlage (alternativ result: win/draw/loss)
    let points = body.points != null ? clampInt(body.points, 0, 2, 0)
      : body.result === "win" ? 2 : body.result === "draw" ? 1 : 0;
    const key = name.toLowerCase();
    let p = t.players.get(key);
    if (!p) { // nicht beigetreten -> automatisch aufnehmen, damit Punkte nicht verloren gehen
      p = { name, elo: clampInt(body.elo, 100, 3500, 800), points: 0, games: 0, wins: 0, draws: 0, losses: 0, streak: 0, bestStreak: 0 };
      t.players.set(key, p);
    }
    p.games++;
    let awarded = points;
    if (points === 2) {
      p.wins++; p.streak++; p.bestStreak = Math.max(p.bestStreak, p.streak);
      if (p.streak >= 2) awarded = 4; // Streak-Bonus: ab 2. Sieg in Folge doppelte Punkte
    } else if (points === 1) { p.draws++; p.streak = 0; }
    else { p.losses++; p.streak = 0; }
    p.points += awarded;
    const view = tournamentView(t);
    return sendJson(res, 200, { tournament: view, awarded, player: view.standings.find((x) => x.name.toLowerCase() === key) || null });
  }
  return sendJson(res, 404, { error: "Unbekannte API." });
}

/* ---------- Studien (persistiert in state.studies) ---------- */
function cleanChapter(c) {
  c = c && typeof c === "object" ? c : {};
  return {
    title: String(c.title || "Kapitel").trim().slice(0, 80) || "Kapitel",
    fen: String(c.fen || "").trim().slice(0, 200),
    moves: Array.isArray(c.moves)
      ? c.moves.slice(0, 300).map((m) => String(m).slice(0, 20))
      : String(c.moves || "").slice(0, 5000),
    comment: String(c.comment || "").slice(0, 1000),
  };
}
async function handleStudies(req, res, urlPath, query) {
  if (!Array.isArray(state.studies)) state.studies = [];
  if (req.method === "GET" && urlPath === "/api/studies") {
    const id = query.get("id");
    if (id) {
      const study = state.studies.find((s) => s.id === id);
      if (!study) return sendJson(res, 404, { error: "Studie nicht gefunden." });
      return sendJson(res, 200, { study });
    }
    const studies = [...state.studies].sort((a, b) => b.createdAt - a.createdAt).slice(0, 100);
    return sendJson(res, 200, { studies });
  }
  if (req.method === "POST" && urlPath === "/api/studies/create") {
    const u = authUser(req);
    if (!u) return sendJson(res, 401, { error: "Nicht angemeldet. Zum Erstellen einer Studie bitte einloggen." });
    const body = await readBody(req);
    const chapters = Array.isArray(body.chapters) ? body.chapters.slice(0, 50).map(cleanChapter) : [];
    const now = Date.now();
    const study = {
      id: crypto.randomBytes(6).toString("hex"),
      title: String(body.title || "Studie").trim().slice(0, 80) || "Studie",
      owner: u.name, author: u.name,
      chapters, createdAt: now, updatedAt: now,
    };
    state.studies.push(study);
    if (state.studies.length > 500) state.studies = state.studies.slice(-500);
    persist();
    return sendJson(res, 200, { study });
  }
  return sendJson(res, 404, { error: "Unbekannte API." });
}

async function handleApi(req, res, urlPath, query) {
  if (urlPath.startsWith("/api/room/")) return handleRoom(req, res, urlPath, query);
  if (urlPath === "/api/tournaments" || urlPath.startsWith("/api/tournaments/")) return handleTournaments(req, res, urlPath);
  if (urlPath === "/api/studies" || urlPath.startsWith("/api/studies/")) return handleStudies(req, res, urlPath, query);
  if (req.method === "GET" && urlPath === "/api/live") {
    cleanRooms();
    const now = Date.now();
    const games = [...rooms.values()]
      .filter((r) => { checkFlag(r, now); return r.status === "playing"; })
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, 50)
      .map((r) => ({
        code: r.code, tc: r.tcName, status: r.status, turn: r.s.turn,
        players: {
          w: r.players.w ? { name: r.players.w.name, elo: r.players.w.elo } : null,
          b: r.players.b ? { name: r.players.b.name, elo: r.players.b.elo } : null,
        },
        sans: r.sans, sansCount: r.sans.length, moveCount: r.sans.length, moves: r.sans.length,
        fen: E.toFEN(r.s),
        clocks: { w: clockLeft(r, "w", now), b: clockLeft(r, "b", now) },
        spectators: Array.isArray(r.spectators) ? r.spectators.length : 0,
        updatedAt: r.updatedAt,
      }));
    return sendJson(res, 200, { games });
  }
  if (req.method === "GET" && urlPath === "/api/rank") {
    const rank = Object.values(state.users).map(publicProfile)
      .sort((a, b) => b.elo - a.elo || b.wins - a.wins).slice(0, 50);
    return sendJson(res, 200, { rank });
  }
  if (req.method === "GET" && urlPath === "/api/rooms") {
    cleanRooms();
    const open = [...rooms.values()]
      .filter((r) => r.status === "waiting")
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, 30)
      .map((r) => {
        const hostColor = r.players.w ? "w" : "b";
        const host = r.players[hostColor];
        return { code: r.code, tc: r.tcName, host: host.name, elo: host.elo, freeColor: hostColor === "w" ? "b" : "w" };
      });
    return sendJson(res, 200, { rooms: open });
  }
  if (req.method === "GET" && urlPath === "/api/stats") {
    const users = Object.values(state.users);
    const roomList = [...rooms.values()];
    return sendJson(res, 200, {
      players: users.length,
      games: users.reduce((n, u) => n + (u.games || 0), 0),
      puzzles: users.reduce((n, u) => n + (u.puzzlesSolved || 0), 0),
      openRooms: roomList.filter((r) => r.status === "waiting").length,
      runningGames: roomList.filter((r) => r.status === "playing").length,
    });
  }
  if (req.method === "POST" && (urlPath === "/api/register" || urlPath === "/api/login")) {
    const body = await readBody(req);
    const name = String(body.name || "").trim().slice(0, 24);
    const email = String(body.email || "").trim().toLowerCase().slice(0, 120);
    const password = String(body.password || "");
    if (!name || password.length < 4) return sendJson(res, 400, { error: "Benutzername und Passwort (mind. 4 Zeichen) nötig." });
    let key = name.toLowerCase();
    if (urlPath === "/api/register") {
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return sendJson(res, 400, { error: "Bitte eine gültige E-Mail-Adresse eingeben." });
      if (state.users[key]) return sendJson(res, 409, { error: "Benutzername ist schon vergeben." });
      if (Object.values(state.users).some((u) => (u.email || "") === email)) return sendJson(res, 409, { error: "E-Mail ist schon registriert." });
      state.users[key] = makeUser(name, password, email);
    } else {
      let u = state.users[key];
      if (!u) { const found = Object.entries(state.users).find(([, x]) => (x.email || "") === name.toLowerCase()); if (found) { key = found[0]; u = found[1]; } }
      if (!u || !checkPassword(u, password)) return sendJson(res, 401, { error: "Benutzername/E-Mail oder Passwort falsch." });
    }
    const token = crypto.randomBytes(24).toString("hex");
    state.sessions[token] = key;
    persist();
    return sendJson(res, 200, { token, profile: publicProfile(state.users[key]) });
  }
  if (req.method === "POST" && urlPath === "/api/forgot") {
    const body = await readBody(req);
    const id = String(body.name || "").trim().toLowerCase();
    const found = Object.entries(state.users).find(([k, u]) => k === id || (u.email || "") === id);
    if (!found || !found[1].email) return sendJson(res, 404, { error: "Kein Konto mit diesem Benutzernamen / dieser E-Mail gefunden." });
    const code = String(crypto.randomInt(100000, 1000000));
    found[1].resetCode = hashPassword(code, found[1].salt); found[1].resetUntil = Date.now() + 15 * 60 * 1000; persist();
    return sendJson(res, 200, { code, message: "Dein Code zum Zurücksetzen (15 Minuten gültig): " + code });
  }
  if (req.method === "POST" && urlPath === "/api/reset") {
    const body = await readBody(req);
    const id = String(body.name || "").trim().toLowerCase(), code = String(body.code || ""), password = String(body.password || "");
    const found = Object.entries(state.users).find(([k, u]) => k === id || (u.email || "") === id);
    if (!found) return sendJson(res, 404, { error: "Konto nicht gefunden." });
    const u = found[1];
    if (password.length < 4) return sendJson(res, 400, { error: "Neues Passwort braucht mind. 4 Zeichen." });
    if (!u.resetCode || Date.now() > (u.resetUntil || 0) || hashPassword(code, u.salt) !== u.resetCode)
      return sendJson(res, 401, { error: "Code falsch oder abgelaufen." });
    u.salt = crypto.randomBytes(16).toString("hex"); u.hash = hashPassword(password, u.salt);
    delete u.resetCode; delete u.resetUntil; persist();
    return sendJson(res, 200, { message: "Passwort geändert. Du kannst dich jetzt anmelden." });
  }
  if (req.method === "GET" && urlPath === "/api/profile") {
    const u = authUser(req);
    if (!u) return sendJson(res, 401, { error: "Nicht angemeldet." });
    return sendJson(res, 200, { profile: publicProfile(u) });
  }
  if (req.method === "POST" && urlPath === "/api/score") {
    const u = authUser(req);
    if (!u) return sendJson(res, 401, { error: "Nicht angemeldet." });
    const body = await readBody(req);
    u.elo = clampInt(body.elo, 100, 3500, u.elo);
    u.puzzleElo = clampInt(body.puzzleElo, 100, 3500, u.puzzleElo);
    u.wins = clampInt(body.wins, 0, 100000, u.wins);
    u.losses = clampInt(body.losses, 0, 100000, u.losses);
    u.draws = clampInt(body.draws, 0, 100000, u.draws);
    u.games = clampInt(body.games, 0, 100000, u.games);
    u.puzzlesSolved = clampInt(body.puzzlesSolved, 0, 100000, u.puzzlesSolved);
    u.stormBest = clampInt(body.stormBest, 0, 100000, u.stormBest || 0);
    u.racerWins = clampInt(body.racerWins, 0, 100000, u.racerWins || 0);
    if (body.beaten && typeof body.beaten === "object") u.beaten = body.beaten;
    if (body.byCat && typeof body.byCat === "object") {
      u.byCat = u.byCat || {};
      for (const cat of ["ultrabullet","bullet","blitz","rapid","classical","correspondence","puzzle","storm","racer"]) {
        const c = body.byCat[cat];
        if (c && typeof c === "object") u.byCat[cat] = {
          elo: clampInt(c.elo, 100, 3500, 800), wins: clampInt(c.wins, 0, 100000, 0),
          losses: clampInt(c.losses, 0, 100000, 0), draws: clampInt(c.draws, 0, 100000, 0),
          games: clampInt(c.games, 0, 100000, 0),
        };
      }
    }
    u.playSeconds = clampInt(body.playSeconds, 0, 100000000, u.playSeconds || 0);
    u.tournamentPoints = clampInt(body.tournamentPoints, 0, 100000, u.tournamentPoints || 0);
    u.streakBest = clampInt(body.streakBest, 0, 100000, u.streakBest || 0);
    u.lastActive = Date.now();
    if (Array.isArray(body.recentGames)) u.recentGames = body.recentGames.slice(-30);
    if (body.catHistory && typeof body.catHistory === "object") u.catHistory = body.catHistory;
    if (Array.isArray(body.eloHistory))
      u.eloHistory = body.eloHistory.slice(-60).map((v) => clampInt(v, 100, 3500, 800));
    persist();
    return sendJson(res, 200, { profile: publicProfile(u) });
  }
  return sendJson(res, 404, { error: "Unbekannte API." });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    if (url.pathname.startsWith("/api/")) await handleApi(req, res, url.pathname, url.searchParams);
    else serveStatic(res, url.pathname);
  } catch (e) {
    sendJson(res, 500, { error: "Serverfehler." });
  }
});
initStorage().then(() => server.listen(PORT, () => console.log("SchachArena läuft auf Port " + PORT)));
