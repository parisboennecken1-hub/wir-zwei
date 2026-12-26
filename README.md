# Wir Zwei

Private App für zwei: jeden Tag drei kleine Übungen, geschafft ist, was ihr **beide** geschafft habt.

**Stand:** Etappe 1 (Anmelden, Koppeln, Heute, Serie), „Lieder“ mit Spotify-Playlist und „Outfits“ für eure Katzen.
Was noch kommt, steht in [docs/PLAN.md](docs/PLAN.md).

---

## Veröffentlichen

Einmalig etwa eine Stunde, am besten am Computer. Alle Dienste sind in dieser Größe kostenlos,
nur für die Spotify-Verbindung braucht eine Person Spotify Premium.

### 1. Datenbank bei Supabase anlegen

1. Auf [supabase.com](https://supabase.com) ein Konto und ein **New project** anlegen, Region **Frankfurt**.
   Das Datenbank-Passwort sicher aufbewahren, die App braucht es nicht.
2. Links **SQL Editor** öffnen und diese Dateien **nacheinander** ausführen: ganzen Inhalt einfügen, **Run** drücken,
   dann die nächste. Jede genau einmal.
   1. [`20261226220000_kern_und_lieder.sql`](supabase/migrations/20261226220000_kern_und_lieder.sql)
   2. [`20261226230000_katzen_und_outfits.sql`](supabase/migrations/20261226230000_katzen_und_outfits.sql)
3. Unter **Project Settings → API Keys** den **Publishable key** kopieren und unter **Data API** die **Project URL**.
   Den **Secret key** nie weitergeben und nirgends eintragen.

### 2. Login-Mails einrichten

Ohne diesen Schritt schickt Supabase nur 2 Mails pro Stunde, und nur an Mitglieder deines Supabase-Teams.
Deine Freundin bekäme also keinen Code.

1. Am besten ein neues Gmail-Konto nur für die App anlegen und dort die **Bestätigung in zwei Schritten** einschalten.
2. Unter [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords) ein **App-Passwort** erstellen.
3. In Supabase unter **Authentication → Emails → SMTP Settings** eigenes SMTP einschalten:
   Host `smtp.gmail.com`, Port `465`, Benutzer und Absender = die Gmail-Adresse, Passwort = das App-Passwort,
   Name `Wir Zwei`.
4. Unter **Authentication → Emails → Templates** bei **Magic link** *und* **Confirm sign up** den Text durch den
   Inhalt von [`supabase/templates/code.html`](supabase/templates/code.html) ersetzen, Betreff `Dein Code für Wir Zwei`.
   Beide sind nötig, denn beim allerersten Anmelden kommt die zweite Vorlage.

### 3. App bei Cloudflare veröffentlichen

1. Auf [dash.cloudflare.com](https://dash.cloudflare.com) ein Konto anlegen.
2. **Workers & Pages → Create → Import a repository** und dieses Repository wählen.
3. Build command `npm run build`, Deploy command `npx wrangler deploy`.
4. Bei den **Build-Variablen** eintragen:
   - `VITE_SUPABASE_URL` = Project URL
   - `VITE_SUPABASE_PUBLISHABLE_KEY` = Publishable key
   - `VITE_SPOTIFY_CLIENT_ID` = später aus Schritt 4, darf erst fehlen
5. Nach dem Bauen bekommst du eine Adresse wie `https://wir-zwei.DEINNAME.workers.dev`.
6. Diese Adresse in Supabase unter **Authentication → URL Configuration → Site URL** eintragen.

Jede Änderung auf GitHub wird danach von selbst veröffentlicht. Änderst du eine Variable, musst du den Build neu starten.

### 4. Spotify verbinden (optional)

1. Mit einem **Premium-Konto** auf [developer.spotify.com/dashboard](https://developer.spotify.com/dashboard)
   **Create app** wählen, bei den APIs **Web API** ankreuzen.
2. Als **Redirect URI** genau `https://DEINE-ADRESSE/spotify` eintragen, ohne Schrägstrich am Ende.
3. Die **Client ID** kopieren und in Cloudflare als `VITE_SPOTIFY_CLIENT_ID` eintragen, dann neu bauen.
   Das **Client secret** braucht die App nicht.
4. Will sich auch die zweite Person verbinden, trägst du ihr Spotify-Konto unter **User Management** ein.
   Nötig ist das nicht: Es reicht, wenn eine Person verbunden ist.

### 5. Auf beiden Handys installieren

- **iPhone:** Adresse in **Safari** öffnen, **Teilen → Zum Home-Bildschirm**. Erst danach in der App anmelden.
- **Android:** Adresse in **Chrome** öffnen, **⋮ → App installieren**.

Beide melden sich mit ihrer eigenen E-Mail-Adresse an. Dann unter **Wir** koppeln.

### 6. Tür zumachen

Sobald ihr beide angemeldet seid, in Supabase unter **Authentication → Sign In / Providers** den Schalter
**Allow new users to sign up** ausschalten. Dann kann niemand sonst mehr ein Konto anlegen.

---

## Gut zu wissen

- **Pause:** Kostenlose Supabase-Projekte schlafen nach einer Woche ohne Nutzung ein. Im Dashboard lassen sie sich wieder wecken.
- **Backups:** Im Gratis-Tarif gibt es keine. Ladet eure Daten ab und zu unter **Einstellungen → Unsere Daten herunterladen**.
- **Privatsphäre:** Fremde sehen nichts. Wer das Supabase-Konto verwaltet, kann dort aber alles lesen. Sagt euch das gegenseitig.
- **Dieses Repository** ist öffentlich. Eure Daten stehen nie darin, nur der Code. Schreibt keine Schlüssel oder Passwörter hinein.
- **Spotify:** Der Zugang liegt nur auf dem Gerät, das verbunden wurde, und hält höchstens 6 Monate. Danach neu verbinden.

---

## Entwickeln

Nötig sind Node 22 und Docker.

```bash
npm install
npx supabase start            # lokale Datenbank, zeigt am Ende den PUBLISHABLE_KEY
cp .env.example .env.local    # und den Schlüssel dort eintragen
npm run dev                   # http://127.0.0.1:5173, Mails landen auf http://127.0.0.1:54324
```

| Befehl | Prüft |
|---|---|
| `npm test` | Serie, Tageswechsel, Offline-Warteschlange, Übungstexte |
| `npm run test:db` | Regeln und Zugriffsschutz an der lokalen Datenbank (braucht `psql`) |
| `npm run test:e2e` | Zwei Geräte im Browser, Spotify nachgebaut |
| `npm run check` | alles zusammen mit Linter, Typprüfung und Build |
