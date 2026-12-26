# Plan

Gebaut wird **immer nur eine Etappe**. Jede endet lauffähig, getestet und mit ehrlichem Bericht.
Oberfläche auf Deutsch, für das Handy. Unten höchstens fünf Bereiche: Heute, Übungen, Wir, Sterne, Spielen.
Ein Bereich erscheint erst, wenn er etwas enthält. „Heute“ zeigt die Übungen und höchstens eine Zusatzkarte.

## Fertig
- **Etappe 1:** E-Mail-Code, Koppeln, drei Tagesübungen, Haken live, sanfter Tausch, Serie mit Schontag,
  Offline-Haken, Paar-Zeitzone, Export, Trennen, Konto löschen
- **Lieder** (Zusatzwunsch): Reiter in „Wir“, Spotify-Suche, gemeinsame private Playlist

- **Katzen und Outfits** (Zusatzwunsch): 8 Felle, 26 Kleidungsstücke in 8 Farben, fertige und eigene Styles, Partnerlook

## Etappe 2: Übungen
- Bibliothek mit Filter nach Art, Dauer, Schwierigkeit, dazu Favoriten
- Atmen: Wim-Hof-Stil, Box, 4-7-8, kohärent, Seufzer, Wechselatmung
- Mindestens 15 Yoga-/Dehnübungen, 3 Abläufe, 3 Partnerübungen, mindestens 5 Workouts (5 bis 10 Min., ohne Geräte)
- Je Übung: Dauer, Level, Schritte, häufige Fehler, leichtere Variante, „Nicht geeignet bei“, einheitliche
  Illustration und **geprüfte Quelle**. Keine erfundenen Studien oder Heilversprechen.
  Die 15 Übungen aus Etappe 1 haben noch keine Quelle, Level, Fehler und Illustration.
- Atem-Player: Kreis, Phasen, Countdown, Pause, Abbruch immer sichtbar, Ton abschaltbar, Bildschirm bleibt an.
  Zeit aus der Uhr berechnen. Beim Zurückkommen während des Haltens pausieren.
- Wim-Hof-Stil: 3 Runden (anpassbar), ca. 30 Atemzüge, Halten nach dem Ausatmen mit Stoppuhr, dann 15 Sekunden.
  Haltezeiten nur privat, keine Rekorde. Als Tagesübung nur, wenn **beide** ihn aktivieren.
- Pflicht vor Wim Hof: Hinweis bestätigen, danach vor jedem Start Kurzfassung. Nur sitzend oder liegend, NIEMALS
  im oder am Wasser, unter der Dusche, beim Autofahren oder im Stehen, Ohnmacht möglich. Nicht ohne ärztlichen Rat
  bei Schwangerschaft, Epilepsie, Herz-Kreislauf-Erkrankungen, Bluthochdruck, früheren Ohnmachten.
- Tests für den Atem-Timer

## Etappe 3: Wir zwei
- Kurze Nachrichten, Herz und Anstupsen
- Fotos: vorher verkleinert, ohne Standortdaten, auch HEIC, nur über ablaufende Links, Abbruch und Größe abfangen
- Tägliche Frage (Antworten erst sichtbar, wenn beide geantwortet haben, vom Server durchgesetzt) und
  „Wer kennt wen besser?“
- Optionale Push-Erinnerung mit Uhrzeit, auf dem iPhone erst nach „Zum Home-Bildschirm“

## Etappe 4: Unsere Geschichte
- „Zusammen seit“ in Jahren, Monaten, Tagen und Gesamttagen; Countdown zu Jahrestag, Geburtstagen, runden Tagen
- Profil: Geburtsdatum, optional Geburtszeit und -ort
- Zeitleiste (Datum, Text, Foto), Wunschliste „Das wollen wir noch erleben“
- Zeitkapsel, deren Sperre der **Server** durchsetzt
- Sonderfälle: 29. Februar, 31. eines Monats, Datum in der Zukunft, gleichzeitiges Ändern

## Etappe 5: Sterne, Mond und Tarot
- Mond heute (Phase, Prozent, nächster Voll- und Neumond), interaktive Himmelskarte, „Unser Himmel“ als Bild
- Horoskop: Sonne, Mond, Aszendent nur mit Zeit und Ort; Paar-Deutung ohne Prozentwert
- Lokal berechnet mit `astronomy-engine`; Geburtszeit mit der damals gültigen Zeitzone; nichts raten
- 78 eigene Tarot-Illustrationen, Tageskarte bleibt bis zum nächsten Tag, Paar-Legung (Du, Ich, Wir)
- Warm, als Denkanstoß. Nie Tod, Krankheit, Trennung, Untreue, Schwangerschaft oder Geld. Dezent als Unterhaltung kennzeichnen
- Standort freiwillig und nie dauerhaft, Ort auch von Hand
- Mondphase und Sternzeichen an mindestens 5 Daten gegen eine verlässliche Quelle prüfen

## Etappe 6: Wissen, Fragen und Spiele
- Interessen wählbar (Serbien voreingestellt: Essen, Sprache, Musik, Natur, Bräuche, Geschichte, Sport)
- 60 geprüfte Fakten mit Quelle, nichts politisch Umstrittenes; manchmal ein serbisches Wort mit Aussprache
- Mindestens 150 Fragen (leicht, persönlich, tief), jede überspringbar; Wiederholung erst, wenn alle dran waren
- Quiz im Team oder gegeneinander, auch zeitversetzt, mit eigenen Fragen
- Rennspiel: Ein-Daumen-Steuerung, ca. 60 Sekunden, mindestens 3 Strecken, gegen den aufgezeichneten Geist
- Zusammen malen. **Zusätzliche** Outfits (die vorhandenen bleiben frei) und Strecken durch gemeinsame Übungen, nie kaufbar, nie wieder weg
- Rennen und Himmelskarte erst beim Öffnen laden, auf alten Handys Effekte verringern

## Regeln im Code
- Lesen über Row Level Security, Schreiben nur über Datenbank-Funktionen. Neue Tabelle heißt: RLS, Leserecht
  `private.my_couple()`, Eintrag im Test „Fremde“.
- Live-Hinweise enthalten nie Inhalte, nur „etwas ist neu“.
- Die Serie wird immer aus den Haken berechnet, nie gespeichert.
- Ist die Datenbank schon veröffentlicht, kommt jede Änderung in eine **neue** Migrationsdatei.
- Nicht bauen: Bezahlfunktion, fremde Leute, öffentliches Profil, App-Store, Kalorien oder Gewicht.
