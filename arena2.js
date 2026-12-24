"use strict";
/* SchachArena Spielseite (arena2) – eigenes Branding, 3-Spalten-Layout.
   Wird NACH extra.js geladen. Baut #view-game per DOM um (bestehende IDs
   und Listener bleiben erhalten) und wrappt drawGame / applyGameMove /
   syncRoom / newBotGame / enterRoom / endGame / cleanupGame / switchView / say.
   Chat: Bot antwortet lokal; Multiplayer POST /api/room/chat, eingehende
   Nachrichten aus room.chat (in game.room.chat gespeichert) per Polling-Hook.
   Zuschauer: game.spectator (oder room.me === null ohne Token). */
(function () {
  if (window.__schachArena2) return;
  window.__schachArena2 = true;

  /* ---------- Zustand ---------- */
  var arenaSessionGame = null;      // Spielobjekt, für das Chat/Vorschau gelten
  var arenaPreviewPly = null;       // null = live, sonst Halbzug-Index 0..sans.length
  var arenaChatLog = [];            // {id,name,text,kind,at}
  var arenaPendingChat = [];        // optimistische Raum-Nachrichten {msg,text,at,localOnly}
  var arenaStatesByPly = [];        // [{s,clocks,lastMove}] je Halbzug (Undo/Navigation)
  var arenaStatesKey = "";
  var arenaLastResult = null, arenaLastReason = "";
  var arenaSpectators = null;       // Zahl oder null = unbekannt
  var arenaRoomChatKey = "";
  var arenaLastSyncGame = null;
  var arenaAudioCtx = null;
  var arenaZen = false;
  var arenaChatSeq = 0;
  var arenaLastBotSay = { text: "", at: 0 };
  var arenaLastPreviewToast = 0;
  var arenaLastTableKey = "";
  var arenaSoundFallback = false;

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }
  function makeBtn(id, cls, text, title, onClick) {
    var b = el("button", cls, text);
    b.type = "button";
    if (id) b.id = id;
    if (title) b.title = title;
    if (onClick) b.addEventListener("click", onClick);
    return b;
  }
  function isSpectator() { return !!(game && game.spectator); }
  function myColorName() { return game && game.myColor === "b" ? "Schwarz" : "Weiß"; }

  /* ---------- Layout: #view-game in 3 Spalten umbauen ---------- */
  function arenaBuildLayout() {
    var view = $("view-game");
    if (!view) return false;
    if (view.dataset.arena2 === "1") return true;

    var bars = view.querySelectorAll(".player-bar");
    var oppBar = bars[0] || null, myBar = bars[1] || null;
    var speech = $("speech"), boardWrap = view.querySelector(".board-wrap");
    var status = $("gameStatus"), captured = $("captured"), analysis = $("analysis");
    var moveList = $("moveList"), oppClock = $("oppClock"), myClock = $("myClock");
    var moveCard = moveList ? moveList.closest(".card") : null;
    var resignBtn = $("resignBtn");
    var btnRow = resignBtn ? resignBtn.closest(".btn-row") : null;

    /* Linke Spalte: Chat */
    var left = el("aside", "arena-panel arena-left");
    left.id = "arenaChatPanel";
    left.setAttribute("aria-label", "Chat");
    left.innerHTML =
      '<div class="arena-panel-head"><span class="arena-panel-title">💬 Chat</span>' +
      '<span id="arenaSpectators" class="arena-spectators" title="Zuschauer">👁 0 Zuschauer</span></div>' +
      '<div id="arenaMeta" class="arena-meta">Keine laufende Partie</div>' +
      '<div id="arenaChatMessages" class="arena-chat-messages" aria-live="polite"></div>' +
      '<div id="arenaChatTyping" class="arena-chat-typing hidden"></div>' +
      '<div id="arenaQuickChat" class="arena-quick-chat" aria-label="Schnellnachrichten"></div>' +
      '<form id="arenaChatForm" class="arena-chat-form">' +
      '<input id="arenaChatInput" type="text" maxlength="300" autocomplete="off" ' +
      'enterkeyhint="send" placeholder="Nachricht schreiben …" aria-label="Chat-Nachricht">' +
      '<button id="arenaChatSend" class="btn arena-chat-send" type="submit" title="Senden">➤</button></form>';
    var quick = left.querySelector("#arenaQuickChat");
    [["Viel Glück!", "🍀 Viel Glück!"], ["Gutes Spiel!", "🤝 Gutes Spiel!"],
     ["Remis?", "½ Remis?"], ["Danke!", "🙏 Danke!"]].forEach(function (q) {
      var b = makeBtn(null, "arena-quick-btn", q[1], "Schnellnachricht: " + q[0], function () { arenaQuickChat(q[0]); });
      b.dataset.quick = q[0];
      quick.appendChild(b);
    });

    /* Mitte: Spielerleisten / Brett / Status */
    var center = el("section", "arena-center");
    center.id = "arenaCenter";
    var spectatorBar = el("div", "arena-spectator-bar hidden", "👁 Zuschauer-Modus – du schaust nur zu und kannst im Chat schreiben.");
    spectatorBar.id = "arenaSpectatorBar";
    center.appendChild(spectatorBar);
    if (oppBar) { oppBar.classList.add("arena-player-top"); center.appendChild(oppBar); }
    if (speech) center.appendChild(speech);
    if (boardWrap) { boardWrap.classList.add("arena-board-wrap"); center.appendChild(boardWrap); }
    if (myBar) { myBar.classList.add("arena-player-bottom"); center.appendChild(myBar); }
    if (status) center.appendChild(status);
    if (captured) center.appendChild(captured);
    var previewBar = el("div", "arena-preview-bar hidden");
    previewBar.id = "arenaPreviewBar";
    var previewText = el("span", "arena-preview-text", "");
    previewText.id = "arenaPreviewText";
    previewBar.appendChild(previewText);
    previewBar.appendChild(makeBtn("arenaPreviewLiveBtn", "btn arena-preview-live", "● Live",
      "Zur Live-Stellung zurück", function () { arenaGoLive(); }));
    center.appendChild(previewBar);

    /* Rechte Spalte: Uhren groß, Zugliste als Tabelle, Buttons */
    var right = el("aside", "arena-panel arena-right");
    right.id = "arenaSidePanel";
    right.setAttribute("aria-label", "Züge, Uhren und Aktionen");

    var oppClockBox = el("div", "arena-clock-box arena-clock-top");
    var oppClockLabel = el("span", "arena-clock-label", "Gegner");
    oppClockLabel.id = "arenaClockOppLabel";
    oppClockBox.appendChild(oppClockLabel);
    if (oppClock) { oppClock.classList.add("arena-big-clock"); oppClockBox.appendChild(oppClock); }
    right.appendChild(oppClockBox);

    var moveBox = el("div", "arena-move-box");
    var moveHead = el("div", "arena-panel-head");
    moveHead.appendChild(el("span", "arena-panel-title", "Züge"));
    var moveCount = el("span", "arena-move-count", "");
    moveCount.id = "arenaMoveCount";
    moveHead.appendChild(moveCount);
    moveBox.appendChild(moveHead);
    if (moveList) { moveList.classList.add("arena-move-list"); moveBox.appendChild(moveList); }
    var nav = el("div", "arena-nav");
    nav.id = "arenaMoveNav";
    nav.appendChild(makeBtn("arenaNavStartBtn", "btn arena-nav-btn", "⏮", "Zum Anfang (Pos1)", function () { arenaGoToPly(0); }));
    nav.appendChild(makeBtn("arenaNavPrevBtn", "btn arena-nav-btn", "◀", "Zug zurück ansehen (←)", function () { arenaNavStep(-1); }));
    nav.appendChild(makeBtn("arenaNavNextBtn", "btn arena-nav-btn", "▶", "Zug vor ansehen (→)", function () { arenaNavStep(1); }));
    nav.appendChild(makeBtn("arenaNavEndBtn", "btn arena-nav-btn", "⏭", "Zum Ende (Ende-Taste)", function () { arenaGoLive(); }));
    nav.appendChild(makeBtn("arenaLiveBtn", "btn arena-nav-btn arena-live-btn", "● Live", "Live-Stellung anzeigen", function () { arenaGoLive(); }));
    moveBox.appendChild(nav);
    right.appendChild(moveBox);

    var myClockBox = el("div", "arena-clock-box arena-clock-bottom");
    var myClockLabel = el("span", "arena-clock-label", "Du");
    myClockLabel.id = "arenaClockMyLabel";
    myClockBox.appendChild(myClockLabel);
    if (myClock) { myClock.classList.add("arena-big-clock"); myClockBox.appendChild(myClock); }
    right.appendChild(myClockBox);

    var actions = el("div", "arena-actions");
    actions.id = "arenaActions";
    var rematchBtn = makeBtn("arenaRematchBtn", "btn arena-rematch-btn", "🔁 Revanche",
      "Revanche: gleiche Einstellungen, Farbe tauschen", function () { arenaRematch(); });
    var undoBtn = makeBtn("arenaUndoBtn", "btn", "↩ Zug zurück",
      "Nur gegen Bots: 2 Halbzüge zurücknehmen", function () { arenaUndo(); });
    var pgnBtn = makeBtn("arenaPgnBtn", "btn", "📋 PGN kopieren",
      "Partie als PGN in die Zwischenablage kopieren", function () { arenaCopyPGN(); });
    var fenBtn = makeBtn("arenaFenBtn", "btn", "📋 FEN kopieren",
      "Aktuelle Stellung als FEN kopieren", function () { arenaCopyFEN(); });
    var zenBtn = makeBtn("arenaZenBtn", "btn", "🧘 Zen-Modus",
      "Nur das Brett anzeigen (Esc beendet Zen)", function () { arenaToggleZen(); });
    var soundBtn = makeBtn("arenaSoundBtn", "btn", "🔇 Sound aus",
      "Zug-Geräusche an-/ausschalten", function () { arenaToggleSound(); });
    soundBtn.setAttribute("aria-pressed", "false");
    /* Bestehende Buttons (mit ihren Listenern) in Reihenfolge einsortieren */
    [rematchBtn, $("resignBtn"), $("drawBtn"), undoBtn, $("flipBtn"), $("analyzeBtn"),
     pgnBtn, fenBtn, zenBtn, soundBtn, $("leaveBtn")].forEach(function (b) {
      if (b) actions.appendChild(b);
    });
    right.appendChild(actions);
    if (analysis) right.appendChild(analysis);
    right.appendChild(el("p", "arena-side-hint",
      "Tipp: Zug anklicken, um die Stellung anzusehen. Pfeiltasten ← → blättern, ● Live springt zurück."));

    view.appendChild(left);
    view.appendChild(center);
    view.appendChild(right);
    var zenExit = makeBtn("arenaZenExitBtn", "btn arena-zen-exit hidden", "🧘 Zen beenden (Esc)",
      "Zen-Modus beenden", function () { arenaSetZen(false); });
    view.appendChild(zenExit);

    if (btnRow && !btnRow.children.length) btnRow.remove();
    if (moveCard && !moveCard.querySelector("#moveList")) moveCard.remove();
    view.classList.add("arena2");
    view.dataset.arena2 = "1";

    left.querySelector("#arenaChatForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var input = $("arenaChatInput");
      var text = input.value.trim();
      if (!text) return;
      input.value = "";
      arenaSendChat(text);
    });
    arenaRenderChat(true);
    arenaUpdateChrome();
    return true;
  }

  /* ---------- Sitzung (neues Spiel erkennen) ---------- */
  function arenaEnsureSession() {
    if (game === arenaSessionGame) return;
    arenaSessionGame = game;
    arenaPreviewPly = null;
    arenaChatLog = [];
    arenaPendingChat = [];
    arenaLastResult = null;
    arenaLastReason = "";
    arenaSpectators = null;
    arenaRoomChatKey = "";
    arenaLastTableKey = "";
    arenaStatesByPly = game && game.s
      ? [{ s: cloneState(game.s), clocks: game.clocks ? { w: game.clocks.w, b: game.clocks.b } : null, lastMove: game.lastMove || null }]
      : [];
    arenaStatesKey = game && game.sans ? game.sans.join(" ") : "";
    arenaRenderChat(true);
    arenaUpdateChrome();
  }

  /* ---------- Chat ---------- */
  function arenaAddChat(name, text, kind, forceScroll) {
    var msg = { id: ++arenaChatSeq, name: name || "", text: String(text), kind: kind || "opp", at: Date.now() };
    arenaChatLog.push(msg);
    if (arenaChatLog.length > 200) arenaChatLog = arenaChatLog.slice(-200);
    arenaRenderChat(forceScroll);
    return msg;
  }
  function arenaSystemChat(text) { return arenaAddChat("", text, "system", true); }

  function arenaRenderChat(forceScroll) {
    var box = $("arenaChatMessages");
    if (!box) return;
    var stick = forceScroll || (box.scrollHeight - box.scrollTop - box.clientHeight < 90);
    box.innerHTML = "";
    if (!arenaChatLog.length) {
      box.appendChild(el("p", "arena-chat-empty",
        game ? "Noch keine Nachrichten. Sag Hallo! 👋" : "Starte eine Partie, dann kannst du hier chatten."));
    }
    arenaChatLog.forEach(function (m) {
      if (m.kind === "system") {
        box.appendChild(el("div", "arena-chat-system", m.text));
        return;
      }
      var row = el("div", "arena-chat-msg arena-chat-" + m.kind);
      row.appendChild(el("b", "arena-chat-name", m.name));
      row.appendChild(el("span", "arena-chat-text", m.text));
      box.appendChild(row);
    });
    if (stick) box.scrollTop = box.scrollHeight;
  }

  function arenaQuickChat(text) { arenaSendChat(text); }

  function arenaSendChat(text) {
    text = String(text || "").trim().slice(0, 300);
    if (!text) return;
    if (!game) { toast("Starte erst eine Partie, dann kannst du chatten."); return; }
    arenaEnsureSession();
    if (game.mode === "bot") {
      arenaAddChat(profile.name, text, "me", true);
      arenaBotReply(text);
      return;
    }
    /* Multiplayer / Zuschauer: optimistisch anzeigen, dann POSTen */
    var msg = arenaAddChat(profile.name, text, "me", true);
    var pending = { msg: msg, text: text, at: Date.now(), localOnly: false };
    arenaPendingChat.push(pending);
    if (!game.room || !game.room.code) {
      pending.localOnly = true;
      arenaSystemChat("Kein Raum verbunden – Nachricht nur hier sichtbar.");
      return;
    }
    fetch("/api/room/chat", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: game.room.code, token: game.room.token || null,
        name: profile.name, text: text, spectator: isSpectator(),
      }),
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (data) {
        if (!r.ok) throw new Error(data.error || "Chat nicht verfügbar");
        if (data.room) syncRoom(data.room);
        else if (Array.isArray(data.chat)) arenaApplyRoomChat(data.chat);
      });
    }).catch(function () {
      pending.localOnly = true;
      arenaSystemChat("Nachricht konnte nicht an den Raum gesendet werden – sie ist nur hier sichtbar.");
    });
  }

  function arenaBotReply(userText) {
    if (!game || game.mode !== "bot") return;
    var bot = game.bot, session = game;
    var typing = $("arenaChatTyping");
    if (typing) { typing.textContent = bot.emoji + " " + bot.name + " schreibt …"; typing.classList.remove("hidden"); }
    setTimeout(function () {
      if (typing) typing.classList.add("hidden");
      if (game !== session || !game || game.mode !== "bot") return;
      var t = userText.toLowerCase();
      var reply;
      if (t.indexOf("viel glück") >= 0 || t.indexOf("viel glueck") >= 0) {
        reply = pick(["Dir auch viel Glück! Möge der Bessere gewinnen ♟️",
          "Danke! Glück wirst du brauchen 😏", "Viel Glück zurück! Auf eine gute Partie!"]);
      } else if (t.indexOf("gutes spiel") >= 0 || t.indexOf("gut gespielt") >= 0) {
        reply = game.over
          ? pick(["Danke, dir auch! Revanche gefällig? 🔁", "Gutes Spiel! Das war spannend bis zum Schluss."])
          : pick(["Danke! Aber noch ist nichts entschieden 😄", "Gutes Spiel bisher – mal sehen, wer am Ende lacht!"]);
      } else if (t.indexOf("remis") >= 0) {
        var ev = evaluate(game.s);
        var botScore = game.myColor === "w" ? -ev : ev;
        reply = game.over ? "Die Partie ist schon vorbei – Revanche?"
          : botScore < 120 ? "Klingt fair 🤝 Tippe auf ½ Remis, dann nehme ich an."
          : pick(["Remis? Niemals, ich stehe besser! 😤", "Haha, netter Versuch. Gespielt wird bis zum Matt!"]);
      } else if (t.indexOf("danke") >= 0) {
        reply = pick(["Gern geschehen! 😊", "Keine Ursache. Weiter geht's!"]);
      } else if (/^(hallo|hi|hey|servus|moin)\b/.test(t)) {
        reply = pick(["Hallo! Bereit zu verlieren? 😄", "Hi! Schön, dass du da bist. Dein Zug!"]);
      } else if (t.indexOf("matt") >= 0) {
        reply = pick(["Matt? Zeig mir erst mal, wie! ♟️", "Große Worte. Das Brett entscheidet."]);
      } else if (t.indexOf("aufgeben") >= 0 || t.indexOf("aufgebe") >= 0) {
        reply = "Nicht aufgeben! Kämpf bis zum letzten Bauern 💪";
      } else if (t.indexOf("schach") >= 0) {
        reply = pick(["Schach ist das beste Spiel der Welt, oder? ♞", "Genau: Schach! Und ich gewinne."]);
      } else if (t.indexOf("revanche") >= 0 || t.indexOf("nochmal") >= 0) {
        reply = game.over ? "Sehr gern! Tippe auf 🔁 Revanche – diesmal tauschen wir die Farbe."
          : "Erst diese Partie zu Ende spielen! 😄";
      } else {
        reply = pick(["Interessant … aber kannst du das auch auf dem Brett zeigen? ♟️",
          "Hmm. Ich konzentriere mich lieber auf meinen nächsten Zug.",
          "Sag das nochmal, wenn du matt bist 😏",
          "Alles klar! Und jetzt: dein Zug."]);
      }
      arenaAddChat(bot.name, reply, "bot", true);
    }, 650 + Math.random() * 650);
  }

  /* Eingehende Raum-Nachrichten (room.chat) normalisieren + anzeigen.
     Akzeptiert {name|from|player|author, text|message|msg, at|ts|time, color}. */
  function arenaApplyRoomChat(chat) {
    if (!Array.isArray(chat)) return;
    var normalized = chat.map(function (m) {
      if (!m || typeof m !== "object") return null;
      var text = m.text !== undefined ? m.text : (m.message !== undefined ? m.message : m.msg);
      if (text === undefined || text === null || String(text) === "") return null;
      var name = m.name || m.from || m.player || m.author || "Spieler";
      var mine = name === profile.name || (m.color && game && m.color === game.myColor && !isSpectator());
      return {
        id: ++arenaChatSeq, name: String(name), text: String(text),
        kind: m.system ? "system" : mine ? "me" : "opp",
        at: Number(m.at || m.ts || m.time || m.createdAt || 0) || Date.now(),
      };
    }).filter(Boolean);
    var key = normalized.map(function (m) { return m.name + "|" + m.text + "|" + m.at; }).join("\n");
    if (key === arenaRoomChatKey && !arenaPendingChat.length) return;
    arenaRoomChatKey = key;
    /* Optimistische eigene Nachrichten, die der Server noch nicht kennt,
       hinten anhängen statt sie zu verlieren. */
    var now = Date.now(), stillPending = [], extra = [];
    arenaPendingChat.forEach(function (p) {
      var onServer = normalized.some(function (m) { return m.kind === "me" && m.text === p.text; });
      if (onServer) return;
      if (p.localOnly || now - p.at < 20000) { stillPending.push(p); extra.push(p.msg); }
    });
    arenaPendingChat = stillPending;
    arenaChatLog = normalized.concat(extra).slice(-200);
    arenaRenderChat(false);
  }

  /* ---------- Stellungen je Halbzug (Navigation + Undo) ---------- */
  function arenaRebuildStates() {
    if (!game) return [];
    var key = game.sans.join(" ");
    if (key === arenaStatesKey && arenaStatesByPly.length === game.sans.length + 1) return arenaStatesByPly;
    /* Snapshots aus dem applyGameMove-Hook bevorzugen (stimmen auch bei
       Editor-Startstellung), wenn sie vollständig sind. */
    if (arenaStatesByPly.length === game.sans.length + 1 &&
        arenaStatesByPly[game.sans.length] &&
        toFEN(arenaStatesByPly[game.sans.length].s) === toFEN(game.s)) {
      arenaStatesKey = key;
      return arenaStatesByPly;
    }
    var s = startState();
    var states = [{ s: cloneState(s), clocks: null, lastMove: null }];
    for (var i = 0; i < game.sans.length; i++) {
      var want = game.sans[i].replace(/[+#]$/, "");
      var m = legalMoves(s).find(function (x) { return moveSAN(s, x).replace(/[+#]$/, "") === want; });
      if (!m) break;
      s = applyMove(s, m);
      states.push({ s: s, clocks: null, lastMove: { from: m.from, to: m.to } });
    }
    if (states.length === game.sans.length + 1 && toFEN(s) === toFEN(game.s)) {
      arenaStatesByPly = states;
      arenaStatesKey = key;
    }
    return arenaStatesByPly;
  }

  /* ---------- Zugliste als Tabelle + Navigation ---------- */
  function arenaRenderMoveTable() {
    var list = $("moveList");
    if (!list) return;
    var count = $("arenaMoveCount");
    if (!game || !game.sans.length) {
      list.innerHTML = '<p class="arena-no-moves">Noch keine Züge – Weiß beginnt.</p>';
      if (count) count.textContent = "";
      arenaLastTableKey = "";
      return;
    }
    var activePly = arenaPreviewPly === null ? game.sans.length : arenaPreviewPly;
    if (count) count.textContent = game.sans.length + (game.sans.length === 1 ? " Halbzug" : " Halbzüge");
    var html = '<table class="arena-move-table"><tbody>';
    for (var i = 0; i < game.sans.length; i += 2) {
      html += '<tr><td class="arena-move-num">' + (i / 2 + 1) + '.</td>';
      for (var j = i; j < Math.min(i + 2, game.sans.length); j++) {
        html += '<td><button type="button" class="arena-move' + (j + 1 === activePly ? " active" : "") +
          '" data-ply="' + (j + 1) + '" title="Stellung nach diesem Zug ansehen">' + esc(game.sans[j]) + "</button></td>";
      }
      if (i + 1 >= game.sans.length) html += "<td></td>";
      html += "</tr>";
    }
    list.innerHTML = html + "</tbody></table>";
    list.querySelectorAll(".arena-move").forEach(function (b) {
      b.addEventListener("click", function () { arenaGoToPly(Number(b.dataset.ply)); });
    });
    var tableKey = game.sans.length + "|" + activePly;
    if (tableKey !== arenaLastTableKey) {
      arenaLastTableKey = tableKey;
      var active = list.querySelector(".arena-move.active");
      if (active) list.scrollTop = Math.max(0, active.offsetTop - list.clientHeight / 2);
    }
  }

  function arenaPreviewLabel() {
    if (!game || arenaPreviewPly === null) return "";
    if (arenaPreviewPly === 0) return "Startstellung";
    var n = Math.ceil(arenaPreviewPly / 2);
    return "Stellung nach " + n + (arenaPreviewPly % 2 ? ". " : "… ") + game.sans[arenaPreviewPly - 1];
  }

  function arenaRenderPreview() {
    var bar = $("arenaPreviewBar"), text = $("arenaPreviewText");
    if (!game || arenaPreviewPly === null) {
      if (bar) bar.classList.add("hidden");
      return false;
    }
    var states = arenaRebuildStates();
    var entry = states[arenaPreviewPly];
    if (!entry) { arenaPreviewPly = null; if (bar) bar.classList.add("hidden"); return false; }
    renderBoard($("board"), entry.s, {
      flipped: game.flipped, lastMove: entry.lastMove,
      onSquare: function () {
        var now = Date.now();
        if (now - arenaLastPreviewToast > 2500) {
          arenaLastPreviewToast = now;
          toast("Du siehst eine alte Stellung – tippe auf ● Live, um weiterzuspielen.");
        }
      },
    });
    var cap = capturedText(entry.s, game.myColor);
    $("captured").textContent = cap ? "Damals: " + cap : "";
    if (bar && text) {
      text.textContent = "👀 " + arenaPreviewLabel() + " (Halbzug " + arenaPreviewPly + "/" + game.sans.length + ")" +
        (game.over ? "" : " – die Live-Partie läuft weiter.");
      bar.classList.remove("hidden");
    }
    return true;
  }

  function arenaGoToPly(ply) {
    if (!game) return;
    arenaPreviewPly = Math.max(0, Math.min(game.sans.length, Math.floor(ply) || 0));
    drawGame();
  }
  function arenaGoLive() {
    if (!game) return;
    arenaPreviewPly = null;
    drawGame();
  }
  function arenaNavStep(dir) {
    if (!game || !game.sans.length) return;
    var current = arenaPreviewPly === null ? game.sans.length : arenaPreviewPly;
    if (dir < 0) arenaGoToPly(current - 1);
    else if (arenaPreviewPly !== null) {
      if (current + 1 >= game.sans.length) arenaGoLive();
      else arenaGoToPly(current + 1);
    }
  }

  /* ---------- Sound (WebAudio, settings.sound) ---------- */
  function arenaSoundEnabled() {
    return (typeof settings !== "undefined" && settings) ? !!settings.sound : arenaSoundFallback;
  }
  function arenaTone(freqFrom, freqTo, dur, type, gain, delay) {
    var ctx = arenaAudioCtx, t0 = ctx.currentTime + (delay || 0);
    var osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type || "triangle";
    osc.frequency.setValueAtTime(freqFrom, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), t0 + dur);
    g.gain.setValueAtTime(gain || 0.16, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g); g.connect(ctx.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }
  function arenaNoise(dur, gain, delay) {
    var ctx = arenaAudioCtx, t0 = ctx.currentTime + (delay || 0);
    var len = Math.floor(ctx.sampleRate * dur);
    var buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ctx.createBufferSource(); src.buffer = buffer;
    var filter = ctx.createBiquadFilter(); filter.type = "lowpass"; filter.frequency.value = 900;
    var g = ctx.createGain(); g.gain.value = gain || 0.12;
    src.connect(filter); filter.connect(g); g.connect(ctx.destination);
    src.start(t0);
  }
  function arenaPlaySound(kind) {
    if (!arenaSoundEnabled()) return;
    try {
      if (!arenaAudioCtx) arenaAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (arenaAudioCtx.state === "suspended") arenaAudioCtx.resume();
    } catch (e) { return; }
    if (kind === "capture") { arenaTone(150, 60, 0.13, "sawtooth", 0.18); arenaNoise(0.09, 0.14); }
    else if (kind === "check") { arenaTone(880, 880, 0.09, "sine", 0.16); arenaTone(880, 880, 0.12, "sine", 0.16, 0.13); }
    else if (kind === "castle") { arenaTone(220, 140, 0.07, "triangle", 0.16); arenaTone(220, 140, 0.07, "triangle", 0.16, 0.11); }
    else if (kind === "promo") { [523, 659, 784].forEach(function (f, i) { arenaTone(f, f, 0.11, "sine", 0.15, i * 0.09); }); }
    else if (kind === "win") { [523, 659, 784, 1046].forEach(function (f, i) { arenaTone(f, f, 0.14, "sine", 0.16, i * 0.11); }); }
    else if (kind === "lose") { [392, 330, 262].forEach(function (f, i) { arenaTone(f, f, 0.16, "sine", 0.15, i * 0.13); }); }
    else if (kind === "draw") { arenaTone(440, 440, 0.14, "sine", 0.14); arenaTone(440, 440, 0.18, "sine", 0.14, 0.17); }
    else if (kind === "undo") { arenaTone(320, 180, 0.1, "triangle", 0.13); }
    else { arenaTone(230, 140, 0.08, "triangle", 0.16); arenaNoise(0.03, 0.05); } /* move */
  }
  function arenaToggleSound() {
    var on = !arenaSoundEnabled();
    if (typeof settings !== "undefined" && settings) {
      settings.sound = on;
      store.set("settings", settings);
      if (typeof applySettings === "function") { try { applySettings(); } catch (e) {} }
    } else arenaSoundFallback = on;
    arenaUpdateChrome();
    toast(on ? "🔊 Sound an" : "🔇 Sound aus");
    if (on) arenaPlaySound("move");
  }

  /* ---------- PGN / FEN ---------- */
  function arenaPGN() {
    if (!game) return "";
    var white, black, whiteElo, blackElo;
    var players = game.room && game.room.players;
    if (isSpectator() && players && players.w && players.b) {
      white = players.w.name; black = players.b.name;
      whiteElo = players.w.elo; blackElo = players.b.elo;
    } else {
      var oppElo = game.mode === "bot" ? game.bot.rating : (game.oppElo || null);
      if (game.myColor === "w") {
        white = profile.name; black = $("oppName").textContent; whiteElo = profile.elo; blackElo = oppElo;
      } else {
        black = profile.name; white = $("oppName").textContent; blackElo = profile.elo; whiteElo = oppElo;
      }
    }
    var result = arenaLastResult;
    if (!result) { var st = gameStatus(game.s); result = st.over ? st.result : "*"; }
    result = result.replace("½-½", "1/2-1/2");
    var d = new Date();
    var date = d.getFullYear() + "." + String(d.getMonth() + 1).padStart(2, "0") + "." + String(d.getDate()).padStart(2, "0");
    var headers = [
      ["Event", game.mode === "bot" ? "SchachArena Bot-Partie" : "SchachArena Multiplayer"],
      ["Site", "SchachArena"], ["Date", date], ["Round", "-"],
      ["White", white], ["Black", black], ["Result", result],
      ["TimeControl", game.tc && game.tc.base ? game.tc.base + "+" + game.tc.inc : "-"],
    ];
    if (whiteElo) headers.push(["WhiteElo", whiteElo]);
    if (blackElo) headers.push(["BlackElo", blackElo]);
    if (arenaLastReason) headers.push(["Termination", arenaLastReason]);
    var pgn = headers.map(function (h) { return "[" + h[0] + ' "' + String(h[1]).replace(/"/g, "'") + '"]'; }).join("\n") + "\n\n";
    var line = "";
    game.sans.forEach(function (san, i) {
      var tok = (i % 2 === 0 ? (i / 2 + 1) + ". " : "") + san;
      if (line && (line + " " + tok).length > 80) { pgn += line + "\n"; line = tok; }
      else line = line ? line + " " + tok : tok;
    });
    pgn += (line ? line + " " : "") + result + "\n";
    return pgn;
  }
  function arenaCopyText(text, label) {
    function done() { toast("📋 " + label + " kopiert!"); }
    function fallback() {
      var ta = el("textarea");
      ta.value = text;
      ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); done(); }
      catch (e) { toast(label + ": " + text); }
      ta.remove();
    }
    if (navigator.clipboard && navigator.clipboard.writeText)
      navigator.clipboard.writeText(text).then(done).catch(fallback);
    else fallback();
  }
  function arenaCopyPGN() {
    if (!game) return toast("Keine Partie zum Kopieren.");
    arenaCopyText(arenaPGN(), "PGN");
  }
  function arenaCopyFEN() {
    if (!game) return toast("Keine Partie zum Kopieren.");
    if (arenaPreviewPly !== null) {
      var entry = arenaRebuildStates()[arenaPreviewPly];
      if (entry) return arenaCopyText(toFEN(entry.s), "FEN (" + arenaPreviewLabel() + ")");
    }
    arenaCopyText(toFEN(game.s), "FEN");
  }

  /* ---------- Revanche / Zug zurück / Zen ---------- */
  function arenaRematch() {
    if (!game) return toast("Keine Partie für eine Revanche.");
    if (isSpectator()) return toast("Als Zuschauer kannst du keine Revanche starten.");
    if (!game.over && !window.confirm("Laufende Partie abbrechen und Revanche mit getauschter Farbe starten?")) return;
    if (game.mode === "bot") {
      var bot = game.bot, tc = game.tc, color = opp(game.myColor);
      newBotGame(bot, color, tc);
      toast("🔁 Revanche gegen " + bot.name + " – du spielst jetzt " + (color === "w" ? "Weiß" : "Schwarz") + "!");
      return;
    }
    var tc2 = game.tc, color2 = opp(game.myColor);
    toast("🔁 Erstelle neuen Revanche-Raum …");
    fetch("/api/room/create", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: profile.name, elo: profile.elo, tc: tc2.id, color: color2 }),
    }).then(function (r) {
      return r.json().then(function (data) {
        if (!r.ok) throw new Error(data.error || "Raum konnte nicht erstellt werden");
        enterRoom(data, tc2);
        toast("🔁 Revanche-Raum " + data.room.code + " erstellt – Link steht im Chat!");
      });
    }).catch(function (e) { toast(e.message || "Server nicht erreichbar."); });
  }

  function arenaUndo() {
    if (!game || game.mode !== "bot") return toast("Zug zurück geht nur gegen Bots.");
    if (!game.sans.length) return toast("Noch kein Zug zum Zurücknehmen.");
    if (game.thinking) return toast("Warte kurz, der Bot denkt noch …");
    var states = arenaRebuildStates();
    var ply = game.sans.length;
    var steps = null;
    [2, 1].forEach(function (cand) {
      if (steps === null && cand <= ply && states[ply - cand] && states[ply - cand].s.turn === game.myColor) steps = cand;
    });
    if (steps === null) steps = Math.min(2, ply);
    var target = ply - steps;
    var entry = states[target];
    if (!entry) return toast("Zurücknehmen gerade nicht möglich.");
    game.s = cloneState(entry.s);
    game.sans = game.sans.slice(0, target);
    game.lastMove = entry.lastMove || null;
    game.hintSq = -1;
    game.over = false;
    game.thinking = false;
    if (entry.clocks) game.clocks = { w: entry.clocks.w, b: entry.clocks.b };
    game.lastTick = Date.now();
    arenaStatesByPly = arenaStatesByPly.slice(0, target + 1);
    arenaStatesKey = game.sans.join(" ");
    arenaPreviewPly = null;
    arenaLastResult = null;
    arenaLastReason = "";
    if (typeof gameClick !== "undefined" && gameClick.reset) gameClick.reset();
    setStatus(game.s.turn === game.myColor ? "Dein Zug! (Zug zurückgenommen ↩)" : game.bot.name + " denkt nach …");
    say(pick(["Okay, Zug zurück! Aber nur diesmal 😄", "Zurückgenommen? Na gut, zeig mir deinen besseren Plan!"]));
    drawGame();
    if (typeof startClock === "function") startClock();
    arenaPlaySound("undo");
    if (game.s.turn !== game.myColor) setTimeout(botTurn, 500);
  }

  function arenaSetZen(on) {
    arenaZen = !!on;
    var view = $("view-game");
    if (view) view.classList.toggle("arena-zen", arenaZen);
    document.body.classList.toggle("arena-zen-on", arenaZen);
    var exit = $("arenaZenExitBtn");
    if (exit) exit.classList.toggle("hidden", !arenaZen);
    arenaUpdateChrome();
  }
  function arenaToggleZen() {
    arenaSetZen(!arenaZen);
    toast(arenaZen ? "🧘 Zen-Modus: nur du und das Brett. Esc beendet ihn." : "Zen-Modus aus.");
  }

  /* ---------- Kopf-/Status-Anzeigen + Button-Zustände ---------- */
  function arenaUpdateChrome() {
    var meta = $("arenaMeta"), spec = $("arenaSpectators");
    if (spec) {
      var n = arenaSpectators;
      if (n === null && game && game.mode === "bot") n = 0;
      spec.textContent = "👁 " + (n === null ? "–" : n) + (n === 1 ? " Zuschauer" : " Zuschauer");
    }
    if (meta) {
      if (!game) meta.textContent = "Keine laufende Partie";
      else {
        var tcText = game.tc ? game.tc.id + " " + game.tc.label : "";
        meta.textContent = isSpectator()
          ? "👁 Zuschauer · " + tcText + (game.room ? " · Raum " + game.room.code : "")
          : game.mode === "bot"
            ? "🤖 Bot-Partie · " + tcText + " · Du: " + myColorName()
            : "🌐 Multiplayer · " + tcText + " · Du: " + myColorName() + (game.room ? " · Raum " + game.room.code : "");
        if (game.over) meta.textContent += " · beendet";
      }
    }
    var specBar = $("arenaSpectatorBar");
    if (specBar) specBar.classList.toggle("hidden", !isSpectator());
    var oppLabel = $("arenaClockOppLabel"), myLabel = $("arenaClockMyLabel");
    if (oppLabel && $("oppName")) oppLabel.textContent = $("oppName").textContent;
    if (myLabel && $("myName")) myLabel.textContent = $("myName").textContent;
    var noGame = !game, over = !!(game && game.over), spectator = isSpectator();
    function setDisabled(id, disabled) { var b = $(id); if (b) b.disabled = !!disabled; }
    setDisabled("resignBtn", noGame || over || spectator);
    setDisabled("drawBtn", noGame || over || spectator);
    setDisabled("flipBtn", noGame);
    setDisabled("analyzeBtn", noGame);
    setDisabled("arenaRematchBtn", noGame || spectator);
    setDisabled("arenaUndoBtn", noGame || game.mode !== "bot" || !game.sans.length || game.thinking);
    setDisabled("arenaPgnBtn", noGame);
    setDisabled("arenaFenBtn", noGame);
    var rematch = $("arenaRematchBtn");
    if (rematch) rematch.classList.toggle("arena-rematch-ready", over && !spectator);
    var live = $("arenaLiveBtn");
    if (live) live.classList.toggle("arena-live-alert", arenaPreviewPly !== null);
    var sound = $("arenaSoundBtn");
    if (sound) {
      var on = arenaSoundEnabled();
      sound.textContent = on ? "🔊 Sound an" : "🔇 Sound aus";
      sound.setAttribute("aria-pressed", on ? "true" : "false");
    }
    var zen = $("arenaZenBtn");
    if (zen) zen.textContent = arenaZen ? "🧘 Zen aus" : "🧘 Zen-Modus";
    var input = $("arenaChatInput"), send = $("arenaChatSend");
    if (input) {
      input.disabled = noGame;
      input.placeholder = noGame ? "Starte eine Partie zum Chatten"
        : spectator ? "Als Zuschauer schreiben …"
        : game.mode === "bot" ? "Nachricht an " + game.bot.name + " …"
        : "Nachricht an deinen Gegner …";
    }
    if (send) send.disabled = noGame;
    document.querySelectorAll("#arenaQuickChat .arena-quick-btn").forEach(function (b) { b.disabled = noGame; });
  }

  /* ---------- Hooks (bestehende Funktionen wrappen) ---------- */
  var origDrawGame = drawGame;
  drawGame = function () {
    arenaBuildLayout();
    arenaEnsureSession();
    origDrawGame();
    if (!game) { arenaUpdateChrome(); return; }
    arenaRenderMoveTable();
    arenaRenderPreview();
    arenaUpdateChrome();
  };

  var origApplyGameMove = applyGameMove;
  applyGameMove = function (m) {
    arenaEnsureSession();
    var plyBefore = game ? game.sans.length : 0;
    var wasCapture = !!(m && (m.capture || m.epCapture || (game && game.s.board[m.to])));
    if (game && !arenaStatesByPly[plyBefore]) {
      arenaStatesByPly[plyBefore] = {
        s: cloneState(game.s),
        clocks: game.clocks ? { w: game.clocks.w, b: game.clocks.b } : null,
        lastMove: game.lastMove || null,
      };
    }
    origApplyGameMove(m);
    if (!game) return;
    arenaStatesByPly[game.sans.length] = {
      s: cloneState(game.s),
      clocks: game.clocks ? { w: game.clocks.w, b: game.clocks.b } : null,
      lastMove: game.lastMove || null,
    };
    arenaStatesByPly.length = game.sans.length + 1;
    arenaStatesKey = game.sans.join(" ");
    if (game.over) {
      var score = arenaLastResult === "½-½" ? 0.5
        : (arenaLastResult === "1-0") === (game.myColor === "w") ? 1 : 0;
      arenaPlaySound(score === 1 ? "win" : score === 0 ? "lose" : "draw");
    } else if (inCheck(game.s, game.s.turn)) arenaPlaySound("check");
    else if (m && m.promo) arenaPlaySound("promo");
    else if (m && m.castle) arenaPlaySound("castle");
    else if (wasCapture) arenaPlaySound("capture");
    else arenaPlaySound("move");
    arenaUpdateChrome();
  };

  var origSyncRoom = syncRoom;
  syncRoom = function (room) {
    arenaEnsureSession();
    var prevSans = game && game.sans ? game.sans.length : 0;
    var firstSync = arenaLastSyncGame !== game;
    origSyncRoom(room);
    if (!game || !room) return;
    arenaLastSyncGame = game;
    if (!game.room) game.room = {};
    game.room.chat = room.chat;
    game.room.players = room.players;
    if (room.players) {
      var oppPlayer = room.players[opp(game.myColor)];
      if (oppPlayer) game.oppName = oppPlayer.name;
    }
    if (room.me) game.spectator = false;
    else if (room.me === null && !game.room.token) game.spectator = true;
    var specCount = room.spectators !== undefined ? room.spectators
      : room.spectatorCount !== undefined ? room.spectatorCount : room.watchers;
    if (Array.isArray(specCount)) arenaSpectators = specCount.length;
    else if (typeof specCount === "number") arenaSpectators = specCount;
    game.room.spectators = arenaSpectators;
    if (Array.isArray(room.chat)) arenaApplyRoomChat(room.chat);
    if (!firstSync && game.sans.length > prevSans) {
      var san = game.sans[game.sans.length - 1] || "";
      arenaPlaySound(san.indexOf("#") >= 0 || san.indexOf("+") >= 0 ? "check"
        : san.indexOf("=") >= 0 ? "promo"
        : san.indexOf("O-O") === 0 ? "castle"
        : san.indexOf("x") >= 0 ? "capture" : "move");
    }
    arenaUpdateChrome();
  };

  var origSay = say;
  say = function (text) {
    if (text && game && game.mode === "bot") {
      arenaEnsureSession();
      var now = Date.now();
      if (!(arenaLastBotSay.text === text && now - arenaLastBotSay.at < 2000)) {
        arenaLastBotSay = { text: text, at: now };
        arenaAddChat(game.bot.name, text, "bot", true);
      }
    }
    origSay(text);
  };

  var origNewBotGame = newBotGame;
  newBotGame = function (bot, colorChoice, tc) {
    origNewBotGame(bot, colorChoice, tc);
    arenaEnsureSession();
    arenaUpdateChrome();
  };

  var origEnterRoom = enterRoom;
  enterRoom = function (data, tc) {
    origEnterRoom(data, tc);
    arenaEnsureSession();
    if (game && game.room && game.room.code) {
      var link = location.origin + location.pathname + "?room=" + game.room.code;
      arenaSystemChat("🌐 Raum " + game.room.code + " – Link für deinen Freund: " + link);
    }
    arenaUpdateChrome();
  };

  var origEndGame = endGame;
  endGame = function (result, reason) {
    var wasOver = !!(game && game.over);
    origEndGame(result, reason);
    if (game && game.over && !wasOver) {
      arenaEnsureSession();
      arenaLastResult = result;
      arenaLastReason = reason || "";
      arenaSystemChat("🏁 Partie beendet: " + result + (reason ? " (" + reason + ")" : "") +
        (isSpectator() ? "" : " – Revanche gefällig? 🔁"));
      arenaUpdateChrome();
    }
  };

  var origCleanupGame = cleanupGame;
  cleanupGame = function () {
    origCleanupGame();
    arenaEnsureSession();
    arenaUpdateChrome();
  };

  var origSwitchView = switchView;
  switchView = function (name) {
    if (name !== "game" && arenaZen) arenaSetZen(false);
    origSwitchView(name);
    if (name === "game") {
      arenaBuildLayout();
      arenaEnsureSession();
      if (game) drawGame(); else arenaUpdateChrome();
    }
  };

  /* Tastatur: Blättern + Esc für Zen */
  document.addEventListener("keydown", function (e) {
    var view = $("view-game");
    if (!view || view.classList.contains("hidden")) return;
    if (e.key === "Escape" && arenaZen) { arenaSetZen(false); return; }
    var tag = e.target && e.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || !game) return;
    if (e.key === "ArrowLeft") { e.preventDefault(); arenaNavStep(-1); }
    else if (e.key === "ArrowRight") { e.preventDefault(); arenaNavStep(1); }
    else if (e.key === "Home") { e.preventDefault(); arenaGoToPly(0); }
    else if (e.key === "End") { e.preventDefault(); arenaGoLive(); }
  });

  /* Button-Zustände (Bot denkt) + fremd gesetztes game (Zuschauer) auffangen */
  setInterval(function () {
    var view = $("view-game");
    if (!view || view.classList.contains("hidden")) return;
    if (game && game !== arenaSessionGame) { arenaEnsureSession(); drawGame(); return; }
    arenaUpdateChrome();
  }, 700);

  /* ---------- Öffentliche Funktionen ---------- */
  window.arenaBuildLayout = arenaBuildLayout;
  window.arenaSendChat = arenaSendChat;
  window.arenaQuickChat = arenaQuickChat;
  window.arenaRenderChat = arenaRenderChat;
  window.arenaApplyRoomChat = arenaApplyRoomChat;
  window.arenaGoToPly = arenaGoToPly;
  window.arenaGoLive = arenaGoLive;
  window.arenaNavStep = arenaNavStep;
  window.arenaRebuildStates = arenaRebuildStates;
  window.arenaPGN = arenaPGN;
  window.generatePGN = arenaPGN;
  window.arenaCopyPGN = arenaCopyPGN;
  window.arenaCopyFEN = arenaCopyFEN;
  window.arenaRematch = arenaRematch;
  window.arenaUndo = arenaUndo;
  window.arenaToggleZen = arenaToggleZen;
  window.arenaSetZen = arenaSetZen;
  window.arenaToggleSound = arenaToggleSound;
  window.arenaPlaySound = arenaPlaySound;
  window.arenaUpdateChrome = arenaUpdateChrome;
  window.Arena2 = {
    buildLayout: arenaBuildLayout, sendChat: arenaSendChat, quickChat: arenaQuickChat,
    goToPly: arenaGoToPly, goLive: arenaGoLive, navStep: arenaNavStep,
    rebuildStates: arenaRebuildStates, pgn: arenaPGN, copyPGN: arenaCopyPGN,
    copyFEN: arenaCopyFEN, rematch: arenaRematch, undo: arenaUndo,
    toggleZen: arenaToggleZen, setZen: arenaSetZen,
    toggleSound: arenaToggleSound, playSound: arenaPlaySound,
    get previewPly() { return arenaPreviewPly; },
    get chatLog() { return arenaChatLog; },
  };

  arenaBuildLayout();
  if (game) drawGame(); else arenaUpdateChrome();
})();
