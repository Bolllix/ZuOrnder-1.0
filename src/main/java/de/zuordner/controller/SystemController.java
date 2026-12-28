package de.zuordner.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import de.zuordner.ZuordnerApplication;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.system.ApplicationHome;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.io.*;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.DigestInputStream;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.jar.JarFile;
import java.time.Duration;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * ============================================================================
 * SystemController – Versionsanzeige & automatisches Update (Desktop-Version)
 * ============================================================================
 * Ein "Controller" ist in Spring Boot die Klasse, die Anfragen aus dem Browser
 * entgegennimmt. Jede Methode mit @GetMapping/@PostMapping ist eine Adresse
 * (ein "Endpunkt"), die das Frontend aufrufen kann – hier alle unter /api/system.
 *
 * So funktioniert das Update-System:
 * 1. GET  /api/system/version       -> Liest die eigene Version und lädt
 *                                      desktop-app/version.json von GitHub (main).
 *                                      Ist die Version dort höher, gibt es ein Update.
 * 2. POST /api/system/update        -> Startet im Hintergrund den Download der neuen JAR.
 * 3. GET  /api/system/update-status -> Das Frontend fragt regelmäßig den Fortschritt ab.
 * 4. Nach Prüfung des Downloads wartet der unabhängige DesktopInstaller
 *    auf das Ende der laufenden Java-VM, ersetzt die JAR und startet sie neu.
 */
@RestController
@RequestMapping("/api/system")
@CrossOrigin(origins = "*")
public class SystemController {

    /** Hier liegt die "offizielle" neueste Versionsnummer (Release-Kanal = main-Branch). */
    private static final String REMOTE_VERSION_URL = "https://raw.githubusercontent.com/Bolllix/ZuOrnder-1.0/main/desktop-app/version.json";
    /** Hier liegt die neueste fertige Programmdatei. */
    private static final String DEFAULT_JAR_URL = "https://raw.githubusercontent.com/Bolllix/ZuOrnder-1.0/main/desktop-app/ZuORDNER-Desktop/programm/zuordner-app.jar";

