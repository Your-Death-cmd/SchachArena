# ♞ SchachArena

Schach-Webseite von **vincent.code** – wie Lichess, aber komplett eigenes Design und eigener Code.
Kostenlos, keine Werbung, kein Tracking, für jede Altersgruppe.

## Funktionen
- **Spielzeiten:** Bullet 1+0 / 2+1, Blitz 3+2 / 5+3, Rapid 10+5 / 15+10, Klassisch 30+0, ohne Uhr – mit Inkrement und Flaggen (Zeit abgelaufen = verloren)
- **12 Bots 400–2800 Elo** mit Trash-Talk: schwache Bots mit eigener Engine und menschlichen Fehlern, starke Bots (ab 1500) mit **Stockfish** (Open Source, GPL, als Web Worker über CDN, Fallback eigene Engine)
- **Multiplayer:** Raum erstellen, Link/Code an Freund schicken, beide spielen online. Der Server prüft jeden Zug mit der eigenen Engine, Uhren laufen serverseitig (Polling alle 1,2 s), Aufgeben + Remis-Angebot
- **Vollständiges Schach:** Rochade, En passant, Umwandlung mit Auswahl, Schach/Matt/Patt, 50-Züge-Regel, zu wenig Material, deutsche Notation, geschlagene Figuren, Zugliste
- **Statistiken wie Lichess:** Elo gesamt + Elo pro Spielzeit-Kategorie (Bullet/Blitz/Rapid/Klassisch), Siege/Remis/Niederlagen, Siegquote, Elo-Verlaufsgrafik, Rangliste, Webseiten-Zahlen
- **Puzzles:** 24 geprüfte Rätsel (20 echte Matts, Gabel/Spieß/Abzug), Tagesrätsel, Puzzle-Elo, Tipps
- **Puzzle Storm:** 3 Minuten, Punkte + Combo-Bonus, Fehler −10 Sekunden, Rekord
- **Puzzle Racer:** Rennen gegen 4 Bots, wer zuerst 10 Rätsel löst
- **Analyse:** Stockfish-Bewertung, bester Zug, Eval-Balken
- **Konto:** Registrieren/Anmelden, Passwort nur scrypt+Salt gehasht, Statistiken auf dem Server; Gastspielen geht auch
- **Datenschutzerklärung + Impressum** (Kontakt Vincent Weingärtner, tippquelle.company@gmail.com, keine Wohnadresse, keine Tracking-Cookies)
- **PWA:** als App installierbar, offline spielbar (außer Multiplayer/Konto)

## Technik
Node.js ohne Framework (`server.js`), eigene Schach-Engine (`engine.js`, läuft im Browser und auf dem Server), kein Build-Schritt.

## Lokal starten
```bash
npm start          # http://localhost:3000
```
Ohne Datenbank speichert der Server in `data.json` (wird nie ausgeliefert).

## Auf Render deployen (kostenlos)
1. Code in ein GitHub-Repo hochladen (z. B. `SchachArena`).
2. Render → New → Web Service → Repo verbinden.
3. Build Command: `npm install`, Start Command: `npm start`, Plan: **Free**.
4. Optional dauerhafte Datenbank: Neon-Projekt anlegen und `DATABASE_URL` in Render als Environment Variable setzen (Tabelle `schacharena_state` wird automatisch angelegt). Ohne Datenbank gehen Konten bei jedem Render-Neustart verloren, Multiplayer-Räume leben ohnehin nur im Speicher.

## Getestet
- `node --check` für alle JS-Dateien
- Perft(1/2/3) = 20 / 400 / 8902 (Engine korrekt)
- Alle 24 Rätsel: Lösungszüge legal, 20 enden mit echtem Matt
- Rochade, En passant, Umwandlung, alle 12 Bots ziehen legal
- Server-API lokal: Registrieren/Login (falsches Passwort abgelehnt, kein Klartext-Passwort in der Datei), Score, Rangliste, Statistiken
- Multiplayer lokal komplett: Raum erstellen/beitreten, Narrenmatt bis zum Matt gespielt, illegaler Zug und falscher Zug abgelehnt, Uhr + Inkrement korrekt, Remis-Angebot/Annahme, voller Raum abgelehnt
- Stockfish-CDN erreichbar (HTTP 200); Worker im echten Browser noch nicht live getestet
