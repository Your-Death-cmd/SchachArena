"use strict";
/* SchachArena UI von vincent.code – Bots, Multiplayer, Puzzles, Storm, Racer, Statistiken */
const $ = (id) => document.getElementById(id);
const store = {
  get(k, d) { try { const v = localStorage.getItem("vc_" + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem("vc_" + k, JSON.stringify(v)); } catch (e) {} },
};
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function emptyCat() { return { elo: 800, wins: 0, losses: 0, draws: 0, games: 0 }; }
let profile = store.get("profile", null) || {
  name: "Du", elo: 800, puzzleElo: 800, wins: 0, losses: 0, draws: 0, games: 0,
  puzzlesSolved: 0, stormBest: 0, racerWins: 0, beaten: {},
  byCat: { bullet: emptyCat(), blitz: emptyCat(), rapid: emptyCat(), classical: emptyCat() },
  eloHistory: [800],
};
let token = store.get("token", null);
function toast(msg) { const t = $("toast"); t.textContent = msg; t.classList.remove("hidden"); setTimeout(() => t.classList.add("hidden"), 2800); }
function saveProfile(sync) {
  store.set("profile", profile);
  renderTop();
  if (sync !== false && token) {
    fetch("/api/score", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
      body: JSON.stringify(profile),
    }).catch(() => {});
  }
}
function renderTop() {
  $("topProfile").innerHTML = "<b>" + esc(profile.name) + "</b> · Elo " + profile.elo;
  $("topProfile").classList.toggle("hidden", !token);
  $("topLoginBtn").classList.toggle("hidden", !!token);
  $("topRegisterBtn").classList.toggle("hidden", !!token);
  $("myName").textContent = profile.name;
  $("mySub").textContent = "Elo " + profile.elo;
}

/* ---------- Navigation ---------- */
let currentView = "play";
function switchView(name) {
  currentView = name;
  for (const v of ["play", "game", "bots", "puzzles", "storm", "racer", "profile"])
    $("view-" + v).classList.toggle("hidden", v !== name);
  document.querySelectorAll("#bottomNav button").forEach((b) =>
    b.classList.toggle("active", b.dataset.view === name || (name === "game" && b.dataset.view === "play")));
  document.querySelectorAll("#topNav button").forEach((b) =>
    b.classList.toggle("active", b.dataset.nav === name || (name === "game" && b.dataset.nav === "play")));
  window.scrollTo(0, 0);
  if (name === "profile") renderProfile();
  if (name === "puzzles") renderPuzzleHome();
}
document.querySelectorAll("#bottomNav button").forEach((b) =>
  b.addEventListener("click", () => switchView(b.dataset.view)));
document.querySelectorAll(".mode-card").forEach((b) =>
  b.addEventListener("click", () => switchView(b.dataset.go)));
document.querySelectorAll("[data-nav]").forEach((b) =>
  b.addEventListener("click", () => {
    if (b.dataset.nav === "lobby") { switchView("play"); switchTab("lobby"); }
    else switchView(b.dataset.nav);
  }));
function goAuth(register) {
  switchView("profile");
  setTimeout(() => $(register ? "authName" : "authName").focus(), 60);
  toast(register ? "Name und Passwort wählen, dann Registrieren." : "Name und Passwort eingeben, dann Anmelden.");
}
$("topLoginBtn").onclick = () => goAuth(false);
$("topRegisterBtn").onclick = () => goAuth(true);
$("searchBtn").onclick = () => {
  const inp = $("searchInput");
  inp.classList.toggle("hidden");
  if (!inp.classList.contains("hidden")) inp.focus();
};
$("searchInput").addEventListener("keydown", (e) => {
  if (e.key !== "Enter") return;
  const q = e.target.value.trim().toLowerCase();
  if (!q) return;
  const bot = BOTS.find((b) => b.name.toLowerCase().includes(q));
  if (bot) { switchView("bots"); toast(bot.emoji + " " + bot.name + " (" + bot.rating + ") – tippe auf Spielen."); return; }
  if (q.includes("storm")) return switchView("storm");
  if (q.includes("racer") || q.includes("rennen")) return switchView("racer");
  if (q.includes("puzzle") || q.includes("aufgabe") || q.includes("rätsel")) return switchView("puzzles");
  if (q.includes("profil")) return switchView("profile");
  if (q.includes("lobby") || q.includes("zuschauen")) { switchView("play"); return switchTab("lobby"); }
  if (q.includes("fern")) { switchView("play"); return switchTab("correspondence"); }
  switchView("play");
  toast("Nichts gefunden – versuch z. B. Storm, Puzzle oder einen Bot-Namen.");
});

/* ---------- Brett zeichnen (überall gleich) ---------- */
/* Eigene SVG-Figuren (SchachArena-Design, keine fremden Assets).
   window.SA_PIECE_STYLE: "arena" (SVG, Standard) | classic | outline | letters */