    /**
     * Die Version dieses Programms. Sie kommt aus application.properties
     * (zuordner.version), wo Maven beim Bauen die <version> aus der pom.xml einsetzt.
     */
    private final String currentVersion;

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(4))
            .followRedirects(HttpClient.Redirect.ALWAYS)
            .build();

    // Zustand des laufenden Updates. "Atomic"/"volatile" sorgen dafür, dass der
    // Hintergrund-Download und die Status-Abfragen sich nicht in die Quere kommen.
    private final AtomicBoolean updateInProgress = new AtomicBoolean(false);
    private final AtomicInteger updateProgress = new AtomicInteger(0);
    private volatile String updateStep = "IDLE"; // IDLE, DOWNLOADING, RESTARTING, ERROR, COMPLETE
    private volatile String updateErrorMessage = null;

    /**
     * Spring ruft diesen Konstruktor automatisch auf und setzt über @Value die
     * Versionsnummer ein. Steht dort noch der unersetzte Platzhalter (z.B. wenn
     * man das Programm direkt aus einer Entwicklungsumgebung startet), wird
     * "0.0.0-dev" verwendet.
     */
    public SystemController(@Value("${zuordner.version:0.0.0-dev}") String configuredVersion) {
        boolean placeholderNotReplaced = configuredVersion == null || configuredVersion.contains("@");
        this.currentVersion = placeholderNotReplaced ? "0.0.0-dev" : configuredVersion.trim();
    }

    /** Liefert die aktuelle Programmversion (z.B. "2.0.0"). */
    public String getCurrentVersion() {
        return currentVersion;
    }

    /**
     * Desktop-Modus = Programm läuft lokal unter Windows (nicht auf dem Render.com-Server).
     * Nur dort ergibt ein automatisches Update Sinn.
     */
    private boolean isDesktopMode() {
        boolean isWindows = System.getProperty("os.name", "").toLowerCase().contains("win");
        boolean isRender = System.getenv("RENDER") != null;
        return isWindows && !isRender;
    }

    /**
     * Findet heraus, aus welcher JAR-Datei das Programm gerade läuft.
     * Gibt null zurück, wenn es keine JAR ist (z.B. Start aus der Entwicklungsumgebung).
     *
     * Fehlerbehebung in Version 2.0: Früher wurde der Ort über
     * getCodeSource().getLocation() bestimmt. Seit Spring Boot 3.2 ist das eine
     * Adresse wie "jar:nested:/.../zuordner-app.jar/!BOOT-INF/classes/!/" – daraus
     * lässt sich keine Datei machen. Dadurch wurde die JAR nie erkannt und der
     * Knopf "Jetzt automatisch aktualisieren" nie angezeigt. ApplicationHome ist
     * das Spring-Boot-Werkzeug genau für diese Aufgabe.
     */
    private File getRunningJarFile() {
        try {
            File source = new ApplicationHome(ZuordnerApplication.class).getSource();
            if (isJarFile(source)) {
                return source.getAbsoluteFile();
            }
            // Zusätzliche Möglichkeit: Beim Start mit "java -jar <datei>" steht die Datei im Klassenpfad
            File fromClassPath = new File(System.getProperty("java.class.path", ""));
            if (isJarFile(fromClassPath)) {
                return fromClassPath.getAbsoluteFile();
            }
        } catch (Exception e) {
            System.err.println("Konnte laufende JAR-Datei nicht ermitteln: " + e.getMessage());
        }
        return null;
    }

    private static boolean isJarFile(File file) {
        return file != null && file.isFile() && file.getName().toLowerCase().endsWith(".jar");
    }

    /**
     * GET /api/system/version
     * Vergleicht die eigene Version mit der Version auf GitHub.
     * Ohne Internet wird einfach "offline" gemeldet – das Programm funktioniert trotzdem.
     */
    @GetMapping("/version")
    public ResponseEntity<Map<String, Object>> getVersionInfo() {
        Map<String, Object> resp = new HashMap<>();
        resp.put("currentVersion", currentVersion);
        boolean desktop = isDesktopMode();
        resp.put("isDesktop", desktop);

        File runningJar = getRunningJarFile();
        resp.put("isJarRunning", runningJar != null);

        try {
            JsonNode root = fetchRelease();
            String remoteVersion = root.path("version").asText();
            resp.put("latestVersion", remoteVersion);
            resp.put("releaseNotes", root.path("notes").asText(""));
            resp.put("releaseDate", root.path("buildDate").asText(""));
            resp.put("downloadUrl", DEFAULT_JAR_URL);
            resp.put("updateAvailable", isNewerVersion(remoteVersion, currentVersion));
        } catch (Exception e) {
            resp.put("latestVersion", currentVersion);
            resp.put("updateAvailable", false);
            resp.put("offline", true);
        }
        return ResponseEntity.ok(resp);
    }

    private JsonNode fetchRelease() throws IOException, InterruptedException {
        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(REMOTE_VERSION_URL + "?t=" + System.currentTimeMillis()))
                .timeout(Duration.ofSeconds(10)).GET().build();
        HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() != 200) throw new IOException("Die Versionsdatei ist nicht erreichbar.");
        JsonNode release = objectMapper.readTree(response.body());
        if (release == null || !release.path("version").asText().matches("[0-9]+[.][0-9]+[.][0-9]+")) {
            throw new IOException("Die Versionsdatei ist ungültig.");
        }
        return release;
    }

    /** GET /api/system/update-status – Fortschritt des laufenden Updates (0–100 %). */
    @GetMapping("/update-status")
    public ResponseEntity<Map<String, Object>> getUpdateStatus() {
        Map<String, Object> resp = new HashMap<>();
        resp.put("currentVersion", currentVersion);
        resp.put("inProgress", updateInProgress.get());
        resp.put("progressPercent", updateProgress.get());
        resp.put("step", updateStep);
        resp.put("errorMessage", updateErrorMessage);
        return ResponseEntity.ok(resp);
    }

    /**
     * POST /api/system/update – startet das Update.
     * Der eigentliche Download läuft im Hintergrund (CompletableFuture.runAsync),
     * damit der Browser sofort eine Antwort bekommt und den Fortschritt anzeigen kann.
     */
    @PostMapping("/update")
    public ResponseEntity<Map<String, Object>> triggerUpdate() {
        if (!isDesktopMode()) {
            return ResponseEntity.badRequest().body(Map.of(
                    "status", "error",
                    "message", "Updates sind nur in der lokalen Windows-Desktop-Version verfügbar."
            ));
        }

        File runningJar = getRunningJarFile();
        if (runningJar == null) {
            return ResponseEntity.badRequest().body(Map.of(
                    "status", "error",
                    "message", "Anwendung läuft nicht als eigenständige JAR-Datei (Entwicklungsmodus)."
            ));
        }

        if (!updateInProgress.compareAndSet(false, true)) {
            return ResponseEntity.ok(Map.of(
                    "status", "already_running",
                    "step", updateStep,
                    "message", "Ein Update wird bereits ausgeführt."
            ));
        }

        updateProgress.set(0);
        updateStep = "DOWNLOADING";
        updateErrorMessage = null;

        CompletableFuture.runAsync(() -> {
            try {
                executeDownloadAndRestart(runningJar);
            } catch (Exception e) {
                e.printStackTrace();
                updateStep = "ERROR";
                updateErrorMessage = "Update fehlgeschlagen: " + e.getMessage();
                updateInProgress.set(false);
            }
        });

        return ResponseEntity.ok(Map.of(
                "status", "started",
                "message", "Update-Download wurde erfolgreich gestartet."
        ));
    }

    private void executeDownloadAndRestart(File runningJar) throws Exception {
        JsonNode release = fetchRelease();
        String version = release.path("version").asText();
        if (!isNewerVersion(version, currentVersion)) {
            throw new IOException("Es ist keine neuere Version verfügbar.");
        }

        // Gleiches Laufwerk für den atomaren Austausch. Der Helfer benötigt die
        // Datei noch NACH unserem Beenden, daher hier kein deleteOnExit().
        Path target = runningJar.toPath();
        Path download = Files.createTempFile(target.getParent(), "zuordner-", ".download");
        try {
            downloadRelease(download, version, release.path("sha256").asText());
            DesktopInstaller.launch(target, download);
        } catch (Exception e) {
            Files.deleteIfExists(download);
            throw e;
        }

        updateProgress.set(100);
        updateStep = "RESTARTING";
        try {
            Thread.sleep(1500);
        } finally {
            System.exit(0);
        }
    }

    private void downloadRelease(Path download, String version, String checksum) throws Exception {
        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(DEFAULT_JAR_URL + "?v=" + version))
                .timeout(Duration.ofMinutes(3)).GET().build();
        HttpResponse<InputStream> response = httpClient.send(request, HttpResponse.BodyHandlers.ofInputStream());
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        try (InputStream in = new DigestInputStream(response.body(), digest);
             OutputStream out = new BufferedOutputStream(Files.newOutputStream(download))) {
            if (response.statusCode() != 200) throw new IOException("Download fehlgeschlagen (HTTP " + response.statusCode() + ").");
            long length = response.headers().firstValueAsLong("Content-Length").orElse(-1);
            byte[] buffer = new byte[65536];
            long total = 0;
            int n;
            while ((n = in.read(buffer)) != -1) {
                out.write(buffer, 0, n);
                total += n;
                if (length > 0) updateProgress.set((int) Math.min(99, total * 100 / length));
            }
        }
        validateDownload(download, version, checksum, HexFormat.of().formatHex(digest.digest()));
    }

    static void validateDownload(Path download, String version, String checksum, String actual) throws IOException {
        if (checksum.isBlank() || !checksum.equalsIgnoreCase(actual)) {
            throw new IOException("Die Prüfsumme stimmt nicht mit der veröffentlichten Version überein. Bitte später erneut versuchen.");
        }
        try (JarFile jar = new JarFile(download.toFile())) {
            var manifest = jar.getManifest();
            if (manifest == null || !version.equals(manifest.getMainAttributes().getValue("Implementation-Version"))
                    || !ZuordnerApplication.class.getName().equals(manifest.getMainAttributes().getValue("Start-Class"))
                    || jar.getEntry("BOOT-INF/classes/static/index.html") == null) {
                throw new IOException("Die Programmdatei passt nicht zu Version " + version + ".");
            }
        }
    }

    /**
     * Vergleicht zwei Versionsnummern Stück für Stück, z.B. "2.0.0" mit "1.1.0":
     * 2 > 1 -> neuer. Fehlende Stellen zählen als 0 ("2.1" == "2.1.0").
     *
     * @return true, wenn {@code remote} neuer ist als {@code current}
     */
    static boolean isNewerVersion(String remote, String current) {
        if (remote == null || remote.trim().isEmpty() || remote.equals(current)) {
            return false;
        }
        String[] rParts = remote.split("\\.");
        String[] cParts = current.split("\\.");
        int len = Math.max(rParts.length, cParts.length);
        for (int i = 0; i < len; i++) {
            int r = (i < rParts.length) ? parseVersionNumber(rParts[i]) : 0;
            int c = (i < cParts.length) ? parseVersionNumber(cParts[i]) : 0;
            if (r > c) return true;
            if (r < c) return false;
        }
        return false;
    }

    /** Macht aus einem Versions-Stück wie "0-dev" die Zahl 0 (alles außer Ziffern wird entfernt). */
    private static int parseVersionNumber(String s) {
        try {
            return Integer.parseInt(s.replaceAll("[^0-9]", ""));
        } catch (Exception e) {
            return 0;
        }
    }
}
