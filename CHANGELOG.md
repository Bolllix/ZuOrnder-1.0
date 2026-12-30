# Änderungen (Changelog)

## Version 2.4.0 – 30.12.2026

* **Häuser & Projekte** öffnet sich beim Start. Ein Haus lässt sich ohne Projekt anlegen und für beliebig viele Freizeiten verwenden. Bestehende Projekte behalten ihre eigenen Zimmer. „Als Haus speichern“ übernimmt auch ältere Projektgebäude.
* **Lokale Speicherung** legt vor dem Ersetzen eine Sicherung an, schreibt über eine temporäre Datei und meldet Fehler. Beim Start einer neuen Version wird der vorgefundene Stand vor einer Umwandlung gesichert. Die Windows-App ist standardmäßig nur am eigenen PC erreichbar.
* **Daten sichern & einlesen** überträgt wahlweise nur Häuser oder alle geladenen Daten einschließlich Teilnehmer und Belegungsplänen. Beim Einlesen entstehen eigene Kopien. Die JSON-Dateien sind unverschlüsselt.
* **Windows-Start** wartet auf die lokale Anwendung und öffnet eine bereits laufende Instanz erneut. Im neuen ZIP liegt eine Anleitung zu Datenordnern und Sicherungen.

## Version 2.3.0 – 29.12.2026

* **Schlafplätze** – Bodenmatratzen zählen jeweils als ein Platz. Bettarten wie Einzelbett, Oberbett und Unterbett sind im Zimmer sichtbar und nachträglich änderbar.
* **Bettartfilter** – Zimmerliste, Belegungsplan und beide Excel-Tabellen lassen sich nach Bettart filtern. Eigene Regeln steuern, wer welche Plätze belegen darf oder bevorzugt erhält.
* **Vorlagen** – Gebäude ins Projekt übernehmen, die Vorlage selbst bearbeiten oder eine unabhängige Kopie anlegen. Zimmer und Schlafplätze können hinzugefügt, geändert und entfernt werden.
* **Neumühle** – Änderungen an der Basisvorlage bleiben im lokalen Datenordner über Updates hinweg erhalten. Das Original lässt sich nach Bestätigung wiederherstellen. Bestehende Projekte und Kopien bleiben dabei unverändert.

## Version 2.2.1 – 28.12.2026

* Beim ersten Start ist die Projektliste leer. Ein neues Projekt lässt sich über „Projekt erstellen“ anlegen.
* Das Seminarhaus Neumühle bleibt als einzige mitgelieferte Vorlage. Die Beispielgebäude A und B entfallen.
* Beim Update wird das unveränderte Musterprojekt einschließlich reiner Probeberechnungen unter `sample-project-01.json.muster-backup` gesichert. Eigene Projekte, eigene Vorlagen und bearbeitete Musterdaten bleiben erhalten.

## Version 2.2.0 – 28.12.2026

* **Windows-Updates** – Der Updater prüft Version und Prüfsumme, wartet auf das Ende der laufenden App und tauscht die Programmdatei aus. Er behält eine Sicherung für den Fall, dass der neue Prozess gleich wieder endet. Das Updatefenster unterscheidet zwischen „aktuell“ und „offline“.
* **Wechsel von 2.0 oder 2.1** – Falls nach dem Update noch die alte Version erscheint, Windows neu starten und vor dem Öffnen von ZuORDNER einmal `ZuORDNER aktualisieren.vbs` aus dem Programmordner ausführen. Die bisherige App kann den Download beim Beenden zu früh löschen.

* **Excel- und CSV-Import** – Die Vorschau zeigt fünf Zeilen und die Gesamtzahl aller Datenzeilen. Bis zur Bestätigung kannst du zurückgehen und die Zuordnung korrigieren. Die Kopfzeile wird wie in Excel ab 1 gezählt.
* **Geschlecht** – Import und Zimmerverteilung erkennen unter anderem M, W, F, D, Male, Female, Mädchen und nicht-binär. Uneindeutige Einträge bleiben erhalten und erscheinen als Hinweis bei der Prüfung.
* **Teilnehmer** – Über die Kontrollkästchen kannst du einzelne Personen oder alle Suchtreffer markieren. Die Auswahl bleibt bei einer neuen Suche erhalten. „Alle Teilnehmer löschen“ gilt für das ganze Projekt. Beide Aktionen fragen vor dem Löschen nach.
* **Zimmer** – Name, Etage und Zimmerart lassen sich im Projekt und in der Vorlagenbibliothek ändern. Mitgelieferte Gebäude und Gebäude aus anderen Projekten kannst du als eigene Vorlage speichern oder direkt als Kopie übernehmen.
* **Belegungsoptimierung** – Die Übersicht zeigt Teilnehmer, Paare, Gruppen, Gebäude, Kapazitäten und Regeln. Bei Änderungen bleibt der letzte Plan samt damaligen Teilnehmerdaten gespeichert. Der Plan und sein Excel-Export werden als veraltet gekennzeichnet. Die nächste Berechnung ersetzt diesen Stand.

## Version 2.1.0 – 15.10.2026

### Neu

* **Gebäude-Vorlage "Seminarhaus Neumühle"** (Hünstetten-Beuerbach), nachgebaut nach den Angaben 5× 2-Bett, 1× 3-Bett, 2× 5-Bett, 1× 6-Bett und 2× 8-Bett, also 11 Zimmer mit 45 Betten.
  Annahmen, die man nach dem Übernehmen anpassen kann: Erdgeschoss mit Zimmer 1–3, 1. Obergeschoss mit Zimmer 4–7, Dachgeschoss mit Zimmer 8–11. Die 2-Bett-Zimmer haben Einzelbetten, die größeren Zimmer vor allem Hochbetten.
