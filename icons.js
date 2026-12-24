"use strict";
/* SchachArena eigene Icons (selbst gezeichnete SVG-Pfade, keine fremden Dateien) */
const SA_PATHS={
 ultrabullet:'<path d="M3 12c5-1 9-5 12-10-1 6-3 10-7 13l3 1-4 5 1-6-5-3z"/><path d="M3 17l4 4M6 21l3-3" stroke-width="2" fill="none" stroke="currentColor"/>',
 bullet:'<path d="M2 12h11l7-5c1 3 1 7 0 10l-7-5H2z"/><path d="M5 9v6M8 9v6" stroke="#fff" stroke-width="1.6"/>',
 blitz:'<path d="M12 2c1 5-5 7-5 12a5 5 0 0 0 10 0c0-3-2-4-3-7-1 2-2 2-3 1 1-2 1-4 1-6z"/>',
 rapid:'<ellipse cx="10" cy="15" rx="7" ry="5"/><circle cx="17" cy="10" r="4"/><path d="M15 7C14 3 16 1 18 2c2 1 1 5-1 7M19 7c1-4 4-5 5-3 1 2-2 5-4 6"/><circle cx="18" cy="10" r="1" fill="#fff"/>',
 classical:'<ellipse cx="11" cy="14" rx="8" ry="6"/><circle cx="20" cy="12" r="3"/><path d="M6 11l5 3 5-3-2 6H8z" fill="#fff" opacity=".55"/><path d="M5 19l-2 3M16 19l2 3"/>',
 correspondence:'<path d="M2 12L22 3l-6 18-4-7-7 3 3-6z"/><path d="M12 14l10-11" stroke="#fff" stroke-width="1.5"/>',
 puzzle:'<path d="M9 3a3 3 0 1 1 6 0h4v6a3 3 0 1 0 0 6v6H9a3 3 0 1 0-6 0H3V9h3a3 3 0 1 0 3-6z"/>',
 storm:'<path d="M6 16a5 5 0 1 1 2-9 7 7 0 0 1 13 3 4 4 0 0 1-1 8H8z" transform="translate(-2 -2)"/><path d="M11 15l-3 6h4l-2 4 6-7h-4l2-3z" fill="#f39c12"/>',
 racer:'<path d="M5 21V4h11l-3 4 3 4H7v9z"/><path d="M7 6h3v3H7zM13 6h3v3h-3zM10 9h3v3h-3z" fill="#fff"/>',
 streak:'<path d="M5 21V4h11l-3 4 3 4H7v9z"/>',
 play:'<path d="M7 3h10v3H7zM6 6h12l-2 5h3v3H5v-3h3zM9 14h6v3H9zM6 19h12v2H6z"/>',
 users:'<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6z"/><circle cx="17" cy="9" r="3"/><path d="M17 15c3 0 5 2 5 6h-4"/>',
 user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-5 4-7 8-7s8 2 8 7z"/>',
 cpu:'<rect x="6" y="6" width="12" height="12" rx="2"/><rect x="10" y="10" width="4" height="4" fill="#fff"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4" stroke="currentColor" stroke-width="2" fill="none"/>',
 bot:'<rect x="4" y="8" width="16" height="11" rx="3"/><path d="M12 8V4M8 4h8" stroke="currentColor" stroke-width="2" fill="none"/><circle cx="9" cy="13" r="1.6" fill="#fff"/><circle cx="15" cy="13" r="1.6" fill="#fff"/><path d="M9 17h6" stroke="#fff" stroke-width="1.6"/>',
 trophy:'<path d="M6 3h12v6a6 6 0 0 1-12 0z"/><path d="M6 5H3a3 3 0 0 0 4 3M18 5h3a3 3 0 0 1-4 3M11 15h2v4h4v2H7v-2h4z"/>',
 crown:'<path d="M3 18l-1-10 6 5 4-8 4 8 6-5-1 10z"/><rect x="3" y="19" width="18" height="2"/>',
 flag:'<path d="M5 21V4h11l-3 4 3 4H7v9z"/>',
 draw:'<text x="12" y="17" text-anchor="middle" font-size="15" font-weight="700" fill="currentColor">½</text>',
 flip:'<path d="M7 4a8 8 0 0 1 13 5l-3-1 1 5-6-3 3-1A6 6 0 0 0 7 7zM17 20a8 8 0 0 1-13-5l3 1-1-5 6 3-3 1a6 6 0 0 0 8-2z"/>',
 search:'<circle cx="10" cy="10" r="6" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M15 15l6 6" stroke="currentColor" stroke-width="2.4"/>',
 clock:'<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 7v5l4 2" fill="none" stroke="currentColor" stroke-width="2"/>',
 star:'<path d="M12 2l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z"/>',
 book:'<path d="M5 3h14v18H5z"/><path d="M8 3v18" stroke="#fff" stroke-width="2"/>',
 target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5" fill="#fff"/><circle cx="12" cy="12" r="2"/>',
 eye:'<path d="M2 12c3-5 7-7 10-7s7 2 10 7c-3 5-7 7-10 7s-7-2-10-7z"/><circle cx="12" cy="12" r="3" fill="#fff"/>',
 tools:'<path d="M14 3a5 5 0 0 0-5 7L3 16v5h5l6-6a5 5 0 0 0 7-5l-4 4-3-1-1-3z"/>',
 learn:'<path d="M3 8l9-5 9 5-9 5z"/><path d="M7 11v6c0 2 10 2 10 0v-6l-5 3z"/>',
 piece:'<path d="M7 21v-3l2-2-1-4c3 0 5-3 6-7l3 2-2 3c2 1 3 3 3 6l2 2v3z"/>',
 board:'<rect x="3" y="3" width="18" height="18"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18" stroke="#fff" stroke-width="2"/>',
 globe:'<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 12h18M12 3c4 5 4 13 0 18M12 3c-4 5-4 13 0 18" fill="none" stroke="currentColor" stroke-width="1.6"/>',
 gear:'<circle cx="12" cy="12" r="3" fill="#fff"/><path d="M11 2h2v4h-2zM11 18h2v4h-2zM2 11h4v2H2zM18 11h4v2h-4zM5 5l3 3-1 1-3-3zM16 16l3 3-1 1-3-3zM19 5l-3 3-1-1 3-3zM8 16l-3 3-1-1 3-3z"/>',
 chart:'<path d="M4 20V10h4v10zM10 20V4h4v16zM16 20v-8h4v8z"/>',
 logout:'<path d="M10 4H5v16h5v-3H8V7h2z"/><path d="M13 8l5 4-5 4v-3H9v-2h4z"/>',
 chat:'<path d="M4 4h16v11H9l-5 5z"/>',
 calendar:'<rect x="3" y="5" width="18" height="16"/><path d="M3 10h18M8 3v4M16 3v4" stroke="#fff" stroke-width="2"/>',
 dice:'<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1.6" fill="#fff"/><circle cx="15" cy="15" r="1.6" fill="#fff"/><circle cx="15" cy="9" r="1.6" fill="#fff"/><circle cx="9" cy="15" r="1.6" fill="#fff"/>',
 bulb:'<path d="M12 2a7 7 0 0 1 4 12c-1 1-1 2-1 3H9c0-1 0-2-1-3A7 7 0 0 1 12 2zM9 19h6v2H9z"/>',
 lock:'<rect x="5" y="10" width="14" height="11"/><path d="M8 10V7a4 4 0 0 1 8 0v3h-3V7a1 1 0 0 0-2 0v3z"/><circle cx="12" cy="15" r="2" fill="#fff"/>'
};
function saIcon(name,cls){return '<svg class="sa-icon '+(cls||'')+'" viewBox="0 0 24 24" aria-hidden="true" focusable="false">'+(SA_PATHS[name]||SA_PATHS.play)+'</svg>';}
window.saIcon=saIcon;
const SA_MENU_ICONS={SPIELEN:'play',AUFGABEN:'puzzle',LERNEN:'learn',ZUSCHAUEN:'eye',GEMEINSCHAFT:'users',WERKZEUGE:'tools',
 'Neue Partie erstellen':'users','Turniere':'trophy','Lobby / Zuschauen':'eye','Gegen den Computer':'cpu','Aufgaben':'puzzle','Aufgabenthemen':'target','Aufgabenübersicht':'chart','Puzzle Streak':'streak','Puzzle Storm':'storm','Puzzle Racer':'racer',
 Grundlagen:'book',Trainieren:'target',Koordinaten:'board',Studien:'book',Trainer:'bulb','Laufende Partien':'eye',Spieler:'users',Teams:'users',Forum:'chat',Blog:'book',
 Analysebrett:'search',Eröffnungen:'book','Stellung aufbauen':'board','Partie importieren':'play','Erweiterte Suche':'search',
 Figurenstil:'piece',Brett:'board',Profil:'user',Sprache:'globe',Einstellungen:'gear',Statistiken:'chart',Abmelden:'logout'};
