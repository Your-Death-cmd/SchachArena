"use strict";
/* SchachArena Extra: Dropdowns, Seiten, Profil-Statistiken (eigenes Design) */
const CATS=[
 {id:"ultrabullet",name:"Ultrabullet",icon:saIcon("ultrabullet"),color:"#e74c3c"},
 {id:"bullet",name:"Bullet",icon:saIcon("bullet"),color:"#d64f00"},
 {id:"blitz",name:"Blitz",icon:saIcon("blitz"),color:"#f39c12"},
 {id:"rapid",name:"Schnellschach",icon:saIcon("rapid"),color:"#629924"},
 {id:"classical",name:"Klassisch",icon:saIcon("classical"),color:"#3692e7"},
 {id:"correspondence",name:"Fernschach",icon:saIcon("correspondence"),color:"#8e44ad"},
 {id:"puzzle",name:"Aufgaben",icon:saIcon("puzzle"),color:"#16a085"},
 {id:"storm",name:"Puzzle Storm",icon:saIcon("storm"),color:"#e67e22"},
 {id:"racer",name:"Puzzle Racer",icon:saIcon("racer"),color:"#c0392b"},
];
let settings=store.get("settings",{piece:"arena",board:"brown",lang:"de",coords:true,sound:false,confirm:false});
if(!settings.boardV2){settings.boardV2=1;if(settings.piece==="classic")settings.piece="arena";}
function migrate(){
 profile.byCat=profile.byCat||{}; profile.catHistory=profile.catHistory||{};
 for(const c of CATS){ if(!profile.byCat[c.id])profile.byCat[c.id]=emptyCat();
   if(c.id==="puzzle"&&!profile.byCat.puzzle.games){profile.byCat.puzzle.elo=profile.puzzleElo||800;profile.byCat.puzzle.games=profile.puzzlesSolved||0;}
   if(!Array.isArray(profile.catHistory[c.id]))profile.catHistory[c.id]=[profile.byCat[c.id].elo]; }
 profile.created=profile.created||Date.now(); profile.lastActive=Date.now();
 profile.playSeconds=profile.playSeconds||0; profile.tournamentPoints=profile.tournamentPoints||0;
 profile.recentGames=profile.recentGames||[]; profile.streakBest=profile.streakBest||0;
}
migrate();
const BOARD_THEMES={brown:["#f0d9b5","#b58863"],green:["#ffffdd","#86a666"],blue:["#dee3e6","#8ca2ad"],purple:["#e8e0f0","#7d6ba8"],grey:["#ececec","#8a8a8a"],pink:["#fde8f0","#d48bb0"],wood:["#e8cfa8","#9c6b3f"],dark:["#c3c6ce","#6f7380"]};
const BOARD_NAMES={brown:"Braun",green:"Grün",blue:"Blau",purple:"Lila",grey:"Grau",pink:"Rosa",wood:"Holz",dark:"Dunkel"};
const PIECE_NAMES={arena:"Arena (neu)",classic:"Klassisch",outline:"Umriss",letters:"Buchstaben"};
const PIECE_STYLES={arena:{k:"♚",q:"♛",r:"♜",b:"♝",n:"♞",p:"♟"},classic:{k:"♚",q:"♛",r:"♜",b:"♝",n:"♞",p:"♟"},outline:{k:"♔",q:"♕",r:"♖",b:"♗",n:"♘",p:"♙"},letters:{k:"K",q:"D",r:"T",b:"L",n:"S",p:"B"}};
function applySettings(){
 const t=BOARD_THEMES[settings.board]||BOARD_THEMES.brown;
 document.documentElement.style.setProperty("--light",t[0]);document.documentElement.style.setProperty("--dark",t[1]);
 Object.assign(GLYPH,PIECE_STYLES[settings.piece]||PIECE_STYLES.arena);
 window.SA_PIECE_STYLE=settings.piece||"arena"; window.SA_COORDS=settings.coords!==false;
 store.set("settings",settings); applyLang();
}
const I18N={SPIELEN:"PLAY",AUFGABEN:"PUZZLES",LERNEN:"LEARN",ZUSCHAUEN:"WATCH",GEMEINSCHAFT:"COMMUNITY",WERKZEUGE:"TOOLS",ANMELDEN:"LOG IN",REGISTRIEREN:"SIGN UP"};
function applyLang(){
 document.querySelectorAll(".nav-item>button").forEach(b=>{const de=b.dataset.de||b.textContent.trim();b.dataset.de=de;b.textContent=settings.lang==="en"?(I18N[de]||de):de;});
 $("topLoginBtn").textContent=settings.lang==="en"?"LOG IN":"ANMELDEN";
 $("topRegisterBtn").textContent=settings.lang==="en"?"SIGN UP":"REGISTRIEREN";
 document.documentElement.lang=settings.lang;
}
/* Navigation erweitern */
const origSwitch=switchView;
switchView=function(name){
 if(name==="page"){currentView="page";document.querySelectorAll(".view").forEach(v=>v.classList.toggle("hidden",v.id!=="view-page"));window.scrollTo(0,0);return;}
 $("view-page").classList.add("hidden"); origSwitch(name);
};
function page(title,html,bind){switchView("page");$("pageTitle").textContent=title;$("pageContent").innerHTML=html;if(bind)bind();}
function cards(items){return "<div class='page-grid'>"+items.map((x,i)=>"<div class='page-card'><h3>"+x[0]+"</h3><p class='sub'>"+x[1]+"</p><button class='btn' data-card='"+i+"'>Öffnen</button></div>").join("")+"</div>";}
function bindCards(fns){document.querySelectorAll("[data-card]").forEach(b=>b.onclick=()=>fns[+b.dataset.card]());}
function puzzleTheme(p){const t=p.title.toLowerCase();return t.includes("matt")?"Matt":t.includes("gabel")?"Gabel":t.includes("umwand")?"Umwandlung":"Taktik";}
function openPuzzle(p){switchView("puzzles");startPuzzle(p);}
/* Seiten */
const PAGES={
 aufgaben:()=>switchView("puzzles"),
 themen:()=>{const th=[...new Set(PUZZLES.map(puzzleTheme))];
  page("Aufgabenthemen",cards(th.map(t=>[t,PUZZLES.filter(p=>puzzleTheme(p)===t).length+" Aufgaben"])),
   ()=>bindCards(th.map(t=>()=>{const list=PUZZLES.filter(p=>puzzleTheme(p)===t);
    page("Thema: "+t,cards(list.map(p=>[p.title,"Rating "+p.rating])),()=>bindCards(list.map(p=>()=>openPuzzle(p))));})));},
 uebersicht:()=>page("Aufgabenübersicht","<div class='card'><p class='sub'>Wähle einen Modus:</p><div class='row'><button class='btn' id='ovP'>Aufgaben</button><button class='btn' id='ovS'>Storm</button><button class='btn' id='ovR'>Racer</button><button class='btn' id='ovSt'>Streak</button></div></div>",
  ()=>{$("ovP").onclick=()=>switchView("puzzles");$("ovS").onclick=()=>switchView("storm");$("ovR").onclick=()=>switchView("racer");$("ovSt").onclick=()=>PAGES.streak();}),
 streak:()=>{let n=0,q=shuffledPuzzles().sort((a,b)=>a.rating-b.rating),idx=0;
  page("Puzzle Streak","<p class='sub'>Löse Aufgaben hintereinander – ein Fehler beendet die Serie!</p><div class='storm-hud'><div>🔥 Serie <b id='stN'>0</b></div><div>🏆 Rekord <b>"+profile.streakBest+"</b></div></div><div id='stBoard' class='board'></div><div id='stMsg' class='game-status'></div><button class='big-btn' id='stStart'>Streak starten</button>");
  const runner=makePuzzleRunner($("stBoard"),$("stMsg"),{onSolved(){n++;$("stN").textContent=n;$("stMsg").textContent="✅ Serie "+n+"!";setTimeout(()=>runner.start(q[idx++%q.length]),450);},
   onWrong(){profile.streakBest=Math.max(profile.streakBest,n);saveProfile();$("stMsg").textContent="❌ Serie vorbei: "+n+" · Rekord "+profile.streakBest;$("stStart").classList.remove("hidden");}});
  $("stStart").onclick=()=>{n=0;idx=0;$("stN").textContent=0;$("stStart").classList.add("hidden");runner.start(q[idx++]);};},
 storm:()=>switchView("storm"), racer:()=>switchView("racer"),
 grundlagen:()=>page("Grundlagen",cards([["Figuren ziehen","König, Dame, Turm, Läufer, Springer, Bauer"],["Matt & Patt","So endet eine Partie"],["Rochade","König in Sicherheit bringen"],["Eröffnungstipps","Zentrum, Entwicklung, Königssicherheit"]]),
  ()=>bindCards([0,1,2,3].map(i=>()=>page("Grundlagen","<div class='card'><p>"+["Springer springt im L, Läufer diagonal, Turm gerade, Dame beides, König ein Feld, Bauer vorwärts und schlägt diagonal.","Matt: König im Schach ohne Flucht. Patt: kein Zug, aber kein Schach – Remis.","König zwei Felder zum Turm, Turm daneben – nur wenn beide noch nicht gezogen haben und kein Feld angegriffen ist.","Besetze das Zentrum, entwickle Springer und Läufer, rochiere früh."][i]+"</p><button class='btn' onclick='PAGES.grundlagen()'>Zurück</button></div>")))),
 trainieren:()=>page("Trainieren",cards([["Gegen Bots","12 Bots von 400 bis 2800"],["Aufgaben","Taktik trainieren"],["Puzzle Storm","3 Minuten Tempo"],["Koordinaten","Felder lernen"]]),
  ()=>bindCards([()=>switchView("bots"),()=>switchView("puzzles"),()=>switchView("storm"),()=>PAGES.koordinaten()])),
 koordinaten:()=>{let target="",score=0,left=30,timer=null;
  page("Koordinaten","<p class='sub'>Tippe so schnell wie möglich auf das genannte Feld!</p><div class='coord-game' id='coTarget'>Bereit?</div><div class='storm-hud'><div>⏱ <b id='coTime'>30</b></div><div>⭐ <b id='coScore'>0</b></div></div><div id='coBoard' class='board'></div><button class='big-btn' id='coStart'>Starten (30 Sek.)</button>");
  const draw=()=>renderBoard($("coBoard"),startState(),{onSquare(i){if(!timer)return;if(sqName(i)===target){score++;$("coScore").textContent=score;next();}else score=Math.max(0,score-1),$("coScore").textContent=score;}});
  const next=()=>{target=FILES[Math.floor(Math.random()*8)]+(1+Math.floor(Math.random()*8));$("coTarget").textContent=target;};
  draw();$("coStart").onclick=()=>{score=0;left=30;$("coScore").textContent=0;next();clearInterval(timer);
   timer=setInterval(()=>{left--;$("coTime").textContent=left;if(left<=0){clearInterval(timer);timer=null;$("coTarget").textContent="Fertig! "+score+" Punkte 🎉";}},1000);};},
 studien:()=>page("Studien",cards([["Eröffnungen","Italienisch, Spanisch, London, Sizilianisch"],["Schachfallen","Schäfermatt, Legal, Stafford"],["Mattmuster","Grundreihe, Boden, Erstickt"],["Endspiele","Dame/Turm gegen König, Bauern"]]),
  ()=>bindCards([()=>PAGES.eroeffnungen(),()=>switchView("puzzles"),()=>switchView("puzzles"),()=>PAGES.trainer()])),
 trainer:()=>page("Trainer","<div class='card'><p>Der Trainer zeigt dir den besten Zug in jeder Stellung.</p><div id='trBoard' class='board'></div><div id='trMsg' class='game-status'></div><div class='row'><button class='btn' id='trHint'>💡 Bester Zug</button><button class='btn' id='trBot'>Gegen Bot üben</button></div></div>",
  ()=>{let s=startState();const click=makeBoardClick(()=>s,()=>s.turn,m=>{s=applyMove(s,m);draw();const bm=botChooseMove(s,{rating:1200});if(bm)setTimeout(()=>{s=applyMove(s,bm);draw();},400);},draw);
   function draw(){renderBoard($("trBoard"),s,{selected:click.selected,targets:click.selected>=0?targetsFrom(s,click.selected):[],onSquare:i=>click.click(i)});}
   draw();$("trHint").onclick=()=>{const m=botChooseMove(s,{rating:2400});$("trMsg").textContent=m?"Trainer-Tipp: "+moveSAN(s,m):"Keine Züge mehr.";};
   $("trBot").onclick=()=>switchView("bots");}),
 zuschauen:()=>{switchView("play");switchTab("lobby");},
 spieler:async()=>{page("Spieler","<div id='plList'>Lädt …</div>");
  try{const d=await(await fetch("/api/rank")).json();
   $("plList").innerHTML=(d.rank||[]).length?d.rank.map((u,i)=>"<div class='rank-row'><div class='pos'>"+(i+1)+".</div><div class='grow'><b>"+esc(u.name)+"</b><br><span class='sub'>"+u.games+" Partien</span></div><b>"+u.elo+"</b></div>").join(""):"<p class='sub'>Noch keine Spieler mit Konto.</p>";
  }catch(e){$("plList").textContent="Nicht erreichbar.";}},
 teams:()=>{let teams=store.get("teams",[{name:"SchachArena Club",members:1,desc:"Alle willkommen!"}]);
  page("Teams",cards(teams.map(t=>[t.name,t.desc+" · "+t.members+" Mitglieder"])).concat("<div class='card'><h3>Team gründen</h3><div class='row'><input id='teamName' placeholder='Teamname'><button class='btn' id='teamCreate'>Gründen</button></div></div>"),
  ()=>{bindCards(teams.map(t=>()=>toast("Du bist im Team "+t.name+" ♟️")));
   $("teamCreate").onclick=()=>{const n=$("teamName").value.trim();if(!n)return;teams.push({name:n,members:1,desc:"Von "+profile.name});store.set("teams",teams);PAGES.teams();};});},
 forum:()=>{let posts=store.get("forum",[{name:"SchachArena",text:"Willkommen im Forum! Welche Eröffnung spielt ihr am liebsten?",at:Date.now()}]);
  page("Forum",posts.map(p=>"<div class='forum-post'><b>"+esc(p.name)+"</b> <span class='sub'>"+new Date(p.at).toLocaleDateString("de-DE")+"</span><p>"+esc(p.text)+"</p></div>").join("")+
   "<div class='card'><h3>Neuer Beitrag</h3><textarea id='forumText' placeholder='Schreib etwas …'></textarea><button class='btn' id='forumSend'>Posten</button></div>",
  ()=>{$("forumSend").onclick=()=>{const t=$("forumText").value.trim();if(!t)return;posts.unshift({name:profile.name,text:t,at:Date.now()});store.set("forum",posts.slice(0,50));PAGES.forum();};});},
 blog:()=>page("Blog",cards([["SchachArena ist da!","Bots, Multiplayer, Storm und Racer – kostenlos ohne Werbung."],["Puzzle Storm erklärt","3 Minuten, Combo-Bonus, Fehler kosten Zeit."],["So steigt deine Wertung","Spiele gewertete Partien gegen stärkere Gegner."]]),
  ()=>bindCards([0,1,2].map(()=>()=>toast("Viel Spaß auf SchachArena ♟️")))),
 analyse:()=>PAGES.boardTool("Analysebrett",startState()),
 eroeffnungen:()=>{const ops=[["Italienische Partie","e4 e5 Sf3 Sc6 Lc4 Lc5"],["Spanische Partie","e4 e5 Sf3 Sc6 Lb5 a6"],["Londoner System","d4 d5 Lf4 Sf6 e3 e6"],["Sizilianische Verteidigung","e4 c5 Sf3 d6 d4 cxd4"],["Französische Verteidigung","e4 e6 d4 d5"],["Caro-Kann","e4 c6 d4 d5"]];
  page("Eröffnungen",cards(ops.map(o=>[o[0],o[1]])),()=>bindCards(ops.map(o=>()=>toast(o[0]+": "+o[1]))));},
 aufbauen:()=>{let s=startState(),selPiece="wP";
  page("Stellung aufbauen","<div class='editor-tools' id='edTools'></div><div id='edBoard' class='board'></div><div class='row'><button class='btn' id='edClear'>Leer</button><button class='btn' id='edStart'>Grundstellung</button><button class='btn' id='edTurn'>Seite wechseln</button></div><p>FEN:</p><textarea id='edFen'></textarea><div class='row'><button class='btn' id='edLoad'>FEN laden</button><button class='btn' id='edPlay'>Gegen Bot spielen</button></div>");
  const tools=$("edTools");
  for(const c of["w","b"])for(const t of["k","q","r","b","n","p"]){const b=document.createElement("button");b.innerHTML=pieceHTML(t,c);b.className="editor-piece";b.style.color=c==="w"?"#fafafa":"#111";b.style.textShadow="0 1px 2px #000";
   b.onclick=()=>{selPiece=c+t;tools.querySelectorAll("button").forEach(x=>x.classList.remove("active"));b.classList.add("active");};tools.appendChild(b);}
  const erase=document.createElement("button");erase.textContent="✕";erase.onclick=()=>selPiece="";tools.appendChild(erase);
  function draw(){renderBoard($("edBoard"),s,{onSquare(i){s.board[i]=selPiece?{c:selPiece[0],t:selPiece[1]}:null;draw();}});$("edFen").value=toFEN(s);}
  draw();$("edClear").onclick=()=>{s=startState();s.board=Array(64).fill(null);draw();};
  $("edStart").onclick=()=>{s=startState();draw();};$("edTurn").onclick=()=>{s.turn=opp(s.turn);draw();};
  $("edLoad").onclick=()=>{try{s=parseFEN($("edFen").value.trim());draw();}catch(e){toast("FEN nicht verstanden.");}};
  $("edPlay").onclick=()=>{newBotGame(BOTS[3],"w",selectedTc);game.s=s;drawGame();};},
 importieren:()=>page("Partie importieren","<p class='sub'>PGN oder FEN einfügen:</p><textarea id='impText' placeholder='1. e4 e5 2. Sf3 Sc6 …'></textarea><div class='row'><button class='btn' id='impBtn'>Importieren & analysieren</button></div><div id='impBoard' class='board'></div><div id='impMsg' class='game-status'></div>",
  ()=>{renderBoard($("impBoard"),startState(),{});
   $("impBtn").onclick=()=>{const txt=$("impText").value.trim();let s;
    if(txt.includes("/")){try{s=parseFEN(txt);}catch(e){return toast("FEN falsch.");}}
    else{s=startState();const toks=txt.replace(/\d+\.(\.\.)?/g," ").replace(/[{][^}]*[}]/g," ").split(/\s+/).filter(x=>x&&!/^(1-0|0-1|1\/2-1\/2|\*)$/.test(x));
     for(const tok of toks){const m=legalMoves(s).find(m=>moveSAN(s,m).replace(/[+#]/g,"")===tok.replace(/[+#]/g,"")||moveSAN(s,m)===tok);
      if(!m){toast("Zug nicht verstanden: "+tok);break;}s=applyMove(s,m);}}
    renderBoard($("impBoard"),s,{});const bm=botChooseMove(s,{rating:2400});
    $("impMsg").textContent="Stellung geladen. Bester Zug: "+(bm?moveSAN(s,bm):"–")+" · FEN "+toFEN(s);};}),
 suche:()=>page("Erweiterte Suche","<div class='card'><div class='row'><input id='advQ' placeholder='Spieler, Bot, Aufgabe, Eröffnung …'><button class='btn' id='advBtn'>Suchen</button></div><div id='advRes'></div></div>",
  ()=>{$("advBtn").onclick=async()=>{const q=$("advQ").value.trim().toLowerCase();let out=[];
   BOTS.filter(b=>b.name.toLowerCase().includes(q)).forEach(b=>out.push("🤖 Bot: "+b.name+" ("+b.rating+")"));
   PUZZLES.filter(p=>p.title.toLowerCase().includes(q)).forEach(p=>out.push("🧩 Aufgabe: "+p.title+" ("+p.rating+")"));
   try{const d=await(await fetch("/api/rank")).json();(d.rank||[]).filter(u=>u.name.toLowerCase().includes(q)).forEach(u=>out.push("👤 Spieler: "+u.name+" ("+u.elo+")"));}catch(e){}
   $("advRes").innerHTML=out.length?out.map(x=>"<p>"+esc(x)+"</p>").join(""):"<p class='sub'>Nichts gefunden.</p>";};}),
 boardTool:(title,init)=>{let s=init;
  page(title,"<div id='anBoard' class='board'></div><div id='anMsg' class='game-status'></div><div class='row'><button class='btn' id='anBest'>🔍 Bester Zug (Stockfish)</button><button class='btn' id='anReset'>Grundstellung</button><button class='btn' id='anFlip'>Drehen</button></div><p>FEN:</p><textarea id='anFen'></textarea>");
  let flipped=false;const click=makeBoardClick(()=>s,()=>s.turn,m=>{s=applyMove(s,m);draw();},draw);
  function draw(){renderBoard($("anBoard"),s,{flipped,selected:click.selected,targets:click.selected>=0?targetsFrom(s,click.selected):[],onSquare:i=>click.click(i)});$("anFen").value=toFEN(s);}
  draw();$("anReset").onclick=()=>{s=startState();draw();};$("anFlip").onclick=()=>{flipped=!flipped;draw();};
  $("anBest").onclick=async()=>{const r=await Stockfish.analyze(toFEN(s),20,1200).catch(()=>null);
   const m=r&&r.best?uciToMove(s,r.best):botChooseMove(s,{rating:2400});
   $("anMsg").textContent=m?"Bester Zug: "+moveSAN(s,m)+(r?" · Bewertung "+(r.mate!=null?"Matt in "+Math.abs(r.mate):(r.evalCp/100).toFixed(2)):""):"Keine Züge.";};},
};
window.PAGES=PAGES;
/* Profil-Dropdown + Einstellungen */
function settingsPage(kind){
 if(kind==="piece"||kind==="board"){
  const isPiece=kind==="piece",opts=isPiece?Object.keys(PIECE_STYLES):Object.keys(BOARD_THEMES);
  page(isPiece?"Figurenstil":"Brett","<div class='page-grid'>"+opts.map(o=>"<div class='page-card'><h3>"+(isPiece?PIECE_NAMES[o]:BOARD_NAMES[o])+"</h3>"+
   (isPiece?(o==="arena"?"<div class='piece-preview'>"+["k","q","r","b","n","p"].map(t=>pieceSVG(t,"w")).join("")+["k","q","r","b","n","p"].map(t=>pieceSVG(t,"b")).join("")+"</div>"
     :"<div style='font-size:40px'>"+Object.values(PIECE_STYLES[o]).join(" ")+"</div>"):
    "<div class='swatch' style='background:conic-gradient("+BOARD_THEMES[o][1]+" 25%,"+BOARD_THEMES[o][0]+" 0 50%,"+BOARD_THEMES[o][1]+" 0 75%,"+BOARD_THEMES[o][0]+" 0);background-size:28px 28px'></div>")+
   "<button class='btn' data-opt='"+o+"'>Wählen</button></div>").join("")+"</div><div id='setBoard' class='board'></div>",
  ()=>{renderBoard($("setBoard"),startState(),{});
   document.querySelectorAll("[data-opt]").forEach(b=>b.onclick=()=>{settings[kind]=b.dataset.opt;applySettings();renderBoard($("setBoard"),startState(),{});toast("Gespeichert ✓");});});
 }else if(kind==="lang"){
  page("Sprache",cards([["Deutsch","Menü auf Deutsch"],["English","Menu in English"]]),
   ()=>bindCards([()=>{settings.lang="de";applySettings();toast("Deutsch ✓");},()=>{settings.lang="en";applySettings();toast("English ✓");}]));
 }else{
  page("Einstellungen","<div class='card'>"+
   "<div class='settings-row'><span>Koordinaten anzeigen</span><input type='checkbox' id='setCoords' "+(settings.coords?"checked":"")+"></div>"+
   "<div class='settings-row'><span>Sound</span><input type='checkbox' id='setSound' "+(settings.sound?"checked":"")+"></div>"+
   "<div class='settings-row'><span>Zug bestätigen</span><input type='checkbox' id='setConfirm' "+(settings.confirm?"checked":"")+"></div>"+
   "<div class='settings-row'><span>Sprache</span><select id='setLang'><option value='de'>Deutsch</option><option value='en'>English</option></select></div>"+
   "<button class='big-btn' id='setSave'>Speichern</button></div>",
  ()=>{$("setLang").value=settings.lang;$("setSave").onclick=()=>{settings.coords=$("setCoords").checked;settings.sound=$("setSound").checked;settings.confirm=$("setConfirm").checked;settings.lang=$("setLang").value;applySettings();toast("Einstellungen gespeichert ✓");};});
 }
}
const origRenderTop=renderTop;
renderTop=function(){
 origRenderTop();
 const tp=$("topProfile");
 if(token){tp.innerHTML="<span class='online-dot on' style='width:12px;height:12px;border-width:2px'></span> <b>"+esc(profile.name)+"</b> ▾";}
};
/* Dropdowns schließen bei Klick und Scroll (Hover öffnet erst nach Verlassen wieder) */
function closeDropdowns(){
 document.querySelectorAll(".nav-item,.profile-wrap").forEach(el=>el.classList.add("dropdown-closed"));
 if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();
}
document.querySelectorAll(".nav-item,.profile-wrap").forEach(el=>{
 el.addEventListener("mouseleave",()=>el.classList.remove("dropdown-closed"));
 el.querySelectorAll("button").forEach(b=>b.addEventListener("click",closeDropdowns));
});
document.addEventListener("click",e=>{if(!e.target.closest(".nav-item,.profile-wrap"))closeDropdowns();});
window.addEventListener("scroll",closeDropdowns,{passive:true});
document.querySelectorAll("[data-page]").forEach(b=>b.addEventListener("click",()=>PAGES[b.dataset.page]&&PAGES[b.dataset.page]()));
document.querySelectorAll("[data-set]").forEach(b=>b.addEventListener("click",()=>{
 const k=b.dataset.set;
 if(k==="logout"){token=null;store.set("token",null);sessionStorage.removeItem("vc_token");
  renderTop();switchView("play");toast("Abgemeldet. Du spielst als Gast weiter.");}
 else if(k==="profile"||k==="stats")switchView("profile");else settingsPage(k);
}));
/* Statistiken wie Vorlage */
function fmtDuration(sec){sec=Math.floor(sec||0);const d=Math.floor(sec/86400),h=Math.floor(sec%86400/3600),m=Math.floor(sec%3600/60);
 return (d?d+" Tag"+(d>1?"e":"")+", ":"")+h+" Stunden"+(d?"":" , "+m+" Minuten");}
function ratingText(c){return c.elo+(c.games<10?"<span class='prov'>?</span>":"");}
function deltaHtml(c,hist){if(!hist||hist.length<2)return "";const d=c.elo-hist[Math.max(0,hist.length-2)];
 return d>0?" <span class='delta up'>↗ "+d+"</span>":d<0?" <span class='delta down'>↘ "+Math.abs(d)+"</span>":"";}
let activeCat="blitz",profileTab="verlauf";
function multiChart(){
 const series=CATS.filter(c=>(profile.catHistory[c.id]||[]).length>1);
 if(!series.length)return "<p class='sub'>Spiele Partien, dann siehst du hier deine Wertungskurven in verschiedenen Farben.</p>";
 const w=640,h=220,pad=34;let vals=[];series.forEach(c=>vals.push(...profile.catHistory[c.id]));
 const min=Math.min(...vals)-30,max=Math.max(...vals)+30;
 const lines=series.map(c=>{const hist=profile.catHistory[c.id];
  const pts=hist.map((v,i)=>(pad+i/Math.max(1,hist.length-1)*(w-2*pad)).toFixed(1)+","+(h-pad-(v-min)/(max-min)*(h-2*pad)).toFixed(1)).join(" ");
  return "<polyline points='"+pts+"' fill='none' stroke='"+c.color+"' stroke-width='3'/>"+
   hist.map((v,i)=>"<circle cx='"+(pad+i/Math.max(1,hist.length-1)*(w-2*pad))+"' cy='"+(h-pad-(v-min)/(max-min)*(h-2*pad))+"' r='3' fill='"+c.color+"'><title>"+c.name+" "+v+"</title></circle>").join("");}).join("");
 return "<div class='chart-legend'>"+series.map(c=>"<span><i style='background:"+c.color+"'></i>"+c.name+"</span>").join("")+"</div>"+
  "<svg viewBox='0 0 "+w+" "+h+"' style='width:100%'><text x='"+pad+"' y='16' fill='#888' font-size='12'>"+max+"</text><text x='"+pad+"' y='"+(h-8)+"' fill='#888' font-size='12'>"+min+"</text>"+lines+"</svg>";
}
renderProfile=function(){
 migrate();
 const p=profile,totalGames=p.games;
 const catRows=CATS.map(c=>{const v=p.byCat[c.id];
  return "<button class='cat-row"+(c.id===activeCat?" active":"")+"' data-cat='"+c.id+"'><span class='cat-icon'>"+c.icon+"</span>"+
  "<span><span class='cat-name'>"+c.name+"</span><br><span class='cat-rating'>"+ratingText(v)+deltaHtml(v,p.catHistory[c.id])+
  "<span class='cat-games'>"+v.games+" Partien</span></span></span><span>›</span></button>";}).join("");
 const created=new Date(p.created).toLocaleDateString("de-DE");
 const last=p.lastActive?new Date(p.lastActive).toLocaleDateString("de-DE"):"heute";
 const gamesHtml=(p.recentGames||[]).length?p.recentGames.slice().reverse().map(g=>
  "<div class='activity-item'><b>"+new Date(g.at).toLocaleDateString("de-DE")+"</b> · "+esc(g.cat)+" vs "+esc(g.opp)+" ("+g.oppElo+")<br>"+
  "<span class='"+(g.score===1?"win":g.score===0?"loss":"draw")+"'>"+(g.score===1?"Sieg":g.score===0?"Niederlage":"Remis")+"</span> · "+esc(g.result)+" · Wertung "+(g.delta>=0?"+":"")+g.delta+"</div>").join("")
  :"<p class='sub'>Noch keine Partien. Spiele deine erste Partie!</p>";
 $("profileBox").innerHTML="<div class='arena-profile'><aside class='cat-list'>"+catRows+"</aside><div class='profile-main'>"+
  "<div class='profile-head'><span class='online-dot "+(token?"on":"")+"'></span><span class='profile-username'>"+esc(p.name)+"</span></div>"+
  "<p><b>"+(p.tournamentPoints||0)+"</b><br><span class='sub'>Turnierpunkte</span></p>"+
  "<div class='profile-actions'><button id='pfWatch'>📺 Zuschauen</button><button id='pfChallenge'>⚔ Zu einer Partie herausfordern</button>"+
  "<button id='pfOpenings'>📖 Eröffnungsdatenbank</button><button id='pfMore'>Mehr ▾</button></div>"+
  "<div class='profile-info'><div class='profile-meta'>Mitglied seit "+created+"<br>Zuletzt aktiv "+last+"<br>Gesamte Spielzeit: "+fmtDuration(p.playSeconds)+
  "<br>Puzzle-Wertung "+p.puzzleElo+" · Storm-Rekord "+(p.stormBest||0)+" · Streak-Rekord "+p.streakBest+"</div>"+
  "<div class='profile-chart'>"+multiChart()+"</div></div>"+
  "<div class='profile-tabs'><button data-ptab='verlauf' class='"+(profileTab==="verlauf"?"active":"")+"'>Verlauf</button>"+
  "<button data-ptab='partien' class='"+(profileTab==="partien"?"active":"")+"'>"+totalGames+" Partien</button></div>"+
  "<div class='activity'>"+(profileTab==="verlauf"?"<div class='activity-day'>Aktivität</div>"+gamesHtml:gamesHtml)+"</div>"+
  "</div></div>";
 document.querySelectorAll("[data-cat]").forEach(b=>b.onclick=()=>{activeCat=b.dataset.cat;renderProfile();});
 document.querySelectorAll("[data-ptab]").forEach(b=>b.onclick=()=>{profileTab=b.dataset.ptab;renderProfile();});
 $("pfWatch").onclick=()=>PAGES.zuschauen();
 $("pfChallenge").onclick=()=>{switchView("play");$("friendBtn").click();};
 $("pfOpenings").onclick=()=>PAGES.eroeffnungen();
 $("pfMore").onclick=()=>settingsPage("settings");
 $("authInfo").textContent=token?"Angemeldet als "+p.name+" – Statistiken werden auf dem Server gespeichert.":
  "Mit Konto werden Wertungen und Statistiken auf dem Server gespeichert. Ohne Konto geht alles auch als Gast.";
 $("logoutBtn").classList.toggle("hidden",!token);
 loadRank();
};
/* Spielende: Kategorie-Verlauf, letzte Partien, Spielzeit */
const origEndGame=endGame;
endGame=function(result,reason){
 const wasOver=game&&game.over,started=game&&game.startedAt,cat=game&&game.tc?game.tc.cat:null;
 const oppName=game?(game.mode==="bot"?game.bot.name:(game.oppName||"Gegner")):"";
 const oppElo=game?(game.mode==="bot"?game.bot.rating:(game.oppElo||800)):800;
 const before=profile.elo;
 origEndGame(result,reason);
 if(!wasOver&&game&&game.over){
  migrate();
  const score=result==="½-½"?0.5:(result==="1-0")===(game.myColor==="w")?1:0;
  if(cat&&profile.byCat[cat]){profile.catHistory[cat].push(profile.byCat[cat].elo);
   if(profile.catHistory[cat].length>60)profile.catHistory[cat].shift();}
  profile.recentGames.push({at:Date.now(),cat:cat||"blitz",opp:oppName,oppElo,score,result,delta:profile.elo-before});
  profile.recentGames=profile.recentGames.slice(-30);
  if(started)profile.playSeconds+=(Date.now()-started)/1000;
  profile.lastActive=Date.now(); saveProfile();
 }
};
applySettings(); renderTop();

/* Registrieren / Anmelden wie Vorlage */
function authPage(register){
 page(register?"Registrieren":"Anmelden",
  "<div class='auth-wrap'><div id='authMsg'></div>"+
  "<label>Benutzername</label><input type='text' id='auName' autocomplete='username' maxlength='24' placeholder='Benutzername'>"+
  (register?"<label>E-Mail</label><input type='email' id='auEmail' autocomplete='email' placeholder='E-Mail-Adresse'>":"")+
  "<label>Passwort</label><input type='password' id='auPass' autocomplete='"+(register?"new-password":"current-password")+"' placeholder='Passwort'>"+
  (register?"<label class='auth-check'><input type='checkbox' id='auRules'><span>Ich akzeptiere die Regeln: fair spielen, freundlich bleiben, keine Beleidigungen.</span></label>"
   :"<label class='auth-check'><input type='checkbox' id='auRemember' checked><span>Angemeldet bleiben</span></label>")+
  "<button class='auth-blue' id='auSubmit'>"+(register?"Registrieren":"Anmelden")+"</button>"+
  "<div class='auth-links'>"+(register?"Schon ein Konto? <a href='#' id='auSwitch'>Anmelden</a>"
   :"Noch kein Konto? <a href='#' id='auSwitch'>Registrieren</a><br><a href='#' id='auForgot'>Passwort vergessen?</a>")+"</div></div>",
 ()=>{
  const msg=(t,ok)=>{$("authMsg").innerHTML="<div class='"+(ok?"auth-ok":"auth-error")+"'>"+esc(t)+"</div>";};
  $("auSwitch").onclick=e=>{e.preventDefault();authPage(!register);};
  const forgot=$("auForgot"); if(forgot)forgot.onclick=e=>{e.preventDefault();forgotPage();};
  $("auSubmit").onclick=async()=>{
   const name=$("auName").value.trim(),password=$("auPass").value;
   if(!name)return msg("Bitte Benutzername eingeben.");
   if(password.length<4)return msg("Passwort braucht mindestens 4 Zeichen.");
   let body={name,password};
   if(register){const email=$("auEmail").value.trim();
    if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))return msg("Bitte eine gültige E-Mail-Adresse eingeben.");
    if(!$("auRules").checked)return msg("Bitte die Regeln akzeptieren.");
    body.email=email;}
   try{const r=await fetch(register?"/api/register":"/api/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
    const d=await r.json(); if(!r.ok)return msg(d.error||"Fehler – bitte nochmal versuchen.");
    token=d.token;
    if(register||$("auRemember").checked){store.set("token",token);sessionStorage.removeItem("vc_token");}
    else{store.set("token",null);sessionStorage.setItem("vc_token",token);}
    profile=Object.assign(profile,d.profile);migrate();saveProfile(false);renderBots();renderTop();
    toast("Willkommen, "+profile.name+"! ♟️");switchView("profile");
   }catch(e){msg("Server nicht erreichbar. Bitte später nochmal versuchen.");}
  };
  $("auName").focus();
 });
}
function forgotPage(){
 page("Passwort vergessen","<div class='auth-wrap'><div id='authMsg'></div>"+
  "<label>Benutzername oder E-Mail</label><input type='text' id='fgName' placeholder='Benutzername oder E-Mail'>"+
  "<button class='auth-blue' id='fgSend'>Code anfordern</button>"+
  "<label>Code</label><input type='text' id='fgCode' placeholder='6-stelliger Code'>"+
  "<label>Neues Passwort</label><input type='password' id='fgPass' placeholder='Neues Passwort'>"+
  "<button class='auth-blue' id='fgReset'>Passwort ändern</button>"+
  "<div class='auth-links'><a href='#' id='fgBack'>Zurück zur Anmeldung</a></div></div>",
 ()=>{
  const msg=(t,ok)=>{$("authMsg").innerHTML="<div class='"+(ok?"auth-ok":"auth-error")+"'>"+esc(t)+"</div>";};
  $("fgBack").onclick=e=>{e.preventDefault();authPage(false);};
  $("fgSend").onclick=async()=>{try{const r=await fetch("/api/forgot",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:$("fgName").value.trim()})});
   const d=await r.json();msg(r.ok?d.message:(d.error||"Fehler"),r.ok);}catch(e){msg("Server nicht erreichbar.");}};
  $("fgReset").onclick=async()=>{try{const r=await fetch("/api/reset",{method:"POST",headers:{"Content-Type":"application/json"},
   body:JSON.stringify({name:$("fgName").value.trim(),code:$("fgCode").value.trim(),password:$("fgPass").value})});
   const d=await r.json();if(r.ok){msg(d.message,true);setTimeout(()=>authPage(false),1200);}else msg(d.error||"Fehler");}catch(e){msg("Server nicht erreichbar.");}};
 });
}
if(!token){const st=sessionStorage.getItem("vc_token");if(st){token=st;renderTop();}}
$("topLoginBtn").onclick=()=>authPage(false);
$("topRegisterBtn").onclick=()=>authPage(true);