* **Mitgelieferte Vorlagen:** Die Neumühle und die zwei Beispielgebäude (Gebäude A und B) stehen in jedem Projekt unter "Gebäude & Betten → Aus Vorlage / anderem Projekt" bereit. Sie kommen mit jedem Update mit, auch wenn schon Projekte vorhanden sind. Das Beispielprojekt behält seine zwei Gebäude.

## Version 2.0.0 – 14.10.2026

Überarbeitung der Version 1.1.0. Schwerpunkt: Die Regeln funktionieren unabhängig voneinander und wirken sich wirklich auf die Verteilung aus.

### Behobene Fehler

* **Paar-Regel und Geschlechtertrennung beeinflussten sich gegenseitig.**
  Die Schalter im Regel-Editor haben "ihre" Regel über Wörter im Namen gesucht. Die Geschlechter-Regel hieß z. B. "Harte Geschlechtertrennung (mit Paar-Ausnahme)", deshalb hat der Paar-Schalter in Wahrheit die Geschlechter-Regel umgeschaltet. Umgekehrt enthielt die Beschreibung der Paar-Regel das Wort "Geschlechtertrennung". Jetzt hat jede Standard-Regel einen festen Schlüssel (`standardKey`), und jeder Schalter ändert genau eine Regel.
  Auch im Server hing die Paar-Ausnahme an diesem Wortvergleich und war deshalb immer an, sobald die Geschlechtertrennung aktiv war.
* **Neue Regeln ließen sich nicht mehr umschalten.** Alle neuen Regeln bekamen die leere ID `""`, Änderungen daran lehnte der Server ab. Jetzt vergibt der Server eindeutige IDs.
* **Paare, Gruppen und Geschlechtertrennung hatten keinen Einfluss auf die Verteilung.** Diese Regeln wurden erst *nach* der Berechnung ausgewertet. Im Beispielprojekt gab es dadurch 34 Regelverstöße (gemischte Zimmer). Jetzt verbessert eine zusätzliche lokale Suche die Verteilung unter Berücksichtigung dieser Regeln: Das Beispielprojekt hat 0 Verstöße, alle Paare und Gruppen liegen zusammen.
* "Zusammen ins selbe Zimmer" im Regel-Baukasten erzeugte immer eine Paar-Regel, z. B. bei "Personen über 65". Jetzt entsteht die passende Gruppen- bzw. Eigenschafts-Regel.
* Bettart "Schlafsofa" konnte nicht gespeichert werden (`SOFA_BED` statt `SOFA`).
* Import: "Mädchen" und "female" wurden als männlich erkannt.
* `POST /api/projects/{id}/persons/batch` war doppelt vergeben und lieferte immer Fehler 500.
* Desktop-Version: Das Programm hat die eigene JAR-Datei nie erkannt (Spring Boot 3.2), deshalb fehlte der Knopf "Jetzt automatisch aktualisieren".
* Projektdateien enthielten alle Betten dreifach (berechnete Listen `allBeds` wurden mitgespeichert).
* Excel-Export und Dashboard zeigten negative Punkte als "+-25".

### Neu

* Geschlechtertrennung beachtet als Mädchen-/Jungenzimmer markierte Räume.
* Paar-Regel bevorzugt zusätzlich Doppelbetten (+10 Punkte).
* Hinweis im Regel-Editor, wie Geschlechtertrennung und Paar-Regel gerade zusammenspielen.
* Dashboard und Excel-Export zeigen für jede Person ohne Bett den Grund (z. B. "Alle Betten sind belegt" oder "Alle freien Betten verstoßen gegen harte Regeln (Geschlechtertrennung im Zimmer)").
* Neuer Endpunkt `PUT /api/projects/{id}/rules/standard/{key}` zum Schalten genau einer Standard-Regel.
* Neues, durchgängig lösbares Beispielprojekt.
* Die Versionsnummer steht nur noch in `pom.xml`; die JAR heißt immer `target/zuordner-app.jar`.
* Ausführliche deutsche Kommentare im gesamten Code, 27 neue automatische Tests (insgesamt 34).

### Geändertes Verhalten

* **Alte Projekte werden beim ersten Start automatisch umgewandelt** (Regel-IDs, Standard-Regeln). Vorher wird je Projekt eine Sicherheitskopie `<projekt>.json.v1-backup` im selben Ordner angelegt.
  Version 1.1 kann umgewandelte Projekte nicht mehr öffnen. Wer zurück zu 1.1 möchte, benennt die Sicherheitskopien wieder in `<projekt>.json` um.
* Harte Regeln werden nie gebrochen. Passt eine Person nirgends hin, bleibt sie ohne Bett und erscheint mit Grund in der Liste.
* Die automatische Geschlechtertrennung trennt nur männlich und weiblich. Personen mit "divers" oder ohne Angabe schränkt sie nicht ein; das regelt die Leitung bei Bedarf selbst.
* Das Beispielprojekt wird nur noch beim allerersten Start angelegt und kommt nach dem Löschen nicht ungefragt zurück.
* Die Berechnung dauert etwas länger als vorher (ca. 0,4 s für 100 und 0,8 s für 200 Personen), findet dafür aber deutlich bessere Verteilungen.

### Hinweis zum Testen von Version 2.0

Solange Version 2.0 nur auf dem eigenen Branch liegt, holen das Update-Skript "ZuORDNER aktualisieren.vbs" und der Update-Knopf die Version aus dem `main`-Branch. Das Skript würde also wieder 1.1.0 installieren. Der Knopf in der App bietet keine ältere Version an.