function pieceSVG(t, c) {
  const fill = c === "w" ? "#f7f7f7" : "#2b2b2b";
  const line = c === "w" ? "#1a1a1a" : "#0d0d0d";
  const det  = c === "w" ? "#1a1a1a" : "#e8e8e8";
  const base = '<rect x="11" y="36.5" width="23" height="4.6" rx="2.2"/>';
  const shapes = {
    p: '<circle cx="22.5" cy="12.5" r="6"/>' +
       '<path d="M15.5 36.5 L18 23.5 Q22.5 21 27 23.5 L29.5 36.5 Z"/>' + base +
       '<path class="det" d="M16.5 28.5 Q22.5 30.5 28.5 28.5"/>',
    r: '<path d="M12 7.5 h5.2 v5 h3.6 V7.5 h3.4 v5 h3.6 V7.5 H33 V19 H12 Z"/>' +
       '<path d="M15 19 h15 l1.6 17.5 H13.4 Z"/>' + base +
       '<path class="det" d="M13.8 26.5 H31.2"/>',
    n: '<path d="M13.5 36.5 V28 C13.5 24 15.5 21 18.5 18.8 L14.5 11.5 L20.5 13.8 ' +
       'C22.5 9.8 26.5 6.8 30.5 7.8 L28.3 13.8 C31.2 16.8 32 21 32 26 V36.5 Z"/>' + base +
       '<circle class="detfill" cx="24" cy="15" r="1.5"/>' +
       '<path class="det" d="M17 24.5 Q21 21.5 25.5 22.5"/>',
    b: '<circle cx="22.5" cy="6.8" r="2.9"/>' +
       '<path d="M22.5 9.5 C28 14.5 31 18.5 31 23.5 C31 28.5 27.2 31.5 22.5 31.5 ' +
       'C17.8 31.5 14 28.5 14 23.5 C14 18.5 17 14.5 22.5 9.5 Z"/>' +
       '<path d="M15 36.5 Q22.5 32.5 30 36.5 Z"/>' + base +
       '<path class="det" d="M18.8 25.5 L26.2 18.2"/>',
    q: '<circle cx="9.5" cy="12.5" r="2.7"/><circle cx="16" cy="8.5" r="2.7"/>' +
       '<circle cx="22.5" cy="6.8" r="2.9"/><circle cx="29" cy="8.5" r="2.7"/>' +
       '<circle cx="35.5" cy="12.5" r="2.7"/>' +
       '<path d="M9.5 15 L13.5 28 L16.5 15.5 L22.5 29 L28.5 15.5 L31.5 28 L35.5 15 ' +
       'L33 33.5 Q22.5 37 12 33.5 Z"/>' + base +
       '<path class="det" d="M15.5 31 Q22.5 34 29.5 31"/>',
    k: '<path d="M21 3.5 h3 v3.8 h3.8 v3 H24 v3.8 h-3 v-3.8 h-3.8 v-3 H21 Z"/>' +
       '<path d="M12.5 33.5 C10.8 23.5 14.5 16.5 22.5 16.5 C30.5 16.5 34.2 23.5 32.5 33.5 ' +
       'Q22.5 36.8 12.5 33.5 Z"/>' + base +
       '<path class="det" d="M15.8 27.5 Q22.5 23.8 29.2 27.5"/>',
  };
  /* Jede Figur exakt in der Mitte des Kästchens: Die sichtbare Fläche
     (Bounding-Box inkl. Kontur) wird auf den viewBox-Mittelpunkt 22.5/22.5
     zentriert. Bauer/Turm/Springer sind kürzer und saßen sonst zu tief,
     der König minimal zu hoch. Horizontal sind alle schon mittig (11–34
     bzw. Dame 6.8–38.2, Mitte jeweils 22.5). */
  const dy = { p: -1.3, r: -1.8, n: -1.85, b: 0, q: 0, k: 0.2 }[t] || 0;
  return '<svg class="piece-svg" viewBox="0 0 45 45" preserveAspectRatio="xMidYMid meet" aria-hidden="true" ' +
    'fill="' + fill + '" stroke="' + line + '" stroke-width="1.6" ' +
    'stroke-linejoin="round" stroke-linecap="round">' +
    '<g transform="translate(0 ' + dy + ')">' + shapes[t] + '</g>' +
    '<style>.det{fill:none;stroke:' + det + ';stroke-width:1.5}' +
    '.detfill{fill:' + det + ';stroke:none}</style></svg>';
}
function pieceHTML(t, c) {
  const style = window.SA_PIECE_STYLE || "arena";
  if (style === "arena") return pieceSVG(t, c);
  /* Schrift-Figuren sitzen per Font-Metrik zu hoch im Feld; .piece-glyph
     schiebt die sichtbare Fläche in die Feldmitte (Buchstaben nicht). */
  return '<span class="piece-glyph' + (style === "letters" ? " letters" : "") + '">' + esc(GLYPH[t]) + '</span>';
}
function renderBoard(el, s, opts) {
  opts = opts || {};
  el.innerHTML = "";
  el.classList.add("sa-board");
  const order = [];
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) order.push(opts.flipped ? (7 - r) * 8 + (7 - f) : r * 8 + f);
  const kingSq = inCheck(s, s.turn) ? findKing(s.board, s.turn) : -1;
  const disp = (i) => { let f = i % 8, r = Math.floor(i / 8); if (opts.flipped) { f = 7 - f; r = 7 - r; } return [f, r]; };
  /* Zug-Animation nur einmal pro neuer Stellung (nicht bei Auswahl-Redraw) */
  let animKey = null;
  if (opts.lastMove) {
    animKey = opts.lastMove.from + "-" + opts.lastMove.to + ":" +
      s.board.map((p) => p ? p.c + p.t : ".").join("");
    if (el._saAnimKey === animKey) animKey = null; else el._saAnimKey = animKey;
  }
  for (const i of order) {
    const f = i % 8, r = Math.floor(i / 8);
    const sq = document.createElement("div");
    sq.dataset.sq = i;
    sq.className = "sq " + ((f + r) % 2 === 0 ? "light" : "dark");
    if (opts.lastMove && (opts.lastMove.from === i || opts.lastMove.to === i)) sq.classList.add("last");
    if (opts.selected === i) sq.classList.add("sel");
    if (opts.hintSq === i) sq.classList.add("hint-sq");
    if (i === kingSq) sq.classList.add("check");
    if (window.SA_COORDS !== false) {
      const showFile = opts.flipped ? r === 0 : r === 7;
      const showRank = opts.flipped ? f === 7 : f === 0;
      if (showFile) { const c = document.createElement("span"); c.className = "coord file"; c.textContent = FILES[f]; sq.appendChild(c); }
      if (showRank) { const c = document.createElement("span"); c.className = "coord rank"; c.textContent = 8 - r; sq.appendChild(c); }
    }
    if (opts.targets && opts.targets.includes(i)) {
      const d = document.createElement("div");
      d.className = s.board[i] ? "ring" : "dot";
      sq.appendChild(d);
    }
    const p = s.board[i];
    if (p) {
      const span = document.createElement("span");
      span.className = "piece " + p.c + (opts.selected === i ? " sel-piece" : "");
      span.innerHTML = pieceHTML(p.t, p.c);
      if (animKey && opts.lastMove.to === i) {
        const [tf, tr] = disp(i), [ff, fr] = disp(opts.lastMove.from);
        span.style.setProperty("--dx", ((ff - tf) * 100) + "%");
        span.style.setProperty("--dy", ((fr - tr) * 100) + "%");
        span.classList.add("slide-in");
      }
      sq.appendChild(span);
    }
    if (opts.onSquare) {
      sq.addEventListener("pointerdown", (e) => {
        if (e.button !== undefined && e.button !== 0) return;
        e.preventDefault();
        opts.onSquare(i);
        /* Ziehen mit der Maus: nur wenn die Figur jetzt ausgewählt ist */
        const selSq = el.querySelector(".sq.sel");
        if (!selSq || +selSq.dataset.sq !== i || !s.board[i]) return;
        const rect = selSq.getBoundingClientRect();
        const ghost = document.createElement("div");
        ghost.className = "drag-ghost";
        ghost.innerHTML = pieceHTML(s.board[i].t, s.board[i].c);
        ghost.style.width = ghost.style.height = rect.width + "px";
        let dragging = false;
        const move = (ev) => {
          if (!dragging && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 7) return;
          if (!dragging) { dragging = true; document.body.appendChild(ghost); selSq.classList.add("drag-src"); }
          ghost.style.left = (ev.clientX - rect.width / 2) + "px";
          ghost.style.top = (ev.clientY - rect.height / 2) + "px";
          el.querySelectorAll(".sq.drop-hover").forEach((x) => x.classList.remove("drop-hover"));
          const under = document.elementFromPoint(ev.clientX, ev.clientY);
          const t = under && under.closest ? under.closest(".sq") : null;
          if (t && el.contains(t)) t.classList.add("drop-hover");
        };
        const up = (ev) => {
          document.removeEventListener("pointermove", move);
          document.removeEventListener("pointerup", up);
          document.removeEventListener("pointercancel", up);
          ghost.remove();
          el.querySelectorAll(".sq.drop-hover,.sq.drag-src").forEach((x) =>
            x.classList.remove("drop-hover", "drag-src"));
          if (!dragging) return;
          const under = document.elementFromPoint(ev.clientX, ev.clientY);
          const t = under && under.closest ? under.closest(".sq") : null;
          if (t && el.contains(t) && +t.dataset.sq !== i) opts.onSquare(+t.dataset.sq);
        };
        document.addEventListener("pointermove", move);
        document.addEventListener("pointerup", up);
        document.addEventListener("pointercancel", up);
      });
    }
    el.appendChild(sq);
  }
}
function targetsFrom(s, from) {
  return legalMoves(s).filter((m) => m.from === from).map((m) => m.to);
}
let promoResolve = null;
function choosePromo(color) {
  return new Promise((resolve) => {
    promoResolve = resolve;
    const row = $("promoRow");
    row.innerHTML = "";
    for (const t of ["q", "r", "b", "n"]) {
      const b = document.createElement("button");
      b.innerHTML = pieceHTML(t, color);
      b.style.color = color === "w" ? "#fafafa" : "#111";
      b.onclick = () => { $("promoModal").classList.add("hidden"); promoResolve(t); };
      row.appendChild(b);
    }
    $("promoModal").classList.remove("hidden");
  });
}
/* Klick-Logik für ein Brett: gibt Funktion zurück, die Züge annimmt.
   getState() liefert Stellung, myColor Farbe, onMove(move) führt aus. */
