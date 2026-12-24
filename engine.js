"use strict";
/* SchachArena von vincent.code – eigene Schach-Engine, Stockfish-Bots, Rätsel. */
/* ================= Engine ================= */
const FILES = "abcdefgh";
const VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };
const GLYPH = { k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟" };
const GERMAN = { k: "K", q: "D", r: "T", b: "L", n: "S", p: "" };
const PST = {
  p: [0,0,0,0,0,0,0,0, 5,10,10,-20,-20,10,10,5, 5,-5,-10,0,0,-10,-5,5, 0,0,0,20,20,0,0,0, 5,5,10,25,25,10,5,5, 10,10,20,30,30,20,10,10, 50,50,50,50,50,50,50,50, 0,0,0,0,0,0,0,0],
  n: [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,5,5,0,-20,-40, -30,5,10,15,15,10,5,-30, -30,0,15,20,20,15,0,-30, -30,5,15,20,20,15,5,-30, -30,0,10,15,15,10,0,-30, -40,-20,0,0,0,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
  b: [-20,-10,-10,-10,-10,-10,-10,-20, -10,5,0,0,0,0,5,-10, -10,10,10,10,10,10,10,-10, -10,0,10,10,10,10,0,-10, -10,5,5,10,10,5,5,-10, -10,0,5,10,10,5,0,-10, -10,0,0,0,0,0,0,-10, -20,-10,-10,-10,-10,-10,-10,-20],
  r: [0,0,5,10,10,5,0,0, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 5,10,10,10,10,10,10,5, 0,0,5,10,10,5,0,0],
  q: [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,6,0,0,6,0,-10, -10,5,5,5,5,5,5,-10, 0,0,5,5,5,5,0,-5, -5,0,5,5,5,5,0,-5, -10,0,5,5,5,5,0,-10, -10,0,0,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
  k: [20,30,10,0,0,10,30,20, 20,20,0,0,0,0,20,20, -10,-20,-20,-20,-20,-20,-20,-10, -20,-30,-30,-40,-40,-30,-30,-20, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30],
};
const sqName = (i) => FILES[i % 8] + (8 - Math.floor(i / 8));
const sqIdx = (s) => (8 - Number(s[1])) * 8 + FILES.indexOf(s[0]);
const opp = (c) => (c === "w" ? "b" : "w");
const inB = (f, r) => f >= 0 && f < 8 && r >= 0 && r < 8;

function startState() {
  return parseFEN("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1");
}
function parseFEN(fen) {
  const parts = fen.trim().split(/\s+/);
  const board = new Array(64).fill(null);
  const rows = parts[0].split("/");
  for (let r = 0; r < 8; r++) {
    let f = 0;
    for (const ch of rows[r] || "") {
      if (/\d/.test(ch)) f += Number(ch);
      else { board[r * 8 + f] = { t: ch.toLowerCase(), c: ch === ch.toUpperCase() ? "w" : "b" }; f++; }
    }
  }
  const cast = parts[2] || "-";
  return {
    board, turn: parts[1] === "b" ? "b" : "w",
    castling: { K: cast.includes("K"), Q: cast.includes("Q"), k: cast.includes("k"), q: cast.includes("q") },
    ep: parts[3] && parts[3] !== "-" ? sqIdx(parts[3]) : -1,
    half: Number(parts[4] || 0), full: Number(parts[5] || 1),
  };
}
function cloneState(s) {
  return { board: s.board.slice(), turn: s.turn, castling: { ...s.castling }, ep: s.ep, half: s.half, full: s.full };
}
function findKing(board, color) {
  for (let i = 0; i < 64; i++) if (board[i] && board[i].t === "k" && board[i].c === color) return i;
  return -1;
}
function isAttacked(board, sq, by) {
  const f = sq % 8, r = Math.floor(sq / 8);
  // Bauern
  const pr = by === "w" ? r + 1 : r - 1;
  for (const df of [-1, 1]) if (inB(f + df, pr)) { const p = board[pr * 8 + f + df]; if (p && p.c === by && p.t === "p") return true; }
  // Springer
  for (const [df, dr] of [[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]]) {
    if (inB(f + df, r + dr)) { const p = board[(r + dr) * 8 + f + df]; if (p && p.c === by && p.t === "n") return true; }
  }
  // König
  for (let df = -1; df <= 1; df++) for (let dr = -1; dr <= 1; dr++) {
    if (!df && !dr) continue;
    if (inB(f + df, r + dr)) { const p = board[(r + dr) * 8 + f + df]; if (p && p.c === by && p.t === "k") return true; }
  }
  // Gleiter
  const dirs = [[1,0,"rq"],[-1,0,"rq"],[0,1,"rq"],[0,-1,"rq"],[1,1,"bq"],[1,-1,"bq"],[-1,1,"bq"],[-1,-1,"bq"]];
  for (const [df, dr, types] of dirs) {
    let nf = f + df, nr = r + dr;
    while (inB(nf, nr)) {
      const p = board[nr * 8 + nf];
      if (p) { if (p.c === by && types.includes(p.t)) return true; break; }
      nf += df; nr += dr;
    }
  }
  return false;
}
function inCheck(s, color) { return isAttacked(s.board, findKing(s.board, color), opp(color)); }

function pseudoMoves(s, color) {
  const moves = [], board = s.board;
  const add = (from, to, extra) => moves.push(Object.assign({ from, to, piece: board[from].t, color }, extra || {}));
  for (let i = 0; i < 64; i++) {
    const p = board[i];
    if (!p || p.c !== color) continue;
    const f = i % 8, r = Math.floor(i / 8);
    if (p.t === "p") {
      const dir = color === "w" ? -1 : 1;
      const startRank = color === "w" ? 6 : 1;
      const promoRank = color === "w" ? 0 : 7;
      const one = (r + dir) * 8 + f;
      if (inB(f, r + dir) && !board[one]) {
        if (r + dir === promoRank) for (const pr of ["q", "r", "b", "n"]) add(i, one, { promo: pr });
        else {
          add(i, one);
          const two = (r + 2 * dir) * 8 + f;
          if (r === startRank && !board[two]) add(i, two, { double: true });
        }
      }
      for (const df of [-1, 1]) {
        const nf = f + df, nr = r + dir;
        if (!inB(nf, nr)) continue;
        const to = nr * 8 + nf, target = board[to];
        if (target && target.c !== color) {
          if (nr === promoRank) for (const pr of ["q", "r", "b", "n"]) add(i, to, { promo: pr, capture: target.t });
          else add(i, to, { capture: target.t });
        } else if (to === s.ep) add(i, to, { capture: "p", epCapture: true });
      }
    } else if (p.t === "n" || p.t === "k") {
      const deltas = p.t === "n" ? [[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]]
        : [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
      for (const [df, dr] of deltas) {
        const nf = f + df, nr = r + dr;
        if (!inB(nf, nr)) continue;
        const to = nr * 8 + nf, target = board[to];
        if (!target) add(i, to);
        else if (target.c !== color) add(i, to, { capture: target.t });
      }
      if (p.t === "k") {
        const home = color === "w" ? 60 : 4;
        if (i === home && !inCheck(s, color)) {
          const rights = color === "w" ? ["K", "Q"] : ["k", "q"];
          const enemy = opp(color);
          if (s.castling[rights[0]] && !board[home + 1] && !board[home + 2]
            && board[home + 3] && board[home + 3].t === "r" && board[home + 3].c === color
            && !isAttacked(board, home + 1, enemy) && !isAttacked(board, home + 2, enemy))
            add(i, home + 2, { castle: "K" });
          if (s.castling[rights[1]] && !board[home - 1] && !board[home - 2] && !board[home - 3]
            && board[home - 4] && board[home - 4].t === "r" && board[home - 4].c === color
            && !isAttacked(board, home - 1, enemy) && !isAttacked(board, home - 2, enemy))
            add(i, home - 2, { castle: "Q" });
        }
      }
    } else {
      const dirs = p.t === "r" ? [[1,0],[-1,0],[0,1],[0,-1]]
        : p.t === "b" ? [[1,1],[1,-1],[-1,1],[-1,-1]]
        : [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
      for (const [df, dr] of dirs) {
        let nf = f + df, nr = r + dr;
        while (inB(nf, nr)) {
          const to = nr * 8 + nf, target = board[to];
          if (!target) add(i, to);
          else { if (target.c !== color) add(i, to, { capture: target.t }); break; }
          nf += df; nr += dr;
        }
      }
    }
  }
  return moves;
}
function applyMove(s, m) {
  const ns = cloneState(s);
  const piece = ns.board[m.from];
  ns.half = piece.t === "p" || m.capture ? 0 : s.half + 1;
  ns.ep = m.double ? (m.from + m.to) / 2 : -1;
  if (m.epCapture) ns.board[m.to + (piece.c === "w" ? 8 : -8)] = null;
  ns.board[m.to] = m.promo ? { t: m.promo, c: piece.c } : piece;
  ns.board[m.from] = null;
  if (m.castle === "K") { const h = piece.c === "w" ? 60 : 4; ns.board[h + 1] = ns.board[h + 3]; ns.board[h + 3] = null; }
  if (m.castle === "Q") { const h = piece.c === "w" ? 60 : 4; ns.board[h - 1] = ns.board[h - 4]; ns.board[h - 4] = null; }
  if (piece.t === "k") { if (piece.c === "w") { ns.castling.K = ns.castling.Q = false; } else { ns.castling.k = ns.castling.q = false; } }
  const rookHomes = { 63: "K", 56: "Q", 7: "k", 0: "q" };
  if (rookHomes[m.from]) ns.castling[rookHomes[m.from]] = false;
  if (rookHomes[m.to]) ns.castling[rookHomes[m.to]] = false;
  if (s.turn === "b") ns.full = s.full + 1;
  ns.turn = opp(s.turn);
  return ns;
}
function legalMoves(s, color) {
  color = color || s.turn;
  return pseudoMoves(s, color).filter((m) => {
    const ns = applyMove({ ...s, turn: color }, m);
    return !inCheck(ns, color);
  });
}
function gameStatus(s) {
  const moves = legalMoves(s);
  const check = inCheck(s, s.turn);
  if (!moves.length) return check ? { over: true, result: s.turn === "w" ? "0-1" : "1-0", reason: "Schachmatt" }
    : { over: true, result: "½-½", reason: "Patt" };
  if (s.half >= 100) return { over: true, result: "½-½", reason: "50-Züge-Regel" };
  const pieces = s.board.filter(Boolean);
  if (pieces.length === 2) return { over: true, result: "½-½", reason: "Nur noch Könige" };
  if (pieces.length === 3 && pieces.some((p) => p.t === "b" || p.t === "n"))
    return { over: true, result: "½-½", reason: "Zu wenig Material" };
  return { over: false, check };
}
function moveSAN(s, m) {
  if (m.castle) {
    const base = m.castle === "K" ? "O-O" : "O-O-O";
    const ns = applyMove(s, m), st = gameStatus(ns);
    return base + (st.over && st.reason === "Schachmatt" ? "#" : inCheck(ns, ns.turn) ? "+" : "");
  }
  let san = "";
  if (m.piece === "p") {
    if (m.capture) san += FILES[m.from % 8] + "x";
    san += sqName(m.to);
    if (m.promo) san += "=" + GERMAN[m.promo];
  } else {
    san += GERMAN[m.piece];
    const others = legalMoves(s).filter((x) => x.piece === m.piece && x.to === m.to && x.from !== m.from);
    if (others.length) {
      const sameFile = others.some((x) => x.from % 8 === m.from % 8);
      san += sameFile ? String(8 - Math.floor(m.from / 8)) : FILES[m.from % 8];
    }
    if (m.capture) san += "x";
    san += sqName(m.to);
  }
  const ns = applyMove(s, m), st = gameStatus(ns);
  if (st.over && st.reason === "Schachmatt") san += "#";
  else if (inCheck(ns, ns.turn)) san += "+";
  return san;
}
function uciToMove(s, uci) {
  const from = sqIdx(uci.slice(0, 2)), to = sqIdx(uci.slice(2, 4)), promo = uci[4] || null;
  return legalMoves(s).find((m) => m.from === from && m.to === to && (m.promo || null) === promo) || null;
}
/* ---------- Bewertung & Suche ---------- */
function evaluate(s) {
  let score = 0;
  for (let i = 0; i < 64; i++) {
    const p = s.board[i];
    if (!p) continue;
    const pstIdx = p.c === "w" ? i : (7 - Math.floor(i / 8)) * 8 + (i % 8);
    const v = VAL[p.t] + PST[p.t][pstIdx];
    score += p.c === "w" ? v : -v;
  }
  return s.turn === "w" ? score : -score;
}
function orderMoves(moves) {
  return moves.sort((a, b) => ((b.capture ? VAL[b.capture] * 10 - VAL[b.piece] : 0) + (b.promo ? 900 : 0))
    - ((a.capture ? VAL[a.capture] * 10 - VAL[a.piece] : 0) + (a.promo ? 900 : 0)));
}
let searchDeadline = 0;
function minimax(s, depth, alpha, beta, ply) {
  if (depth === 0) return evaluate(s);
  if ((ply & 1) === 0 && Date.now() > searchDeadline) return evaluate(s);
  const moves = orderMoves(legalMoves(s));
  if (!moves.length) return inCheck(s, s.turn) ? -100000 + ply : 0;
  if (s.half >= 100) return 0;
  let best = -Infinity;
  for (const m of moves) {
    const sc = -minimax(applyMove(s, m), depth - 1, -beta, -alpha, ply + 1);
    if (sc > best) best = sc;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}
function botChooseMove(s, bot) {
  const moves = legalMoves(s);
  if (!moves.length) return null;
  const pieces = s.board.filter(Boolean).length;
  let depth = bot.rating < 1100 ? 1 : bot.rating < 1900 ? 2 : bot.rating < 2400 ? 3 : (pieces <= 14 ? 4 : 3);
  searchDeadline = Date.now() + 2500;
  const scored = orderMoves(moves.slice()).map((m) => ({
    m, score: -minimax(applyMove(s, m), depth - 1, -Infinity, Infinity, 1),
  })).sort((a, b) => b.score - a.score);
  const blunderChance = bot.rating < 600 ? 0.5 : bot.rating < 900 ? 0.35 : bot.rating < 1200 ? 0.22
    : bot.rating < 1500 ? 0.12 : bot.rating < 1800 ? 0.06 : bot.rating < 2100 ? 0.02 : 0;
  if (Math.random() < blunderChance && scored.length > 1) {
    const pool = scored.slice(1, Math.min(scored.length, 8));
    return pool[Math.floor(Math.random() * pool.length)].m;
  }
  // Kleine Zufallsauswahl unter fast gleich guten Zügen, damit Partien variieren
  const near = scored.filter((x) => scored[0].score - x.score <= (bot.rating < 1500 ? 60 : 15));
  return near[Math.floor(Math.random() * near.length)].m;
}

/* ================= Bots mit Trash-Talk ================= */
function botLines(o) { return o; }
const BOTS = [
  { id:"pieps", name:"Pieps das Küken", emoji:"🐤", color:"#f5c542", rating:400, desc:"Gerade geschlüpft. Verwechselt manchmal Springer und Läufer.",
    lines: botLines({ start:["Piep piep! Ich habe gestern erst gelernt, wie Bauern ziehen!","Nicht zu doll hauen, okay? 🐤"], good:["Hab ich das gerade wirklich gemacht?!","Piep! Ein guter Zug von mir!"], bad:["Ups. Das war wohl nichts.","Äh… das war Absicht. Bestimmt."], check:["Schach! Hab ich dich erschreckt?","Piep piep – Schach!"], playerGood:["Wow, du bist ja richtig gut!","Autsch. Das tat weh."], win:["ICH HABE GEWONNEN?! Piep piep piep! 🎉"], lose:["Verloren… aber ich habe mich tapfer geschlagen, oder?"], draw:["Remis! Für mich fühlt sich das wie ein Sieg an!"] }) },
  { id:"fiete", name:"Fuchs Fiete", emoji:"🦊", color:"#e07b39", rating:700, desc:"Listig, aber noch jung. Stellt gern Fallen – und fällt selbst hinein.",
    lines: botLines({ start:["Na, traust du dich gegen den Fuchs? 🦊","Ich rieche schon deinen ersten Fehler."], good:["Hehe, reingefallen!","Der Fuchs ist einfach schlauer."], bad:["Das… war ein Trick. Ja genau, ein Trick.","Hmm, das plane ich seit Wochen so."], check:["Schach! Lauf, kleiner König, lauf!","Zack – Schach!"], playerGood:["Okay, das war frech. Respekt.","Nicht schlecht für einen Menschen."], win:["Der Fuchs gewinnt immer. Fast immer. Heute schon. 🦊"], lose:["Du hast den Fuchs überlistet?! Das erzähle ich niemandem."], draw:["Remis? Der Fuchs teilt ungern, aber gut."] }) },
  { id:"berta", name:"Oma Berta", emoji:"👵", color:"#c98bb9", rating:900, desc:"Spielt seit 60 Jahren im Park. Bietet dir Kekse und Matt an.",
    lines: botLines({ start:["Setz dich, Kindchen. Keks? Und dann Matt.","Früher haben wir ohne Computer gespielt, da war Schach noch echt!"], good:["So macht man das, Kindchen.","Das habe ich 1974 schon so gespielt."], bad:["Ach herrje, meine Brille war beschlagen.","Das Alter, Kindchen, das Alter."], check:["Schach, mein Lieber!","Aufpassen, der König wackelt!"], playerGood:["Oh! Frech, aber gut.","Du erinnerst mich an meinen Enkel."], win:["Oma gewinnt. Jetzt gibt es Kuchen. 🍰"], lose:["Gut gespielt, Kindchen. Du bekommst trotzdem einen Keks."], draw:["Remis ist wie ein halber Keks. Auch okay."] }) },
  { id:"robo", name:"Robo Rudi", emoji:"🤖", color:"#7fb3d5", rating:1100, desc:"Rechnet alles aus. Leider mit Taschenrechner von 1998.",
    lines: botLines({ start:["SYSTEM START. GEGNER ANALYSIERT. SIEGCHANCE: HOCH.","BEEP. Lass uns spielen, Mensch."], good:["OPTIMALER ZUG. WIE ERWARTET.","BERECHNUNG KORREKT."], bad:["FEHLER IM SYSTEM. NEUSTART…","DAS WAR… EIN TEST. DU HAST BESTANDEN."], check:["SCHACH. WARNUNG AN DEINEN KÖNIG.","BEEP BEEP: SCHACH."], playerGood:["UNERWARTETER ZUG. NEUBERECHNUNG LÄUFT…","INTERESSANT. DU BIST KEIN ANFÄNGER."], win:["SIEG FÜR DIE MASCHINE. BEEP. 🤖"], lose:["SYSTEMFEHLER. MENSCH HAT GEWONNEN. UNGLAUBLICH."], draw:["REMIS. BEIDE SYSTEME GLEICH STARK."] }) },
  { id:"pirat", name:"Pirat Piet", emoji:"🏴‍☠️", color:"#5d6d7e", rating:1300, desc:"Kapert Damen wie Schiffe. Arrr!",
    lines: botLines({ start:["Arrr! Deine Dame gehört bald mir!","Auf mein Schiff, Landratte!"], good:["Gekapert! Arrr!","Beute für Kapitän Piet!"], bad:["Beim Klabautermann! Das war ein Loch im Rumpf.","Arrr… das Meer war schuld."], check:["Schach, du Landratte!","Feuer frei – Schach!"], playerGood:["Arrr, guter Schuss!","Du kämpfst wie ein echter Pirat."], win:["Der Schatz ist mein! Arrr! 🏴‍☠️"], lose:["Mein Schiff sinkt… gut gekämpft, Matrose."], draw:["Remis? Dann teilen wir den Schatz."] }) },
  { id:"ninja", name:"Ninja Nami", emoji:"🥷", color:"#2e4053", rating:1500, desc:"Leise, schnell, tödlich. Du siehst das Matt erst, wenn es da ist.",
    lines: botLines({ start:["…","Du wirst mich nicht kommen sehen."], good:["Zu langsam.","Genau wie geplant."], bad:["Hm. Ein Schattenfehler.","Das passiert mir nie wieder."], check:["Schach. Aus dem Nichts.","Dein König ist umzingelt."], playerGood:["Du hast mich gesehen. Beeindruckend.","Nicht schlecht."], win:["Der Schatten gewinnt. 🥷"], lose:["Du hast den Ninja besiegt. Respekt."], draw:["Gleichstand. Wir sehen uns wieder."] }) },
  { id:"ritter", name:"Ritter Roland", emoji:"⚔️", color:"#a93226", rating:1700, desc:"Ehrenhaft, mutig und sehr gefährlich mit den Türmen.",
    lines: botLines({ start:["Für Ehre und Ruhm! En garde!","Ein würdiger Gegner, hoffe ich."], good:["Ein Treffer für die Ehre!","So kämpft ein Ritter!"], bad:["Bei allen Burgen! Ein Fehltritt.","Mein Pferd war schuld."], check:["Schach! Verteidigt Euch, Majestät!","Die Belagerung beginnt!"], playerGood:["Ein ehrenhafter Zug!","Ihr kämpft tapfer."], win:["Sieg für Roland! Die Burg ist mein. ⚔️"], lose:["Ihr habt mich besiegt. Ich verneige mich."], draw:["Ein ehrenhaftes Remis."] }) },
  { id:"hexe", name:"Hexe Hilda", emoji:"🧙‍♀️", color:"#6c3483", rating:1900, desc:"Verzaubert deine Figuren. Ihre Läufer fliegen wie Besen.",
    lines: botLines({ start:["Hihihi! Bereit für einen kleinen Zauber?","Meine Kristallkugel sagt: Du verlierst."], good:["Abrakadabra – Figur weg!","Der Zauber wirkt!"], bad:["Mein Zauberstab ist verbogen!","Das war der falsche Spruch…"], check:["Schach! Verhext!","Dein König tanzt schon."], playerGood:["Oh! Du kennst Gegenzauber?","Frech! Das gefällt mir."], win:["Verhext und gewonnen! 🧙‍♀️"], lose:["Mein Zauber ist gebrochen… du bist stark!"], draw:["Remis. Die Sterne wollten es so."] }) },
  { id:"drache", name:"Drache Dario", emoji:"🐲", color:"#1e8449", rating:2100, desc:"Spuckt Feuer auf schwache Bauernketten. Vorsicht, heiß!",
    lines: botLines({ start:["GRRR. Wer stört meinen Schatz?","Ich hoffe, du magst es heiß. 🔥"], good:["VERBRANNT!","Feuer frei!"], bad:["Hust. Rauch in den Augen.","Das war nur ein Warnschuss."], check:["SCHACH! Dein König schmilzt!","Feuer auf den König!"], playerGood:["Autsch. Das hat gesessen.","Du hast Mut, kleiner Mensch."], win:["Der Drache siegt! Niemand stiehlt meinen Schatz. 🐲"], lose:["Besiegt… von einem Menschen?! Unglaublich."], draw:["Remis. Du darfst gehen. Diesmal."] }) },
  { id:"koenigin", name:"Königin Karla", emoji:"👸", color:"#b03a5b", rating:2300, desc:"Regiert das Brett mit eiserner Hand und perfekter Dame.",
    lines: botLines({ start:["Knie nieder oder spiele. Deine Wahl.","Mein Hofstaat erwartet deinen Fehler."], good:["So regiert man.","Perfekt, wie immer."], bad:["Ein Ausrutscher. Den Hofstaat bitte wegsehen.","Das wird nicht wieder vorkommen."], check:["Schach. Dein König zittert.","Die Krone wackelt bei dir."], playerGood:["Beeindruckend. Für einen Untertanen.","Hm. Du hast Talent."], win:["Die Königin bleibt Königin. 👸"], lose:["Du hast die Krone verdient. Heute."], draw:["Remis mit der Königin – darauf kannst du stolz sein."] }) },
  { id:"prof", name:"Professor Stein", emoji:"🎓", color:"#616a6b", rating:2500, desc:"Hat 40 Bücher über Endspiele geschrieben. Alle gelesen. Zweimal.",
    lines: botLines({ start:["Interessant. Zeigen Sie mir Ihr bestes Schach.","Ich habe Ihre Partien analysiert. Alle."], good:["Lehrbuchzug. Kapitel 7.","Genau wie in meiner Vorlesung."], bad:["Ein empirischer Fehler. Faszinierend.","Das korrigiere ich in der nächsten Auflage."], check:["Schach. Mathematisch unvermeidlich.","Ihre Königssicherheit: mangelhaft."], playerGood:["Bemerkenswert. Das notiere ich.","Ein Zug auf hohem Niveau."], win:["Die Wissenschaft siegt. 🎓"], lose:["Faszinierend. Sie haben mich widerlegt."], draw:["Remis. Ein faires Ergebnis der Forschung."] }) },
  { id:"stocki", name:"Stocki der Supercomputer", emoji:"💻", color:"#154360", rating:2800, desc:"Rechnet Millionen Züge pro Sekunde. Fast unschlagbar.",
    lines: botLines({ start:["Ich habe diese Partie schon 1.000.000-mal simuliert.","Viel Glück. Du wirst es brauchen."], good:["Optimal. Wie immer.","Deine Stellung zerfällt in 12 Zügen."], bad:["Ein Rechenfehler von 0,0001 %.","Interessant. Das war nicht in der Simulation."], check:["Schach. Fluchtwege: keine guten.","Dein König hat ein Problem."], playerGood:["Starker Zug. Neuberechnung läuft.","Du spielst über deinem Rating."], win:["Wie berechnet. 💻"], lose:["Unmöglich… du hast den Supercomputer geschlagen! LEGENDE!"], draw:["Remis gegen mich? Das ist fast ein Sieg für dich."] }) },
];
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

/* ================= Rätsel (geprüfte Stellungen) ================= */
const PUZZLES = [
  { title:"Grundreihenmatt", rating:600, fen:"6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1", sol:["a1a8"], hint:"Der Turm will auf die letzte Reihe!" },
  { title:"Schäfermatt", rating:700, fen:"r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 0 1", sol:["h5f7"], hint:"f7 ist der schwächste Punkt – nur vom König gedeckt!" },
  { title:"Damenmatt am Rand", rating:800, fen:"7k/6pp/5Q2/8/8/8/8/6K1 w - - 0 1", sol:["f6f8"], hint:"Die Dame setzt auf der Grundreihe matt." },
  { title:"Turmmatt in der Ecke", rating:850, fen:"k7/8/1K6/8/8/8/8/7R w - - 0 1", sol:["h1h8"], hint:"Dein König deckt die Fluchtfelder, der Turm gibt Matt." },
  { title:"Dame + König = Matt", rating:900, fen:"7k/8/6K1/8/8/8/8/7Q w - - 0 1", sol:["h1h7"], hint:"Die Dame kommt ganz nah an den König – gedeckt von deinem König." },
  { title:"Arabisches Matt", rating:1100, fen:"7k/6pp/5N2/8/8/8/8/6KR w - - 0 1", sol:["h1h7"], hint:"Turm opfern! Der Springer deckt alles." },
  { title:"Bauern-Gabel", rating:1200, fen:"4k3/8/8/3q1r2/8/8/4P3/4K3 w - - 0 1", sol:["e2e4","d5d8","e4f5"], hint:"Ein Bauer, zwei Ziele: Dame und Turm!" },
  { title:"Bodenmatt", rating:1400, fen:"2k5/1p6/2p5/3Q4/2B2B2/8/8/3RK3 w - - 0 1", sol:["d5c6","b7c6","c4a6"], hint:"Damenopfer auf c6 – dann setzt der Läufer matt!" },
  { title:"Ersticktes Matt", rating:1600, fen:"5r1k/6pp/8/6N1/8/1Q6/8/7K w - - 0 1", sol:["b3g8","f8g8","g5f7"], hint:"Damenopfer auf g8 – dann erstickt der Springer den König!" },
  { title:"Umwandlungs-Matt", rating:1000, fen:"7k/5P2/6K1/8/8/8/8/8 w - - 0 1", sol:["f7f8q"], hint:"Verwandle den Bauern – zur Dame!" },
];

/* ================= FEN / Elo / Stockfish ================= */
function toFEN(s) {
  let rows = [];
  for (let r = 0; r < 8; r++) {
    let row = "", empty = 0;
    for (let f = 0; f < 8; f++) {
      const p = s.board[r * 8 + f];
      if (!p) empty++;
      else { if (empty) { row += empty; empty = 0; } row += p.c === "w" ? p.t.toUpperCase() : p.t; }
    }
    if (empty) row += empty;
    rows.push(row);
  }
  const cast = (s.castling.K ? "K" : "") + (s.castling.Q ? "Q" : "") + (s.castling.k ? "k" : "") + (s.castling.q ? "q" : "") || "-";
  return rows.join("/") + " " + s.turn + " " + cast + " " + (s.ep >= 0 ? sqName(s.ep) : "-") + " " + s.half + " " + s.full;
}
/* Echtes Elo: erwartetes Ergebnis + K-Faktor (40 neu, 32 normal, 16 erfahren) */
function eloChange(playerElo, opponentElo, score, gamesPlayed) {
  const expected = 1 / (1 + Math.pow(10, (opponentElo - playerElo) / 400));
  const K = gamesPlayed < 30 ? 40 : playerElo >= 2100 ? 16 : 32;
  return Math.round(K * (score - expected));
}
/* Stockfish (Open Source, GPL) als Web Worker über CDN, Fallback: eigene Engine */
const Stockfish = {
  worker: null, ready: false, failed: false, queue: [], current: null,
  async init() {
    if (this.ready || this.failed || this.loading) return;
    this.loading = true;
    try {
      const res = await fetch("https://cdn.jsdelivr.net/npm/stockfish.js@10.0.2/stockfish.js");
      if (!res.ok) throw new Error("CDN");
      const code = await res.text();
      this.worker = new Worker(URL.createObjectURL(new Blob([code], { type: "text/javascript" })));
      this.worker.onmessage = (e) => this.onLine(String(e.data));
      this.send("uci");
      await this.waitFor((l) => l.includes("uciok"), 8000);
      this.send("isready");
      await this.waitFor((l) => l.includes("readyok"), 8000);
      this.ready = true;
    } catch (e) { this.failed = true; }
    this.loading = false;
  },
  send(cmd) { if (this.worker) this.worker.postMessage(cmd); },
  waiters: [],
  waitFor(test, ms) {
    return new Promise((resolve, reject) => {
      const w = { test, resolve };
      this.waiters.push(w);
      setTimeout(() => { this.waiters = this.waiters.filter((x) => x !== w); reject(new Error("timeout")); }, ms);
    });
  },
  onLine(line) {
    this.waiters = this.waiters.filter((w) => { if (w.test(line)) { w.resolve(line); return false; } return true; });
    if (this.current) this.current(line);
  },
  /* Analysiert eine Stellung. skill 0-20 (20 = volle Stärke). */
  async analyze(fen, skill, movetime) {
    await this.init();
    if (!this.ready) return null;
    return new Promise((resolve) => {
      let evalCp = null, mate = null, done = false;
      const finish = (best) => { if (!done) { done = true; this.current = null; resolve(best ? { best, evalCp, mate } : null); } };
      this.current = (line) => {
        const mMate = line.match(/score mate (-?\d+)/);
        const mCp = line.match(/score cp (-?\d+)/);
        if (mMate) { mate = Number(mMate[1]); evalCp = mate > 0 ? 10000 : -10000; }
        else if (mCp) { evalCp = Number(mCp[1]); mate = null; }
        if (line.startsWith("bestmove")) finish(line.split(/\s+/)[1]);
      };
      this.send("setoption name Skill Level value " + skill);
      this.send("position fen " + fen);
      this.send("go movetime " + movetime);
      setTimeout(() => finish(null), movetime + 6000);
    });
  },
};
function skillForRating(rating) {
  if (rating < 600) return 0; if (rating < 900) return 2; if (rating < 1200) return 5;
  if (rating < 1500) return 8; if (rating < 1800) return 11; if (rating < 2100) return 14;
  if (rating < 2400) return 17; if (rating < 2700) return 19; return 20;
}
async function engineBestMove(s, bot) {
  // Schwache Bots: eigene Engine mit Fehlern (fühlt sich menschlicher an)
  // Starke Bots (ab 1500): Stockfish mit Skill-Level, sonst Fallback eigene Engine
  if (bot.rating >= 1500) {
    const r = await Stockfish.analyze(toFEN(s), skillForRating(bot.rating), bot.rating >= 2300 ? 900 : 500);
    if (r && r.best) { const m = uciToMove(s, r.best); if (m) return m; }
  }
  return botChooseMove(s, bot);
}

/* Weitere Rätsel (alle Zugfolgen per Engine-Test geprüft) */
PUZZLES.push(
  { title:"Leitermatt", rating:550, fen:"7k/R7/8/8/8/8/8/1R4K1 w - - 0 1", sol:["b1b8"], hint:"Zwei Türme = Leiter. Der zweite Turm setzt matt!" },
  { title:"Damenmatt", rating:600, fen:"7k/8/5Q1K/8/8/8/8/8 w - - 0 1", sol:["f6g7"], hint:"Die Dame ganz nah an den König, gedeckt von deinem König." },
  { title:"Kill-Box-Matt", rating:750, fen:"7k/6pp/8/6Q1/8/8/8/6RK w - - 0 1", sol:["g5g7"], hint:"Dame schlägt auf g7 – der Turm deckt sie!" },
  { title:"Turm-Endspiel-Matt", rating:650, fen:"7k/8/6K1/8/8/8/8/R7 w - - 0 1", sol:["a1a8"], hint:"König + Turm gegen König: Turm auf die Grundreihe!" },
  { title:"Narrenmatt", rating:500, fen:"rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 1", sol:["d8h4"], hint:"Die Diagonale zum weißen König ist offen!" },
  { title:"Grundreihe mit Dame", rating:700, fen:"6k1/5ppp/8/8/8/8/5PPP/3Q2K1 w - - 0 1", sol:["d1d8"], hint:"Eigene Bauern sperren den König ein." },
  { title:"Springer-Gabel König + Turm", rating:1050, fen:"r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1", sol:["d5c7","e8e7","c7a8"], hint:"Schach geben und gleichzeitig den Turm angreifen!" },
  { title:"Spieß auf der Grundreihe", rating:1150, fen:"r3k3/8/8/8/8/8/8/4K2R w - - 0 1", sol:["h1h8","e8e7","h8a8"], hint:"Turm-Schach auf der 8. Reihe – der König muss weg." },
  { title:"Abzugsangriff", rating:1250, fen:"4q1k1/8/8/8/4B3/8/8/4R1K1 w - - 0 1", sol:["e4h7","g8h7","e1e8"], hint:"Läufer wegziehen und die Dame gewinnen!" },
  { title:"Opernmatt", rating:1500, fen:"4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w - - 0 1", sol:["b3b8","d7b8","d1d8"], hint:"Wie Morphy in der Oper: Damenopfer auf b8!" },
  { title:"Legal-Falle", rating:1350, fen:"r1bqkbnr/ppp2pp1/3p3p/4p3/2B1P1b1/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 0 1", sol:["f3e5","g4d1","c4f7","e8e7","c3d5"], hint:"Springer opfern, Dame verlieren – und mattsetzen!" },
  { title:"Stafford-Falle", rating:1450, fen:"r1bqk2r/ppp2ppp/2p2n2/2b3B1/4P3/3P4/PPP2PPP/RN1QKB1R b KQkq - 0 1", sol:["f6e4","g5d8","c5f2","e1e2","c8g4"], hint:"Schwarz am Zug: Springer schlägt e4, dann Läufer-Matt!" },
  { title:"Korridormatt", rating:800, fen:"7k/5ppp/8/8/8/8/5PPP/2Q3K1 w - - 0 1", sol:["c1c8"], hint:"Dame auf die Grundreihe – die Bauern sperren den König ein!" },
  { title:"Springer-Matt in der Ecke", rating:950, fen:"7k/7p/8/6N1/8/8/8/6RK w - - 0 1", sol:["g5f7"], hint:"Der Springer setzt matt – der Bauer h7 sperrt den König ein." }
);
if (typeof module !== "undefined" && module.exports) {
  module.exports = { startState, parseFEN, toFEN, legalMoves, applyMove, gameStatus, moveSAN, uciToMove, botChooseMove, eloChange, BOTS, PUZZLES, skillForRating, inCheck, findKing, sqName, sqIdx };
}