/* ===== Arena-Erweiterung: Turniere, Zuschauen, Studien, Lobby ===== */
async function apiJson(url,opts){const r=await fetch(url,opts);const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||"Fehler");return d;}
PAGES.turniere=async()=>{
 page("Turniere","<p class='sub'>Arena-Turniere: Spiele Partien, sammle Punkte (Sieg 2, Remis 1, Serie gibt Bonus). Wer am Ende oben steht, gewinnt!</p>"+
 "<div class='card'><h3>Turnier erstellen</h3><div class='row'><input id='tnName' placeholder='Turniername' value='Blitz-Arena'>"+
 "<select id='tnTc'><option>3+2</option><option>5+3</option><option>1+0</option><option>10+5</option></select>"+
 "<select id='tnMin'><option value='30'>30 Minuten</option><option value='60'>1 Stunde</option><option value='120'>2 Stunden</option></select>"+
 "<button class='btn' id='tnCreate'>Erstellen & beitreten</button></div></div><div id='tnList'>Lädt …</div>");
 const load=async()=>{try{const d=await apiJson("/api/tournaments");
   $("tnList").innerHTML=(d.tournaments||[]).length?d.tournaments.map(t=>
    "<div class='card tournament-card'><div class='grow'><h3>🏆 "+esc(t.name)+"</h3><p class='sub'>"+esc(t.tc)+" · "+t.minutes+" Min. · "+
    (t.status==="running"?"läuft, endet "+new Date(t.endsAt).toLocaleTimeString("de-DE",{hour:"2-digit",minute:"2-digit"}):t.status==="finished"?"beendet":"startet bald")+
    " · "+t.players.length+" Spieler</p>"+
    (t.players.length?"<table class='stats'><tr><th>#</th><th>Spieler</th><th>Punkte</th><th>Partien</th></tr>"+
     t.players.map((pl,i)=>"<tr><td>"+(i+1)+"</td><td>"+esc(pl.name)+"</td><td><b>"+pl.points+"</b></td><td>"+pl.games+"</td></tr>").join("")+"</table>":"")+
    "</div><div class='row'><button class='btn' data-tn-join='"+t.id+"'>Beitreten</button>"+
    "<button class='btn' data-tn-play='"+t.id+"'>Partie spielen</button></div></div>").join("")
    :"<p class='sub'>Noch keine Turniere. Erstelle das erste!</p>";
   document.querySelectorAll("[data-tn-join]").forEach(b=>b.onclick=async()=>{
     try{await apiJson("/api/tournaments/join",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:b.dataset.tnJoin,name:profile.name,elo:profile.elo})});
     toast("Du bist im Turnier! 🏆");load();}catch(e){toast(e.message);}});
   document.querySelectorAll("[data-tn-play]").forEach(b=>b.onclick=async()=>{
     const t=(d.tournaments||[]).find(x=>x.id===b.dataset.tnPlay);
     try{await apiJson("/api/tournaments/join",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:t.id,name:profile.name,elo:profile.elo})});}catch(e){}
     profile.activeTournament=t.id;saveProfile(false);
     const bot=BOTS.reduce((a,x)=>Math.abs(x.rating-profile.elo)<Math.abs(a.rating-profile.elo)?x:a);
     newBotGame(bot,Math.random()<.5?"w":"b",parseTc(t.tc));toast("Turnierpartie! Sieg = 2 Punkte 🏆");});
  }catch(e){$("tnList").textContent="Turniere gerade nicht erreichbar.";}};
 $("tnCreate").onclick=async()=>{try{const d=await apiJson("/api/tournaments/create",{method:"POST",headers:{"Content-Type":"application/json"},
   body:JSON.stringify({name:$("tnName").value.trim()||"Arena",tc:$("tnTc").value,minutes:+$("tnMin").value,host:profile.name,elo:profile.elo})});
   toast("Turnier erstellt! 🏆");load();}catch(e){toast(e.message);}};
 load();
};
/* Turnierpunkte nach Partie melden */
const _endGameTournament=endGame;
endGame=function(result,reason){
 const wasOver=game&&game.over,myColor=game&&game.myColor,tid=profile.activeTournament;
 _endGameTournament(result,reason);
 if(!wasOver&&game&&game.over&&tid){
  const score=result==="½-½"?1:((result==="1-0")===(myColor==="w")?2:0);
  fetch("/api/tournaments/score",{method:"POST",headers:{"Content-Type":"application/json"},
   body:JSON.stringify({id:tid,name:profile.name,points:score})}).catch(()=>{});
  profile.tournamentPoints=(profile.tournamentPoints||0)+score;saveProfile();
  toast("🏆 Turnier: +"+score+" Punkte");
 }
};
PAGES.zuschauen=async()=>{
 page("Zuschauen","<p class='sub'>Laufende Partien live ansehen und im Chat mitreden.</p><div id='liveList'>Lädt …</div>"+
 "<div class='card'><h3>Lobby</h3><p class='sub'>Offene Herausforderungen findest du auf der Startseite im Tab Lobby.</p>"+
 "<button class='btn' id='watchLobby'>Zur Lobby</button></div>");
 $("watchLobby").onclick=()=>{switchView("play");switchTab("lobby");};
 try{const d=await apiJson("/api/live");
  $("liveList").innerHTML=(d.games||[]).length?d.games.map(g=>
   "<div class='lobby-row'><div class='grow'><b>"+esc(g.players.w?g.players.w.name:"?")+" ("+(g.players.w?g.players.w.elo:"")+")</b> gegen <b>"+
   esc(g.players.b?g.players.b.name:"?")+" ("+(g.players.b?g.players.b.elo:"")+")</b><p>"+esc(g.tc)+" · "+g.moves+" Züge · "+g.spectators+" Zuschauer</p></div>"+
   "<button class='btn' data-watch='"+g.code+"'>👀 Zuschauen</button></div>").join("")
   :"<p class='sub'>Gerade läuft keine Partie. Erstelle eine Herausforderung in der Lobby!</p>";
  document.querySelectorAll("[data-watch]").forEach(b=>b.onclick=async()=>{
   try{const d2=await apiJson("/api/room/spectate",{method:"POST",headers:{"Content-Type":"application/json"},
     body:JSON.stringify({code:b.dataset.watch,name:profile.name})});
    enterRoom({room:d2.room,token:d2.token,color:"w"},parseTc(d2.room.tc));
    game.spectator=true;game.myColor="w";syncRoom(d2.room);
    setStatus("👀 Du schaust zu – Chat links, keine Züge möglich.");
   }catch(e){toast(e.message);}});
 }catch(e){$("liveList").textContent="Gerade nicht erreichbar.";}
};
const STUDIES=[
 {title:"Die wichtigsten Eröffnungen",desc:"Italienisch, Spanisch, London, Sizilianisch",chapters:[
  {title:"Italienische Partie",moves:"e4 e5 Sf3 Sc6 Lc4 Lc5 c3 Sf6 d3",comment:"Ruhiger Aufbau, Zentrum mit c3 und d4 vorbereiten."},
  {title:"Spanische Partie",moves:"e4 e5 Sf3 Sc6 Lb5 a6 La4 Sf6",comment:"Druck auf den Springer c6 und das Zentrum."},
  {title:"Londoner System",moves:"d4 d5 Lf4 Sf6 e3 e6 Sf3 c5",comment:"Läufer früh raus, solide Pyramide bauen."},
  {title:"Sizilianische Verteidigung",moves:"e4 c5 Sf3 d6 d4 cxd4 Sxd4",comment:"Schwarz kämpft sofort ums Zentrum."}]},
 {title:"Schachfallen",desc:"Fallen, die du kennen musst",chapters:[
  {title:"Schäfermatt",moves:"e4 e5 Lc4 Sc6 Dh5 Sf6 Dxf7",comment:"Matt auf f7 – verteidige mit De7 oder g6!"},
  {title:"Legal-Falle",moves:"e4 e5 Sf3 d6 Lc4 Lg4 Sc3 h6 Sxe5 Lxd1 Lxf7 Ke7 Sd5",comment:"Damenopfer und Matt mit Springer und Läufer."},
  {title:"Stafford-Falle",moves:"e4 e5 Sf3 Sf6 Sxe5 Sc6 Sxc6 dxc6 d3 Lc5",comment:"Vorsicht: Schwarz bekommt starken Angriff."}]},
 {title:"Mattmuster",desc:"Matts, die immer wieder kommen",chapters:[
  {title:"Grundreihenmatt",moves:"",fen:"6k1/5ppp/8/8/8/8/8/3R2K1 w - - 0 1",comment:"Turm auf die Grundreihe: Td8 ist Matt."},
  {title:"Ersticktes Matt",moves:"",fen:"6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1",comment:"Springer erstickt den König: Sf7 ist Matt."}]},
 {title:"Endspiele",desc:"Technik für den Schluss",chapters:[
  {title:"Turm gegen König",moves:"",fen:"7k/8/6K1/8/8/8/8/R7 w - - 0 1",comment:"König deckt, Turm gibt Matt auf der Grundreihe."},
  {title:"Bauer wird Dame",moves:"",fen:"8/5P2/8/8/8/8/k6K/8 w - - 0 1",comment:"Umwandeln und dann mit Dame mattsetzen."}]},
];
function openStudy(study,chapterIdx){
 const ch=study.chapters[chapterIdx||0];let s=ch.fen?parseFEN(ch.fen):startState();let ply=0;
 const toks=(ch.moves||"").split(/\s+/).filter(Boolean);
 page(study.title,"<div class='row'>"+study.chapters.map((c,i)=>"<button class='btn' data-ch='"+i+"'>"+esc(c.title)+"</button>").join("")+"</div>"+
 "<h2>"+esc(ch.title)+"</h2><div id='studyBoard' class='board'></div><p class='card'>"+esc(ch.comment)+"</p>"+
 "<div class='row'><button class='btn' id='stPrev'>◀ Zurück</button><button class='btn' id='stNext'>Weiter ▶</button>"+
 "<button class='btn' id='stPlay'>Gegen Bot üben</button></div><p class='sub' id='stMoves'>"+esc(ch.moves||"")+"</p>");
 const states=[s];let cur=s;
 for(const tok of toks){const m=legalMoves(cur).find(m=>moveSAN(cur,m).replace(/[+#]/g,"")===tok.replace(/[+#]/g,""));if(!m)break;cur=applyMove(cur,m);states.push(cur);}
 const draw=()=>renderBoard($("studyBoard"),states[ply],{});
 draw();
 document.querySelectorAll("[data-ch]").forEach(b=>b.onclick=()=>openStudy(study,+b.dataset.ch));
 $("stNext").onclick=()=>{ply=Math.min(states.length-1,ply+1);draw();};
 $("stPrev").onclick=()=>{ply=Math.max(0,ply-1);draw();};
 $("stPlay").onclick=()=>{newBotGame(BOTS[3],"w",selectedTc);game.s=states[ply];drawGame();};
}
PAGES.studien=async()=>{
 let mine=store.get("myStudies",[]);
 page("Studien",cards(STUDIES.map(s=>[s.title,s.desc+" · "+s.chapters.length+" Kapitel"])).concat(
  mine.length?"<h2>Meine Studien</h2>"+cards(mine.map(s=>[s.title,s.chapters.length+" Kapitel"])):"")+
  "<div class='card'><h3>Eigene Studie erstellen</h3><div class='row'><input id='studyTitle' placeholder='Titel'>"+
  "<input id='studyMoves' placeholder='Züge, z. B. e4 e5 Sf3 Sc6'><button class='btn' id='studyCreate'>Erstellen</button></div></div>");
 const all=STUDIES.concat(mine);
 bindCards(all.map(s=>()=>openStudy(s,0)));
 $("studyCreate").onclick=()=>{const t=$("studyTitle").value.trim();if(!t)return toast("Titel eingeben.");
  mine.push({title:t,desc:"Eigene Studie",chapters:[{title:"Kapitel 1",moves:$("studyMoves").value.trim(),comment:"Eigene Studie von "+profile.name}]});
  store.set("myStudies",mine);PAGES.studien();};
};
/* Startseite: Turniere, Tagesaufgabe, Beste Spieler */
async function loadHomeExtra(){
 try{const d=await apiJson("/api/tournaments");
  $("homeTournaments").innerHTML=(d.tournaments||[]).slice(0,3).map(t=>"<div class='lobby-row'><div class='grow'><b>🏆 "+esc(t.name)+"</b><p>"+esc(t.tc)+" · "+t.players.length+" Spieler · "+t.status+"</p></div></div>").join("")||"<p class='sub'>Noch kein Turnier – erstelle eins!</p>";
 }catch(e){$("homeTournaments").textContent="Gerade nicht erreichbar.";}
 try{const d=await apiJson("/api/rank");
  $("homeLeaders").innerHTML=(d.rank||[]).slice(0,5).map((u,i)=>"<div class='rank-row'><div class='pos'>"+(i+1)+".</div><div class='grow'><b>"+esc(u.name)+"</b></div><b>"+u.elo+"</b></div>").join("")||"<p class='sub'>Noch keine Spieler mit Konto.</p>";
 }catch(e){}
 const day=Math.floor(Date.now()/86400000),p=PUZZLES[day%PUZZLES.length];
 $("homeDaily").innerHTML="<p><b>"+esc(p.title)+"</b> · Rating "+p.rating+"</p>";
 $("homeDailyBtn").onclick=()=>{switchView("puzzles");startPuzzle(p);};
}
loadHomeExtra();