function makeBoardClick(getState, myColor, onMove, redraw) {
  let selected = -1;
  return {
    get selected() { return selected; },
    reset() { selected = -1; },
    async click(i) {
      const s = getState();
      if (!s || s.turn !== myColor()) return;
      if (selected >= 0) {
        const cand = legalMoves(s).filter((m) => m.from === selected && m.to === i);
        if (cand.length) {
          let m = cand[0];
          if (cand.length > 1) {
            const promo = await choosePromo(myColor());
            m = cand.find((x) => x.promo === promo) || cand[0];
          }
          selected = -1;
          onMove(m);
          return;
        }
      }
      const p = s.board[i];
      selected = p && p.c === myColor() && i !== selected ? i : -1;
      redraw();
    },
  };
}

/* ---------- Spielzeiten ---------- */
const TCS = [
  { id: "1+0", base: 60, inc: 0, cat: "bullet", label: "Bullet" },
  { id: "2+1", base: 120, inc: 1, cat: "bullet", label: "Bullet" },
  { id: "3+0", base: 180, inc: 0, cat: "blitz", label: "Blitz" },
  { id: "3+2", base: 180, inc: 2, cat: "blitz", label: "Blitz" },
  { id: "5+0", base: 300, inc: 0, cat: "blitz", label: "Blitz" },
  { id: "5+3", base: 300, inc: 3, cat: "blitz", label: "Blitz" },
  { id: "10+0", base: 600, inc: 0, cat: "rapid", label: "Schnellschach" },
  { id: "10+5", base: 600, inc: 5, cat: "rapid", label: "Schnellschach" },
  { id: "15+10", base: 900, inc: 10, cat: "rapid", label: "Schnellschach" },
  { id: "30+0", base: 1800, inc: 0, cat: "classical", label: "Klassisch" },
  { id: "30+20", base: 1800, inc: 20, cat: "classical", label: "Klassisch" },
  { id: "∞", base: 0, inc: 0, cat: "classical", label: "Ohne Uhr" },
];
let selectedTc = TCS[5];
let pendingMode = "bot"; // 'bot' | 'room'
function parseTc(id) {
  const found = TCS.find((t) => t.id === id);
  if (found) return found;
  const m = /^(\d+)\+(\d+)$/.exec(String(id || ""));
  if (!m) return selectedTc;
  const base = Number(m[1]) * 60, inc = Number(m[2]);
  const cat = base < 180 ? "bullet" : base < 600 ? "blitz" : base < 1800 ? "rapid" : "classical";
  const label = cat === "bullet" ? "Bullet" : cat === "blitz" ? "Blitz" : cat === "rapid" ? "Schnellschach" : "Klassisch";
  return { id: m[1] + "+" + m[2], base, inc, cat, label };
}
function startWithTc(tc) {
  selectedTc = tc;
  renderTcGrid();
  if (pendingMode === "room") createRoom();
  else {
    const bot = BOTS.find((b) => b.id === $("quickBotSel").value) || BOTS[3];
    newBotGame(bot, $("colorSel").value, tc);
  }
}
function renderTcGrid() {
  const grid = $("tcGrid");
  grid.innerHTML = "";
  for (const tc of TCS.slice(0, 11)) {
    const b = document.createElement("button");
    b.className = "tc-btn" + (tc === selectedTc ? " active" : "");
    b.innerHTML = "<b>" + tc.id.replace("+", " + ") + "</b><span>" + tc.label + "</span>";
    b.onclick = () => startWithTc(tc);
    grid.appendChild(b);
  }
  const custom = document.createElement("button");
  custom.className = "tc-btn custom-tile";
  custom.innerHTML = "<b>Andere Spielzeit</b>";
  custom.onclick = () => { $("customTc").classList.toggle("hidden"); $("customMin").focus(); };
  grid.appendChild(custom);
  const corr = $("corrGrid");
  corr.innerHTML = "";
  for (const tc of [TCS[9], TCS[10], TCS[11]]) {
    const b = document.createElement("button");
    b.className = "tc-btn";
    b.innerHTML = "<b>" + (tc.id === "∞" ? "∞" : tc.id.replace("+", " + ")) + "</b><span>" + tc.label + "</span>";
    b.onclick = () => { selectedTc = tc; pendingMode = "room"; createRoom(); };
    corr.appendChild(b);
  }
}
function switchTab(name) {
  document.querySelectorAll(".home-tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === name));
  for (const t of ["quick", "lobby", "correspondence"])
    $("tab-" + t).classList.toggle("hidden", t !== name);
  if (name === "lobby") loadLobby();
}
document.querySelectorAll(".home-tab").forEach((b) =>
  b.addEventListener("click", () => switchTab(b.dataset.tab)));
$("newGameBtn").onclick = () => {
  $("setupPanel").classList.toggle("hidden");
  $("tcHint").textContent = "Farbe und Bot-Stärke wählen – oder direkt eine Spielzeit antippen.";
};
$("friendBtn").onclick = () => {
  pendingMode = "room";
  switchTab("quick");
  $("setupPanel").classList.remove("hidden");
  $("tcHint").textContent = "Spielzeit antippen – du erstellst eine Herausforderung für deinen Freund.";
  toast("Wähle eine Spielzeit für die Herausforderung 🌐");
  $("tcGrid").scrollIntoView({ behavior: "smooth", block: "center" });
};
$("computerBtn").onclick = () => {
  pendingMode = "bot";
  switchTab("quick");
  $("setupPanel").classList.remove("hidden");
  $("tcHint").textContent = "Spielzeit antippen – die Partie gegen einen Bot startet sofort.";
  toast("Wähle eine Spielzeit gegen den Computer 🤖");
  $("tcGrid").scrollIntoView({ behavior: "smooth", block: "center" });
};
function customTcFromInputs() {
  const min = Math.max(1, Math.min(180, Math.floor(Number($("customMin").value) || 0)));
  const inc = Math.max(0, Math.min(60, Math.floor(Number($("customInc").value) || 0)));
  return parseTc(min + "+" + inc);
}
$("customBotBtn").onclick = () => { pendingMode = "bot"; startWithTc(customTcFromInputs()); };
$("customRoomBtn").onclick = () => { pendingMode = "room"; startWithTc(customTcFromInputs()); };
async function loadLobby() {
  const list = $("lobbyList");
  try {
    const r = await fetch("/api/rooms");
    const d = await r.json();
    if (!d.rooms || !d.rooms.length) {
      list.innerHTML = "<p class='sub'>Gerade keine offenen Herausforderungen. Erstelle eine mit „Einen Freund herausfordern“!</p>";
      return;
    }
    list.innerHTML = "";
    for (const room of d.rooms) {
      const row = document.createElement("div");
      row.className = "lobby-row";
      row.innerHTML = "<div class='grow'><b>" + esc(room.host) + "</b> (" + room.elo + ")<p>" +
        esc(room.tc) + " · du spielst " + (room.freeColor === "w" ? "Weiß" : "Schwarz") + " · Code " + esc(room.code) + "</p></div>";
      const btn = document.createElement("button");
      btn.className = "btn";
      btn.textContent = "Spielen";
      btn.onclick = () => joinRoom(room.code);
      row.appendChild(btn);
      list.appendChild(row);
    }
  } catch (e) {
    list.innerHTML = "<p class='sub'>Lobby gerade nicht erreichbar.</p>";
  }
}
$("refreshLobbyBtn").onclick = loadLobby;
function fmtClock(sec) {
  if (sec === null || sec === undefined) return "∞";
  sec = Math.max(0, sec);
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  if (sec < 20) return m + ":" + String(s).padStart(2, "0") + "." + Math.floor((sec % 1) * 10);
  return m + ":" + String(s).padStart(2, "0");
}

/* ---------- Partie (Bot oder Multiplayer) ---------- */
let game = null; // {mode:'bot'|'room', s, myColor, flipped, tc, clocks:{w,b}, lastTick, sans, over, bot, room:{code,token}, pollTimer, resultCounted}
let clockTimer = null;
const gameClick = makeBoardClick(
  () => (game && !game.over ? game.s : null),
  () => game.myColor,
  (m) => playerMove(m),
  () => drawGame()
);
function say(text) {
  const el = $("speech");
  if (!text) { el.classList.add("hidden"); return; }
  el.textContent = text;
  el.classList.remove("hidden");
}
function startClock() {
  stopClock();
  clockTimer = setInterval(tickClock, 100);
}
function stopClock() { if (clockTimer) clearInterval(clockTimer); clockTimer = null; }
function tickClock() {
  if (!game || game.over || !game.tc.base) { drawClocks(); return; }
  const now = Date.now();
  if (game.mode === "bot") {
    const dt = (now - game.lastTick) / 1000;
    game.lastTick = now;
    game.clocks[game.s.turn] -= dt;
    if (game.clocks[game.s.turn] <= 0) {
      game.clocks[game.s.turn] = 0;
      endGame(game.s.turn === "w" ? "0-1" : "1-0", "Zeit abgelaufen");
    }
  }
  drawClocks();
}
function drawClocks() {
  if (!game) return;
  const mine = game.tc.base ? game.clocks[game.myColor] : null;
  const theirs = game.tc.base ? game.clocks[opp(game.myColor)] : null;
  const mc = $("myClock"), oc = $("oppClock");
  mc.textContent = fmtClock(mine);
  oc.textContent = fmtClock(theirs);
  mc.classList.toggle("active", !game.over && game.s.turn === game.myColor);
  oc.classList.toggle("active", !game.over && game.s.turn !== game.myColor);
  mc.classList.toggle("low", mine !== null && mine < 20 && !game.over);
  oc.classList.toggle("low", theirs !== null && theirs < 20 && !game.over);
}
function capturedText(s, myColor) {
  const start = { p: 8, n: 2, b: 2, r: 2, q: 1 };
  const count = { w: {}, b: {} };
  for (const p of s.board) if (p && p.t !== "k") count[p.c][p.t] = (count[p.c][p.t] || 0) + 1;
  let mine = "", theirs = "", diff = 0;
  for (const t of ["q", "r", "b", "n", "p"]) {
    const lostByMe = Math.max(0, start[t] - (count[myColor][t] || 0));
    const lostByOpp = Math.max(0, start[t] - (count[opp(myColor)][t] || 0));
    theirs += ('<span class="cap-piece">' + pieceHTML(t, myColor) + "</span>").repeat(lostByMe);
    mine += ('<span class="cap-piece">' + pieceHTML(t, opp(myColor)) + "</span>").repeat(lostByOpp);
    diff += (lostByOpp - lostByMe) * VAL[t] / 100;
  }
  return (mine ? "Du hast geschlagen: " + mine + "  " : "") +
    (theirs ? "Gegner: " + theirs + "  " : "") +
    (diff ? "(" + (diff > 0 ? "+" : "") + diff + ")" : "");
}
function drawGame() {
  if (!game) return;
  renderBoard($("board"), game.s, {
    flipped: game.flipped,
    selected: gameClick.selected,
    targets: gameClick.selected >= 0 ? targetsFrom(game.s, gameClick.selected) : [],
    lastMove: game.lastMove,
    hintSq: game.hintSq,
    onSquare: (i) => gameClick.click(i),
  });
  $("moveList").innerHTML = game.sans.map((san, i) =>
    i % 2 === 0 ? "<span><b>" + (i / 2 + 1) + ".</b> " + esc(san) + "</span>" : "<span>" + esc(san) + "</span>"
  ).join("");
  $("captured").innerHTML = capturedText(game.s, game.myColor);
  drawClocks();
}
function setStatus(text) { $("gameStatus").textContent = text; }

function newBotGame(bot, colorChoice, tc) {
  const myColor = colorChoice === "r" ? (Math.random() < 0.5 ? "w" : "b") : colorChoice;
  cleanupGame();
  game = {
    mode: "bot", s: startState(), myColor, flipped: myColor === "b", tc,
    clocks: { w: tc.base, b: tc.base }, lastTick: Date.now(),
    sans: [], over: false, bot, lastMove: null, hintSq: -1, thinking: false, resultCounted: false,
  };
  $("oppAvatar").textContent = bot.emoji;
  $("oppAvatar").style.background = bot.color;
  $("oppName").textContent = bot.name;
  $("oppSub").textContent = "Elo " + bot.rating + " · " + tc.id + " " + tc.label;
  $("analysis").classList.add("hidden");
  say(pick(bot.lines.start));
  setStatus(myColor === "w" ? "Du bist Weiß – dein Zug!" : "Du bist Schwarz – Bot beginnt …");
  switchView("game");
  drawGame();
  startClock();
  if (myColor === "b") setTimeout(botTurn, 700);
}
async function botTurn() {
  if (!game || game.over || game.mode !== "bot" || game.s.turn === game.myColor) return;
  game.thinking = true;
  const before = evaluate(game.s);
  const m = await engineBestMove(game.s, game.bot);
  game.thinking = false;
  if (!game || game.over || !m) return;
  applyGameMove(m);
  const after = evaluate(game.s);
  const st = gameStatus(game.s);
  if (!st.over) {
    if (inCheck(game.s, game.s.turn)) say(pick(game.bot.lines.check));
    else if (after - before > 150) say(pick(game.bot.lines.bad));
    else if (Math.random() < 0.3) say(pick(game.bot.lines.good));
    setStatus("Dein Zug!");
  }
}
function applyGameMove(m) {
  game.sans.push(moveSAN(game.s, m));
  game.s = applyMove(game.s, m);
  game.lastMove = { from: m.from, to: m.to };
  game.hintSq = -1;
  if (game.mode === "bot" && game.tc.base) game.clocks[opp(game.s.turn)] += game.tc.inc;
  game.lastTick = Date.now();
  drawGame();
  const st = gameStatus(game.s);
  if (st.over) endGame(st.result, st.reason);
}
async function playerMove(m) {
  if (!game || game.over) return;
  if (game.mode === "room") {
    const uci = sqName(m.from) + sqName(m.to) + (m.promo || "");
    try {
      const r = await fetch("/api/room/move", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: game.room.code, token: game.room.token, uci }),
      });
      const data = await r.json();
      if (data.room) syncRoom(data.room);
      if (!r.ok && data.error) toast(data.error);
    } catch (e) { toast("Verbindung weg – versuch es nochmal."); }
    return;
  }
  const before = evaluate(game.s);
  applyGameMove(m);
  if (game.over) return;
  const after = evaluate(game.s);
  if (after - before < -200 && Math.random() < 0.7) say(pick(game.bot.lines.playerGood));
  setStatus(game.bot.name + " denkt nach …");
  setTimeout(botTurn, 350 + Math.random() * 500);
}
function endGame(result, reason) {
  if (!game || game.over) return;
  game.over = true;
  stopClock();
  drawClocks();
  const myScore = result === "½-½" ? 0.5
    : (result === "1-0") === (game.myColor === "w") ? 1 : 0;
  const oppRating = game.mode === "bot" ? game.bot.rating : (game.oppElo || 800);
  let eloText = "";
  if (!game.resultCounted) {
    game.resultCounted = true;
    const delta = eloChange(profile.elo, oppRating, myScore, profile.games);
    profile.elo = Math.max(100, profile.elo + delta);
    profile.games++;
    if (myScore === 1) profile.wins++; else if (myScore === 0) profile.losses++; else profile.draws++;
    const cat = profile.byCat[game.tc.cat] || (profile.byCat[game.tc.cat] = emptyCat());
    cat.elo = Math.max(100, cat.elo + eloChange(cat.elo, oppRating, myScore, cat.games));
    cat.games++;
    if (myScore === 1) cat.wins++; else if (myScore === 0) cat.losses++; else cat.draws++;
    if (game.mode === "bot" && myScore === 1) profile.beaten[game.bot.id] = true;
    profile.eloHistory.push(profile.elo);
    if (profile.eloHistory.length > 60) profile.eloHistory.shift();
    saveProfile();
    eloText = " Elo " + (delta >= 0 ? "+" : "") + delta + " → " + profile.elo;
  }
  const title = myScore === 1 ? "🎉 Du gewinnst!" : myScore === 0 ? "😢 Du verlierst" : "🤝 Remis";
  setStatus(title + " (" + result + ", " + reason + ")." + eloText);
  if (game.mode === "bot")
    say(pick(myScore === 1 ? game.bot.lines.lose : myScore === 0 ? game.bot.lines.win : game.bot.lines.draw));
  drawGame();
}
function cleanupGame() {
  stopClock();
  if (game && game.pollTimer) clearInterval(game.pollTimer);
  game = null;
  gameClick.reset();
}
$("resignBtn").onclick = async () => {
  if (!game || game.over) return;
  if (game.mode === "room") {
    const r = await fetch("/api/room/resign", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: game.room.code, token: game.room.token }),
    }).catch(() => null);
    if (r) { const d = await r.json(); if (d.room) syncRoom(d.room); }
  } else endGame(game.myColor === "w" ? "0-1" : "1-0", "Aufgegeben");
};
$("drawBtn").onclick = async () => {
  if (!game || game.over) return;
  if (game.mode === "room") {
    const r = await fetch("/api/room/draw", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: game.room.code, token: game.room.token }),
    }).catch(() => null);
    if (r) {
      const d = await r.json();
      if (d.room) { syncRoom(d.room); if (!game.over) toast("Remis angeboten – warte auf Antwort."); }
    }
  } else {
    const ev = evaluate(game.s);
    const botScore = game.myColor === "w" ? -ev : ev;
    if (botScore < 120) endGame("½-½", "Remis vereinbart");
    else { say("Remis? Niemals, ich stehe besser! 😤"); toast(game.bot.name + " lehnt Remis ab."); }
  }
};
$("flipBtn").onclick = () => { if (game) { game.flipped = !game.flipped; drawGame(); } };
$("leaveBtn").onclick = () => { cleanupGame(); switchView("play"); };
$("analyzeBtn").onclick = async () => {
  if (!game) return;
  const box = $("analysis");
  box.classList.remove("hidden");
  box.textContent = "Stockfish analysiert …";
  const fen = toFEN(game.s);
  const r = await Stockfish.analyze(fen, 20, 1200);
  if (!r || !r.best) {
    const m = botChooseMove(game.s, { rating: 2400 });
    const ev = evaluate(game.s) / 100;
    box.innerHTML = "Eigene Engine (Stockfish lädt nicht): Bewertung <b>" +
      (ev > 0 ? "+" : "") + ev.toFixed(1) + "</b> für " + (game.s.turn === "w" ? "Weiß" : "Schwarz") +
      (m ? ", bester Zug <b>" + esc(moveSAN(game.s, m)) + "</b>" : "");
    if (m) { game.hintSq = m.to; drawGame(); }
    return;
  }
  const m = uciToMove(game.s, r.best);
  const evText = r.mate !== null && r.mate !== undefined
    ? "Matt in " + Math.abs(r.mate) + " für " + ((r.mate > 0) === (game.s.turn === "w") ? "Weiß" : "Schwarz")
    : "Bewertung " + ((r.evalCp / 100) > 0 ? "+" : "") + (r.evalCp / 100).toFixed(1) +
      " für " + (game.s.turn === "w" ? "Weiß" : "Schwarz");
  box.innerHTML = "🔍 Stockfish: " + evText +
    (m ? " · Bester Zug: <b>" + esc(moveSAN(game.s, m)) + "</b> (gold markiert)" : "");
  const cpWhite = game.s.turn === "w" ? r.evalCp : -r.evalCp;
  $("evalFill").style.height = Math.max(2, Math.min(98, 50 + cpWhite / 20)) + "%";
  if (m) { game.hintSq = m.to; drawGame(); }
};

