# ZuORDNER – Webanwendung zur automatisierten Zimmer- & Bettenzuordnung

**Version 2.4.0** · Was ist neu? → [CHANGELOG.md](CHANGELOG.md)

Eine datengetriebene Anwendung zur optimalen Verteilung von Teilnehmern auf verfügbare Räume und Betten in Jugendherbergen und Unterkünften. Läuft als Webanwendung oder als Windows-Desktop-Programm (Ordner `desktop-app/`).

---

## Einstieg unter Windows

[Windows-Paket](https://raw.githubusercontent.com/Bolllix/ZuOrnder-1.0/main/desktop-app/ZuORDNER-Desktop.zip) vollständig entpacken und einmal `Desktop-Verknuepfung erstellen.vbs` ausführen. Zum Starten genügt danach das Desktop-Symbol. Java ab Version 17 ist erforderlich. [Anleitung und Dateiübersicht](desktop-app/ZuORDNER-Desktop/ANLEITUNG.txt)

Unter **Meine Häuser** die Zimmer und Betten einrichten und „Haus speichern“ wählen. „Projekt starten“ erzeugt für jede Freizeit eine unabhängige Kopie. Unter **Meine Projekte** lässt sich ein bestehendes Gebäude mit „Als Haus speichern“ wiederverwenden.

Die Windows-App läuft auf dem eigenen PC. Die Oberfläche öffnet sich über `localhost:8080`. Jeder PC und jedes Windows-Konto hat einen eigenen Datenbestand. Die Versionsprüfung und der Programmdownload verwenden GitHub. Projekt- und Hausdaten bleiben lokal.

| Pfad unter `%APPDATA%\ZuORDNER\data` | Inhalt |
| --- | --- |
| `building-templates\` | Gespeicherte Häuser einschließlich der angepassten Neumühle |
| `projects\` | Eine Datei je Projekt einschließlich Zimmern, Betten, Teilnehmern, Regeln und letztem Plan |
| `building-templates\previous\` und `projects\previous\` | Voriger Stand pro Datei, beim ersten Speichern eine Kopie des ersten Stands |
| `backups\v2.4.0\` | Erste beim Start dieser Version vorgefundene Fassung pro Datei vor der Migration |

Über **Daten sichern & einlesen** lassen sich Häuser oder alle geladenen Daten als JSON-Datei übertragen. Beim Einlesen werden Kopien angelegt. Auch einzelne Projekt- oder Hausdateien aus Sicherungsordnern sind geeignet. Die Dateien sind unverschlüsselt. Sicherungen können frühere Teilnehmerdaten enthalten. Für Schutz vor einem Festplattenausfall eine Kopie getrennt aufbewahren.

## 🚀 Highlights & Kernfunktionen

1. **Visuelle Gebäude- & Einzelbettenverwaltung**
   * „Zimmer & Betten bearbeiten“ öffnet die einzelnen Schlafplätze. Einzelbett, Unterbett, Oberbett und Bodenmatratze zählen jeweils als ein Platz. Ein vollständiges Etagen- oder Doppelbett fügt zwei Plätze hinzu.
   * Der Bettartfilter in der Zimmerliste und im Belegungsplan ändert nur die Ansicht. Für die Zuteilung kann eine eigene Regel jede Bettart gezielt bevorzugen, vermeiden oder ausschließen. Beide Excel-Tabellen enthalten eine filterbare Spalte „Bettart“.
   * Unter „Meine Häuser“ steht das **Seminarhaus Neumühle** mit ursprünglich 11 Zimmern und 45 Betten bereit. „Bearbeiten“ speichert eine lokale Fassung für künftige Übernahmen. Unter Windows bleibt sie in `%APPDATA%\ZuORDNER\data\building-templates` bei Updates erhalten. „Original wiederherstellen“ entfernt nach Bestätigung nur die lokale Anpassung.
   * „Übernehmen“ fügt ein eigenständiges Gebäude ins aktuelle Projekt ein. „Kopie erstellen“ legt ein weiteres Haus an. Bereits übernommene Gebäude bleiben bei Änderungen an der Vorlage unverändert.

2. **Regelsystem (ohne Codeänderungen)**
   * **4 Praxis-Standards mit eigenem Schalter**, die sich gegenseitig nicht beeinflussen:
     Geschlechtertrennung · Paare im selben Zimmer · Gruppenzusammenhalt · Senioren nicht ins obere Hochbett.
     Sind Geschlechtertrennung und Paar-Regel beide aktiv, dürfen angemeldete Paare trotzdem zusammen schlafen.
   * **Harte Regeln (Verbote)** werden nie gebrochen – lieber bleibt eine Person ohne Bett (mit Begründung).
   * **Weiche Regeln (Wünsche)** geben Plus- oder Minuspunkte.
   * **Eigene Regeln** im Baukasten "WER → WO → BEWERTUNG" (z. B. "Personen über 65 → Erdgeschoss bevorzugen").

3. **Excel- & CSV-Import-Assistent**
   * `.xlsx`, `.xls`, `.csv` (Trennzeichen wird automatisch erkannt), Spalten frei zuordnen, Prüfung mit Warnungen vor dem Import.

4. **Optimierung in zwei Stufen**
   * **Ungarischer Algorithmus** (Kuhn-Munkres, $O(N^3)$) liefert eine Startverteilung.
   * **Lokale Suche** (Simulated Annealing + Hill Climbing) verbessert sie und berücksichtigt dabei auch, *wer mit wem* im Zimmer liegt (Paare, Gruppen, Geschlechtertrennung).
   * Transparente Begründung für jede Zuordnung, Liste aller Personen ohne Bett mit Grund, Excel-Export.

---

## 🛠️ Technologie-Stack

* **Backend**: Java 17 oder neuer, Spring Boot 3.2.4, Apache POI 5.2.5, OpenCSV 5.9, Jackson JSON, Maven
* **Frontend**: React 19, TypeScript, Vite, TailwindCSS, Lucide React Icons
* **Speicherung**: JSON-Dateien (`data/projects/` bzw. unter Windows `%APPDATA%\ZuORDNER\data\`)

---

## 📦 Schnellstart-Anleitung

### 1. Backend starten (Java Spring Boot)
Im Hauptverzeichnis des Projekts ausführen:

```powershell
.\tools\apache-maven-3.9.6\bin\mvn.cmd spring-boot:run
```
> Das Backend läuft anschließend auf `http://localhost:8080`.

### 2. Frontend starten (React + Vite)
In einem zweiten Terminal im Ordner `frontend` ausführen:

```powershell
cd frontend
npm install
npm run dev
```
> Öffnen Sie im Browser: `http://localhost:5173`.

### 3. Tests ausführen
Die automatischen Tests lassen sich mit installiertem Maven im Projektordner starten.

```powershell
mvn test
```

### 4. Windows-Desktop-Paket bauen
```powershell
.\desktop-app\build_windows_app.bat
```
> Baut die Oberfläche, die JAR-Datei `target/zuordner-app.jar` und aktualisiert `desktop-app/ZuORDNER-Desktop` samt ZIP.

### Unter Windows aktualisieren

Oben rechts auf die Versionsnummer klicken, „Nach Updates suchen“ wählen und mit „Jetzt automatisch aktualisieren“ bestätigen. Nach dem Neustart die angezeigte Versionsnummer prüfen.

Bleibt Version 2.0 oder 2.1 nach dem Neustart unverändert, kann die alte App den Download bereits beim Beenden gelöscht haben. In diesem Fall Windows neu starten und **vor dem Öffnen von ZuORDNER** einmal `ZuORDNER aktualisieren.vbs` im bisherigen Programmordner ausführen. Alternativ das [Windows-Paket](https://raw.githubusercontent.com/Bolllix/ZuOrnder-1.0/main/desktop-app/ZuORDNER-Desktop.zip) in einen neuen Ordner entpacken und dort `ZuORDNER starten.vbs` öffnen. Die Projekte liegen weiterhin unter `%APPDATA%\ZuORDNER\data`.

### Neue Version veröffentlichen
1. Versionsnummer in `pom.xml` (`<version>`) und `desktop-app/version.json` erhöhen.
2. Desktop-Paket bauen. Das Skript aktualisiert die SHA-256-Prüfsumme der fertigen JAR in `desktop-app/version.json`.
3. JAR, ZIP und Versionsdatei gemeinsam mit dem Quellcode auf `main` veröffentlichen. Die installierten Desktop-Programme prüfen diesen Branch.

---

## 📡 REST API Übersicht

| Methode | Endpunkt | Beschreibung |
| :--- | :--- | :--- |
| `GET` | `/api/storage` | Lokaler Betriebsmodus und Warnungen beim Laden |
| `GET` | `/api/storage/export?housesOnly=true` | Häuser ohne Teilnehmer, mit `false` alle geladenen Daten |
| `POST` | `/api/storage/import` | Sicherung als Kopien einlesen |
| `POST` | `/api/projects/from-building` | Neues Projekt mit unabhängiger Hauskopie |
| `GET` | `/api/projects` | Liste aller Projekte abrufen |
| `POST` | `/api/projects` | Neues Projekt anlegen |
| `DELETE` | `/api/projects/{id}` | Projekt löschen |
| `POST` | `/api/projects/{id}/buildings` | Gebäude hinzufügen |
| `DELETE` | `/api/projects/{id}/buildings/{bId}` | Gebäude löschen |
| `POST` | `/api/projects/{id}/buildings/{bId}/rooms` | Raum hinzufügen |
| `PUT` | `/api/projects/{id}/buildings/{bId}/rooms/{rId}` | Zimmer ändern. Ohne `beds` bleiben die Schlafplätze erhalten, mit `beds` wird die Liste ersetzt. |
| `GET` | `/api/building-templates` | Basisvorlage mit lokalen Änderungen, eigene Vorlagen und Projektgebäude |
| `POST` | `/api/building-templates` | Vorlage unter ihrer ID speichern |
| `POST` | `/api/building-templates/copy` | Unabhängige Kopie mit neuen IDs speichern |
| `DELETE` | `/api/building-templates/{templateId}` | Eigene Vorlage löschen oder lokale Bearbeitung einer Basisvorlage zurücksetzen |
| `DELETE` | `/api/projects/{id}/buildings/{bId}/rooms/{rId}` | Raum löschen |
| `POST` | `/api/projects/{id}/buildings/{bId}/rooms/{rId}/beds` | Einzelnes Bett hinzufügen |
| `DELETE` | `/api/projects/{id}/buildings/{bId}/rooms/{rId}/beds/{bedId}` | Einzelnes Bett löschen |
| `POST` | `/api/projects/{id}/persons` | Teilnehmer hinzufügen |
| `PUT` | `/api/projects/{id}/persons/{pId}` | Teilnehmer ändern |
| `DELETE` | `/api/projects/{id}/persons` | Ausgewählte Teilnehmer löschen, mit einer nicht leeren JSON-Liste der bestätigten IDs |
| `POST` | `/api/projects/{id}/rules` | Eigene Regel anlegen (ID vergibt der Server) |
| `PUT` | `/api/projects/{id}/rules/{ruleId}` | Regel ändern / an- und ausschalten |
| `PUT` | `/api/projects/{id}/rules/standard/{key}` | Standard-Regel schalten, Body `{"active": true}` (Keys: `GENDER_SEPARATION`, `COUPLES_TOGETHER`, `GROUPS_TOGETHER`, `SENIORS_NO_TOP_BUNK`) |
| `POST` | `/api/projects/{id}/import/preview` | Tabelle parsen für den Import-Assistenten |
| `POST` | `/api/projects/{id}/import/map` | Spaltenzuordnung anwenden & prüfen |
| `POST` | `/api/projects/{id}/import/save` | Geprüfte Teilnehmer übernehmen |
| `POST` | `/api/projects/{id}/assignment/calculate` | **Optimierung berechnen & Zuordnungsergebnis abrufen** |
| `GET` | `/api/projects/{id}/assignment/export/excel` | Belegungsplan als Excel-Datei |
| `GET` | `/api/system/version` | Programmversion & Update-Prüfung |

---

## 📄 Ausführliche Dokumentation

* `DOCUMENTATION.html` bzw. `ZuORDNER_Technische_Dokumentation.pdf` – Architektur, Algorithmen und wichtigste Klassen.
* Der Quellcode ist ausführlich auf Deutsch kommentiert – ein guter Einstieg sind
  `src/main/java/de/zuordner/engine/AssignmentService.java` (Ablauf der Berechnung) und
  `frontend/src/App.tsx` (Aufbau der Oberfläche).