function saApplyIcons(root){
 (root||document).querySelectorAll('.dropdown button,.nav-item>button').forEach(b=>{
  if(b.querySelector('.sa-icon'))return; const t=(b.dataset.de||b.textContent).trim(); const n=SA_MENU_ICONS[t];
  if(n)b.insertAdjacentHTML('afterbegin',saIcon(n,'sa-menu-icon'));
 });
 const map={newGameBtn:'users',friendBtn:'user',computerBtn:'cpu',searchBtn:'search'};
 Object.entries(map).forEach(([id,n])=>{const e=document.getElementById(id); if(!e)return;
  const s=e.querySelector('.ha-icon'); if(s)s.innerHTML=saIcon(n); else if(id==='searchBtn')e.innerHTML=saIcon(n);});
 document.querySelectorAll('.mode-card').forEach(c=>{const g=c.dataset.go; const n={puzzles:'puzzle',storm:'storm',racer:'racer',bots:'bot'}[g];
  if(n&&!c.querySelector('.sa-icon'))c.insertAdjacentHTML('afterbegin',saIcon(n,'sa-mode-icon'));});
 document.querySelectorAll('#bottomNav button').forEach(b=>{const n={play:'play',bots:'bot',puzzles:'puzzle',storm:'storm',racer:'racer',profile:'user'}[b.dataset.view];
  if(n&&!b.querySelector('.sa-icon'))b.insertAdjacentHTML('afterbegin',saIcon(n,'sa-nav-icon'));});
 const btn={resignBtn:'flag',drawBtn:'draw',flipBtn:'flip',analyzeBtn:'search',stormStartBtn:'storm',racerStartBtn:'racer',dailyPuzzleBtn:'calendar',randomPuzzleBtn:'dice',puzzleHintBtn:'bulb'};
 Object.entries(btn).forEach(([id,n])=>{const e=document.getElementById(id); if(e&&!e.querySelector('.sa-icon')){
  e.innerHTML=e.innerHTML.replace(/^[^\p{L}\p{N}½]+/u,''); e.insertAdjacentHTML('afterbegin',saIcon(n,'sa-btn-icon'));}});
 document.querySelectorAll('h1,h2').forEach(h=>{if(h.querySelector('.sa-icon'))return; const t=h.textContent;
  const n=t.includes('Storm')?'storm':t.includes('Racer')?'racer':t.includes('Puzzle')?'puzzle':t.includes('Bot')?'bot':t.includes('Turnier')||t.includes('Rangliste')?'trophy':t.includes('Beste Spieler')?'crown':t.includes('Konto')?'lock':null;
  if(n){h.innerHTML=h.innerHTML.replace(/^[^\p{L}\p{N}]+/u,''); h.insertAdjacentHTML('afterbegin',saIcon(n,'sa-head-icon'));}});
 const av=document.getElementById('oppAvatar'); if(av&&!av.querySelector('.sa-icon'))av.innerHTML=saIcon('bot','sa-avatar-icon');
 const me=document.querySelector('.avatar.me'); if(me&&!me.querySelector('.sa-icon'))me.innerHTML=saIcon('user','sa-avatar-icon');
}
document.addEventListener('DOMContentLoaded',()=>saApplyIcons());
new MutationObserver(()=>saApplyIcons()).observe(document.documentElement,{childList:true,subtree:true});
/* Mobil-Menü wie Lichess: alle Bereiche + Profil */
function saBuildMobile(){
 const drawer=document.getElementById('mobileDrawer'),btn=document.getElementById('mobileMenuBtn'),ov=document.getElementById('mobileOverlay');
 if(!drawer||drawer.dataset.built)return; drawer.dataset.built='1';
 let html='<div class="mobile-head"><b>Schach<span>Arena</span></b><button id="mobileClose" aria-label="Menü schließen">✕</button></div>';
 document.querySelectorAll('#topNav .nav-item').forEach(item=>{
  const head=item.querySelector(':scope>button'); const title=(head.dataset.de||head.textContent).trim();
  html+='<div class="mobile-section"><button class="mobile-section-head">'+saIcon(SA_MENU_ICONS[title]||'play')+'<span>'+title+'</span><i>›</i></button><div class="mobile-sub hidden">';
  item.querySelectorAll('.dropdown button').forEach(b=>{html+='<button class="mobile-link" data-label="'+b.textContent.trim().replace(/"/g,'')+'">'+saIcon(SA_MENU_ICONS[b.textContent.trim()]||'play')+'<span>'+b.textContent.trim()+'</span></button>';});
  html+='</div></div>';
 });
 html+='<div class="mobile-section"><button class="mobile-section-head">'+saIcon('user')+'<span>PROFIL</span><i>›</i></button><div class="mobile-sub hidden">';
 document.querySelectorAll('.profile-wrap .dropdown button').forEach(b=>{html+='<button class="mobile-link" data-profile="'+b.dataset.set+'">'+saIcon(SA_MENU_ICONS[b.textContent.trim()]||'user')+'<span>'+b.textContent.trim()+'</span></button>';});
 html+='<button class="mobile-link" data-auth="login">'+saIcon('user')+'<span>Anmelden</span></button><button class="mobile-link" data-auth="register">'+saIcon('user')+'<span>Registrieren</span></button></div></div>';
 drawer.innerHTML=html;
 const close=()=>{drawer.classList.add('hidden');ov.classList.add('hidden');btn.setAttribute('aria-expanded','false');document.body.classList.remove('mobile-open');};
 const open=()=>{drawer.classList.remove('hidden');ov.classList.remove('hidden');btn.setAttribute('aria-expanded','true');document.body.classList.add('mobile-open');};
 btn.onclick=()=>drawer.classList.contains('hidden')?open():close();
 ov.onclick=close; drawer.querySelector('#mobileClose').onclick=close;
 drawer.querySelectorAll('.mobile-section-head').forEach(h=>h.onclick=()=>{const s=h.nextElementSibling;const was=s.classList.contains('hidden');
  drawer.querySelectorAll('.mobile-sub').forEach(x=>x.classList.add('hidden')); if(was)s.classList.remove('hidden');});
 drawer.querySelectorAll('.mobile-link').forEach(link=>link.onclick=()=>{
  close();
  if(link.dataset.profile){const orig=document.querySelector('.profile-wrap .dropdown button[data-set="'+link.dataset.profile+'"]'); if(orig)orig.click(); return;}
  if(link.dataset.auth){document.getElementById(link.dataset.auth==='login'?'topLoginBtn':'topRegisterBtn').click(); return;}
  const orig=[...document.querySelectorAll('#topNav .dropdown button')].find(b=>b.textContent.trim()===link.dataset.label);
  if(orig)orig.click();
 });
 document.addEventListener('keydown',e=>{if(e.key==='Escape')close();});
}
document.addEventListener('DOMContentLoaded',saBuildMobile);