/* ---------- Multiplayer ---------- */
function syncRoom(room) {
  if (!game || game.mode !== "room") return;
  game.s = parseFEN(room.fen);
  game.sans = room.sans;
  game.lastMove = room.lastMove;
  if (room.clocks.w !== null) game.clocks = { w: room.clocks.w, b: room.clocks.b };
  const oppPlayer = room.players[opp(game.myColor)];
  if (oppPlayer) {
    $("oppName").textContent = oppPlayer.name;
    $("oppSub").textContent = "Elo " + oppPlayer.elo + " · " + room.tc + " · Raum " + room.code;
    game.oppElo = oppPlayer.elo;
  }
  if (room.status === "waiting") setStatus("Warte auf deinen Freund … Code: " + room.code);
  else if (room.status === "playing") {
    if (room.drawOffer && room.drawOffer !== game.myColor)
      setStatus("🤝 Gegner bietet Remis an – tippe auf ½ Remis zum Annehmen!");
    else setStatus(game.s.turn === game.myColor ? "Dein Zug!" : "Gegner ist am Zug …");
  }
  drawGame();
  if (room.status === "over" && !game.over) endGame(room.result, room.reason);
}
function enterRoom(data, tc) {
  cleanupGame();
  game = {
    mode: "room", s: startState(), myColor: data.color, flipped: data.color === "b",
    tc, clocks: { w: tc.base, b: tc.base }, lastTick: Date.now(), sans: [], over: false,
    lastMove: null, hintSq: -1, resultCounted: false, oppElo: 800,
    room: { code: data.room.code, token: data.token }, pollTimer: null,
  };
  $("oppAvatar").textContent = "🌐";
  $("oppAvatar").style.background = "#37402c";
  $("oppName").textContent = "Warte auf Gegner …";
  $("oppSub").textContent = tc.id + " " + tc.label + " · Raum " + data.room.code;
  $("analysis").classList.add("hidden");
  say("");
  switchView("game");
  syncRoom(data.room);
  startClock();
  game.pollTimer = setInterval(async () => {
    if (!game || game.mode !== "room") return;
    try {
      const r = await fetch("/api/room/state?code=" + game.room.code + "&token=" + game.room.token);
      const d = await r.json();
      if (d.room) syncRoom(d.room);
    } catch (e) { /* kurz offline, weiter pollen */ }
  }, 1200);
}
async function createRoom() {
  try {
    const r = await fetch("/api/room/create", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: profile.name, elo: profile.elo, tc: selectedTc.id, color: $("colorSel").value }),
    });
    const data = await r.json();
    if (!r.ok) return toast(data.error || "Fehler");
    const link = location.origin + location.pathname + "?room=" + data.room.code;
    const info = $("roomInfo");
    info.classList.remove("hidden");
    info.innerHTML = "Raumcode: <span class='code'>" + data.room.code + "</span><br>" +
      "Link für deinen Freund:<br><a href='" + esc(link) + "'>" + esc(link) + "</a><br>" +
      "<button class='btn' id='copyLinkBtn'>📋 Link kopieren</button> " +
      "<button class='btn' id='enterRoomBtn'>▶ In den Raum</button>";
    $("copyLinkBtn").onclick = () => {
      if (navigator.clipboard) navigator.clipboard.writeText(link).then(() => toast("Link kopiert!"));
      else toast(link);
    };
    $("enterRoomBtn").onclick = () => enterRoom(data, selectedTc);
    toast("Raum erstellt! Schick den Link an deinen Freund.");
    $("setupPanel").classList.remove("hidden");
    $("roomInfo").scrollIntoView({ behavior: "smooth", block: "center" });
  } catch (e) { toast("Server nicht erreichbar."); }
}
$("createRoomBtn").onclick = () => { pendingMode = "room"; createRoom(); };
async function joinRoom(code) {
  try {
    const r = await fetch("/api/room/join", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, name: profile.name, elo: profile.elo }),
    });
    const data = await r.json();
    if (!r.ok) return toast(data.error || "Beitreten fehlgeschlagen");
    const tc = parseTc(data.room.tc);
    enterRoom(data, tc);
    toast("Partie startet – viel Glück! ♟️");
  } catch (e) { toast("Server nicht erreichbar."); }
}
$("joinRoomBtn").onclick = () => {
  const code = $("joinCode").value.trim().toUpperCase();
  if (code.length < 4) return toast("Bitte Raumcode eingeben.");
  joinRoom(code);
};

/* ---------- Bots & Schnellspiel ---------- */
function renderBots() {
  const list = $("botList");
  list.innerHTML = "";
  for (const bot of BOTS) {
    const card = document.createElement("div");
    card.className = "bot-card";
    card.innerHTML =
      "<div class='avatar' style='background:" + bot.color + "'>" + bot.emoji + "</div>" +
      "<div class='grow'><b>" + esc(bot.name) + "</b> " +
      (profile.beaten[bot.id] ? "<span class='beaten'>✓ schon besiegt</span>" : "") +
      "<p>" + esc(bot.desc) + "</p></div>" +
      "<div class='bot-rating'>" + bot.rating + "</div>";
    const btn = document.createElement("button");
    btn.className = "btn";
    btn.textContent = "Spielen";
    btn.onclick = () => newBotGame(bot, $("colorSel").value, selectedTc);
    card.appendChild(btn);
    list.appendChild(card);
  }
  const sel = $("quickBotSel");
  sel.innerHTML = BOTS.map((b) => "<option value='" + b.id + "'>" + b.emoji + " " + esc(b.name) + " (" + b.rating + ")</option>").join("");
  const nearest = BOTS.reduce((a, b) => Math.abs(b.rating - profile.elo) < Math.abs(a.rating - profile.elo) ? b : a);
  sel.value = nearest.id;
}
$("quickBotBtn").onclick = () => {
  const bot = BOTS.find((b) => b.id === $("quickBotSel").value) || BOTS[3];
  newBotGame(bot, $("colorSel").value, selectedTc);
};

/* ---------- Puzzles (normal, Storm, Racer teilen sich die Logik) ---------- */
function shuffledPuzzles() {
  const arr = PUZZLES.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
/* Ein Rätsel-Lauf: boardEl, onSolved(puzzle, mistakes), onWrong() */
function makePuzzleRunner(boardEl, msgEl, hooks) {
  let puzzle = null, s = null, step = 0, mistakes = 0, myColor = "w", done = true;
  const click = makeBoardClick(
    () => (done ? null : s),
    () => myColor,
    (m) => {
      const uci = sqName(m.from) + sqName(m.to) + (m.promo || "");
      if (uci === puzzle.sol[step]) {
        s = applyMove(s, m);
        step++;
        if (step >= puzzle.sol.length) {
          done = true;
          draw();
          hooks.onSolved(puzzle, mistakes);
          return;
        }
        // Gegner-Antwort aus der Lösung
        const reply = uciToMove(s, puzzle.sol[step]);
        if (reply) { s = applyMove(s, reply); step++; }
        if (step >= puzzle.sol.length) { done = true; draw(); hooks.onSolved(puzzle, mistakes); return; }
        msgEl.textContent = "✅ Richtig! Weiter …";
        draw();
      } else {
        mistakes++;
        msgEl.textContent = "❌ Das ist nicht der Zug. Nochmal!";
        hooks.onWrong && hooks.onWrong(puzzle);
        draw();
      }
    },
    () => draw()
  );
  function draw() {
    if (!s) return;
    renderBoard(boardEl, s, {
      flipped: myColor === "b",
      selected: click.selected,
      targets: click.selected >= 0 ? targetsFrom(s, click.selected) : [],
      onSquare: (i) => click.click(i),
    });
  }
  return {
    start(p) {
      puzzle = p; s = parseFEN(p.fen); step = 0; mistakes = 0; done = false;
      myColor = s.turn;
      click.reset();
      msgEl.textContent = (myColor === "w" ? "Weiß" : "Schwarz") + " am Zug – finde den besten Zug!";
      draw();
    },
    get puzzle() { return puzzle; },
    get done() { return done; },
  };
}

let currentPuzzle = null;
const puzzleRunner = makePuzzleRunner($("puzzleBoard"), $("puzzleMsg"), {
  onSolved(p, mistakes) {
    const score = mistakes === 0 ? 1 : 0.5;
    const delta = eloChange(profile.puzzleElo, p.rating, score, profile.puzzlesSolved);
    profile.puzzleElo = Math.max(100, profile.puzzleElo + delta);
    profile.puzzlesSolved++;
    saveProfile();
    $("puzzleMsg").textContent = "🎉 Gelöst! Puzzle-Elo " + (delta >= 0 ? "+" : "") + delta + " → " + profile.puzzleElo;
    $("puzzleNextBtn").classList.remove("hidden");
    renderPuzzleHome();
  },
  onWrong() {},
});
function startPuzzle(p) {
  currentPuzzle = p;
  $("puzzleArea").classList.remove("hidden");
  $("puzzleTitle").textContent = "🧩 " + p.title + " (" + p.rating + ")";
  $("puzzleNextBtn").classList.add("hidden");
  puzzleRunner.start(p);
  $("puzzleArea").scrollIntoView({ behavior: "smooth" });
}
function renderPuzzleHome() {
  $("puzzleSub").textContent = "Deine Puzzle-Elo: " + profile.puzzleElo +
    " · Gelöst: " + profile.puzzlesSolved + " · " + PUZZLES.length + " geprüfte Rätsel";
  const list = $("puzzleList");
  list.innerHTML = "";
  for (const p of PUZZLES) {
    const b = document.createElement("button");
    b.textContent = p.title + " · " + p.rating;
    b.onclick = () => startPuzzle(p);
    list.appendChild(b);
  }
}
$("dailyPuzzleBtn").onclick = () => {
  const day = Math.floor(Date.now() / 86400000);
  startPuzzle(PUZZLES[day % PUZZLES.length]);
};
$("randomPuzzleBtn").onclick = () => startPuzzle(pick(PUZZLES));
$("puzzleNextBtn").onclick = () => startPuzzle(pick(PUZZLES));
$("puzzleHintBtn").onclick = () => {
  if (currentPuzzle) $("puzzleMsg").textContent = "💡 " + currentPuzzle.hint;
};

/* ---------- Puzzle Storm ---------- */
let storm = null;
const stormRunner = makePuzzleRunner($("stormBoard"), $("stormMsg"), {
  onSolved(p, mistakes) {
    if (!storm || !storm.running) return;
    storm.solved++;
    storm.combo = mistakes === 0 ? storm.combo + 1 : 0;
    const points = 10 + Math.min(20, storm.combo * 2) + Math.round(p.rating / 100);
    storm.score += points;
    $("stormMsg").textContent = "✅ +" + points + " Punkte!";
    updateStormHud();
    setTimeout(() => { if (storm && storm.running) nextStormPuzzle(); }, 450);
  },
  onWrong() {
    if (!storm || !storm.running) return;
    storm.combo = 0;
    storm.endsAt -= 10000;
    $("stormMsg").textContent = "❌ Falsch! −10 Sekunden!";
    updateStormHud();
  },
});
function nextStormPuzzle() {
  if (storm.idx >= storm.queue.length) { storm.queue = shuffledPuzzles(); storm.idx = 0; }
  stormRunner.start(storm.queue[storm.idx++]);
}
function updateStormHud() {
  if (!storm) return;
  const left = Math.max(0, (storm.endsAt - Date.now()) / 1000);
  $("stormTime").textContent = fmtClock(left);
  $("stormScore").textContent = storm.score;
  $("stormCombo").textContent = storm.combo;
  $("stormSolved").textContent = storm.solved;
}
$("stormStartBtn").onclick = () => {
  storm = {
    running: true, score: 0, combo: 0, solved: 0, idx: 0,
    queue: shuffledPuzzles().sort((a, b) => a.rating - b.rating),
    endsAt: Date.now() + 180000, timer: null,
  };
  $("stormStartBtn").classList.add("hidden");
  nextStormPuzzle();
  updateStormHud();
  storm.timer = setInterval(() => {
    updateStormHud();
    if (Date.now() >= storm.endsAt) {
      clearInterval(storm.timer);
      storm.running = false;
      const best = profile.stormBest || 0;
      const isBest = storm.score > best;
      if (isBest) { profile.stormBest = storm.score; saveProfile(); }
      $("stormMsg").textContent = "🌪️ Storm vorbei! " + storm.solved + " Rätsel, " + storm.score +
        " Punkte." + (isBest ? " Neuer Rekord! 🏆" : " Rekord: " + best);
      $("stormStartBtn").textContent = "🌪️ Nochmal Storm";
      $("stormStartBtn").classList.remove("hidden");
    }
  }, 200);
};

/* ---------- Puzzle Racer ---------- */
let racer = null;
const RACER_BOTS = [
  { name: "🐤 Pieps", speed: 0.55 }, { name: "🦊 Fiete", speed: 0.8 },
  { name: "🥷 Nami", speed: 1.05 }, { name: "💻 Stocki", speed: 1.35 },
];
const racerRunner = makePuzzleRunner($("racerBoard"), $("racerMsg"), {
  onSolved() {
    if (!racer || !racer.running) return;
    racer.me++;
    drawRace();
    if (racer.me >= 10) return finishRace(true);
    $("racerMsg").textContent = "✅ " + racer.me + "/10 – weiter, weiter!";
    setTimeout(() => { if (racer && racer.running) nextRacerPuzzle(); }, 400);
  },
  onWrong() {
    if (!racer || !racer.running) return;
    $("racerMsg").textContent = "❌ Falsch – das kostet Zeit!";
  },
});
function nextRacerPuzzle() {
  if (racer.idx >= racer.queue.length) { racer.queue = shuffledPuzzles(); racer.idx = 0; }
  racerRunner.start(racer.queue[racer.idx++]);
}
function drawRace() {
  const track = $("raceTrack");
  if (!racer) { track.innerHTML = ""; return; }
  const rows = [{ name: "🏎️ Du", prog: racer.me, me: true }]
    .concat(racer.bots.map((b) => ({ name: b.name, prog: Math.floor(b.prog), me: false })));
  track.innerHTML = rows.map((r) =>
    "<div class='race-row" + (r.me ? " me" : "") + "'><div class='rname'>" + esc(r.name) + "</div>" +
    "<div class='race-bar'><div class='race-fill' style='width:" + Math.min(100, r.prog * 10) + "%'></div></div>" +
    "<div class='rprog'>" + Math.min(10, r.prog) + "/10</div></div>").join("");
}
function finishRace(won, winnerName) {
  if (!racer || !racer.running) return;
  racer.running = false;
  clearInterval(racer.timer);
  const secs = Math.round((Date.now() - racer.startedAt) / 1000);
  if (won) {
    profile.racerWins = (profile.racerWins || 0) + 1;
    saveProfile();
    $("racerMsg").textContent = "🏆 Du gewinnst das Rennen in " + secs + " Sekunden! Racer-Siege: " + profile.racerWins;
  } else {
    $("racerMsg").textContent = "🏁 " + winnerName + " war schneller! Du hattest " + racer.me + "/10. Nochmal?";
  }
  $("racerStartBtn").textContent = "🏎️ Nochmal Rennen";
  $("racerStartBtn").classList.remove("hidden");
  drawRace();
}
$("racerStartBtn").onclick = () => {
  racer = {
    running: true, me: 0, idx: 0, queue: shuffledPuzzles(),
    bots: RACER_BOTS.map((b) => ({ ...b, prog: 0 })),
    startedAt: Date.now(), timer: null,
  };
  $("racerStartBtn").classList.add("hidden");
  drawRace();
  nextRacerPuzzle();
  racer.timer = setInterval(() => {
    if (!racer.running) return;
    for (const b of racer.bots) {
      b.prog += b.speed * (0.5 + Math.random()) * 0.09;
      if (b.prog >= 10) return finishRace(false, b.name);
    }
    drawRace();
  }, 500);
};

/* ---------- Profil, Statistiken, Rangliste, Konto ---------- */
function eloChartSvg(history) {
  if (!history || history.length < 2)
    return "<p class='sub'>Spiele ein paar Partien, dann siehst du hier deine Elo-Kurve.</p>";
  const w = 560, h = 160, pad = 24;
  const min = Math.min(...history) - 20, max = Math.max(...history) + 20;
  const x = (i) => pad + (i / (history.length - 1)) * (w - 2 * pad);
  const y = (v) => h - pad - ((v - min) / (max - min)) * (h - 2 * pad);
  const pts = history.map((v, i) => x(i).toFixed(1) + "," + y(v).toFixed(1)).join(" ");
  return "<svg viewBox='0 0 " + w + " " + h + "' role='img' aria-label='Elo-Verlauf'>" +
    "<polyline points='" + pts + "' fill='none' stroke='#7fb539' stroke-width='3'/>" +
    history.map((v, i) => "<circle cx='" + x(i) + "' cy='" + y(v) + "' r='3.5' fill='#e8b93e'/>").join("") +
    "<text x='" + pad + "' y='14' fill='#a09d98' font-size='12'>max " + Math.max(...history) + "</text>" +
    "<text x='" + pad + "' y='" + (h - 6) + "' fill='#a09d98' font-size='12'>min " + Math.min(...history) + "</text></svg>";
}
function renderProfile() {
  const p = profile;
  const winRate = p.games ? Math.round((p.wins / p.games) * 100) : 0;
  const catNames = { bullet: "🚀 Bullet", blitz: "⚡ Blitz", rapid: "🐢 Rapid", classical: "🏛️ Klassisch" };
  const catRows = Object.keys(catNames).map((cat) => {
    const c = p.byCat[cat] || emptyCat();
    return "<tr><td>" + catNames[cat] + "</td><td><b>" + c.elo + "</b></td><td>" + c.games +
      "</td><td>" + c.wins + "S / " + c.draws + "R / " + c.losses + "N</td></tr>";
  }).join("");
  $("profileBox").innerHTML =
    "<div class='stat-cards'>" +
    "<div><b>" + p.elo + "</b><span>Elo gesamt</span></div>" +
    "<div><b>" + p.puzzleElo + "</b><span>Puzzle-Elo</span></div>" +
    "<div><b>" + p.games + "</b><span>Partien</span></div>" +
    "<div><b>" + p.wins + " / " + p.draws + " / " + p.losses + "</b><span>Sieg / Remis / Niederlage</span></div>" +
    "<div><b>" + winRate + " %</b><span>Siegquote</span></div>" +
    "<div><b>" + p.puzzlesSolved + "</b><span>Puzzles gelöst</span></div>" +
    "<div><b>" + (p.stormBest || 0) + "</b><span>Storm-Rekord</span></div>" +
    "<div><b>" + (p.racerWins || 0) + "</b><span>Racer-Siege</span></div>" +
    "<div><b>" + Object.keys(p.beaten || {}).length + " / " + BOTS.length + "</b><span>Bots besiegt</span></div>" +
    "</div>" +
    "<div class='card'><h2>⏱ Elo nach Spielzeit</h2><table class='stats'>" +
    "<tr><th>Modus</th><th>Elo</th><th>Partien</th><th>Bilanz</th></tr>" + catRows + "</table></div>";
  if ($("eloChart")) $("eloChart").innerHTML = eloChartSvg(p.eloHistory);
  $("authInfo").textContent = token
    ? "Angemeldet als " + p.name + " – Statistiken werden auf dem Server gespeichert."
    : "Mit Konto werden Elo und Statistiken auf dem Server gespeichert und du erscheinst in der Rangliste. Ohne Konto geht alles auch als Gast.";
  $("logoutBtn").classList.toggle("hidden", !token);
  loadRank();
}
async function loadRank() {
  try {
    const r = await fetch("/api/rank");
    const data = await r.json();
    if (!data.rank || !data.rank.length) {
      $("rankList").innerHTML = "<p class='sub'>Noch keine Konten in der Rangliste. Registriere dich und sei Platz 1! 🏆</p>";
      return;
    }
    const medals = ["🥇", "🥈", "🥉"];
    $("rankList").innerHTML = data.rank.map((u, i) =>
      "<div class='rank-row'><div class='pos'>" + (medals[i] || (i + 1) + ".") + "</div>" +
      "<div class='grow'><b>" + esc(u.name) + "</b><br><span class='sub'>" + u.games + " Partien · " +
      u.wins + " Siege · Puzzle " + u.puzzleElo + "</span></div>" +
      "<b>" + u.elo + "</b></div>").join("");
  } catch (e) {
    $("rankList").textContent = "Rangliste gerade nicht erreichbar.";
  }
}
async function auth(endpoint) {
  const name = $("authName").value.trim();
  const password = $("authPass").value;
  if (!name || password.length < 4) return toast("Name und Passwort (mind. 4 Zeichen) eingeben.");
  try {
    const r = await fetch(endpoint, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, password }),
    });
    const data = await r.json();
    if (!r.ok) return toast(data.error || "Fehler");
    token = data.token;
    store.set("token", token);
    profile = Object.assign(profile, data.profile);
    if (!profile.byCat) profile.byCat = { bullet: emptyCat(), blitz: emptyCat(), rapid: emptyCat(), classical: emptyCat() };
    saveProfile(false);
    renderBots();
    renderProfile();
    toast("Willkommen, " + profile.name + "! ♟️");
  } catch (e) { toast("Server nicht erreichbar."); }
}
$("loginBtn").onclick = () => auth("/api/login");
$("registerBtn").onclick = () => auth("/api/register");
$("logoutBtn").onclick = () => {
  token = null;
  store.set("token", null);
  renderTop();
  renderProfile();
  toast("Abgemeldet. Du spielst als Gast weiter.");
};
async function loadHomeNumbers() {
  try {
    const r = await fetch("/api/stats");
    const d = await r.json();
    $("homePlayers").textContent = Number(d.players || 0).toLocaleString("de-DE");
    $("homeGames").textContent = Number(d.runningGames || 0).toLocaleString("de-DE");
  } catch (e) { /* Zahlen bleiben auf – */ }
}

/* ---------- Start ---------- */
renderTcGrid();
renderBots();
renderTop();
renderPuzzleHome();
loadHomeNumbers();
renderBoard($("stormBoard"), startState(), {});
renderBoard($("racerBoard"), startState(), {});
drawRace();
const roomParam = new URLSearchParams(location.search).get("room");
if (roomParam) {
  $("joinCode").value = roomParam.toUpperCase();
  toast("Du wurdest in einen Raum eingeladen! Tippe auf „Beitreten“.");
}
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
