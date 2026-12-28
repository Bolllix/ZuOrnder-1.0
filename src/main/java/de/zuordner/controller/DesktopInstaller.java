package de.zuordner.controller;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

import static java.nio.file.StandardCopyOption.ATOMIC_MOVE;
import static java.nio.file.StandardCopyOption.REPLACE_EXISTING;

/**
 * Eigenständiger Java-Prozess ohne Spring-Abhängigkeiten. Windows gibt die
 * laufende JAR erst nach dem Ende der alten Java-VM zum Austausch frei.
 */
public final class DesktopInstaller {
    private DesktopInstaller() {}

    private static String javaCommand() {
        Path bin = Path.of(System.getProperty("java.home"), "bin");
        if (Files.exists(bin.resolve("javaw.exe"))) return bin.resolve("javaw.exe").toString();
        return bin.resolve(Files.exists(bin.resolve("java.exe")) ? "java.exe" : "java").toString();
    }

    /** Nur diese Klasse in einen eigenen Klassenpfad kopieren, damit der Helfer die JAR nicht sperrt. */
    static void launch(Path target, Path download) throws IOException, InterruptedException {
        Path dir = Files.createTempDirectory("zuordner-updater-");
        Path helper = dir.resolve(DesktopInstaller.class.getName().replace('.', '/') + ".class");
        Path ready = dir.resolve("ready");
        try {
            Files.createDirectories(helper.getParent());
            try (InputStream in = DesktopInstaller.class.getResourceAsStream("DesktopInstaller.class")) {
                if (in == null) throw new IOException("Update-Helfer fehlt.");
                Files.copy(in, helper);
            }
            Process process = new ProcessBuilder(javaCommand(), "-cp", dir.toString(), DesktopInstaller.class.getName(),
                    Long.toString(ProcessHandle.current().pid()), target.toString(), download.toString(), dir.toString())
                    .redirectErrorStream(true)
                    .redirectOutput(ProcessBuilder.Redirect.appendTo(target.resolveSibling("zuordner-update.log").toFile()))
                    .start();
            // Erst beenden, wenn der unabhängige Helfer wirklich läuft.
            try {
                for (int i = 0; i < 100 && process.isAlive(); i++) {
                    if (Files.exists(ready)) return;
                    Thread.sleep(100);
                }
            } catch (InterruptedException e) {
                process.destroy();
                throw e;
            }
            process.destroy();
            throw new IOException("Der Update-Helfer konnte nicht starten. ZuORDNER bleibt geöffnet.");
        } finally {
            // Nach dem Bereitschaftssignal ist der Helfer geladen. Eine Dateisperre
            // beim Aufräumen darf die Übergabe der neuen JAR nicht mehr abbrechen.
            try {
                Files.deleteIfExists(ready);
                Files.deleteIfExists(helper);
                for (Path parent = helper.getParent(); parent.startsWith(dir); parent = parent.getParent()) {
                    Files.deleteIfExists(parent);
                }
            } catch (IOException e) {
                System.err.println("Temporäres Update-Verzeichnis bleibt bestehen: " + e.getMessage());
            }
        }
    }

    public static void main(String[] args) throws Exception {
        ProcessHandle parent = ProcessHandle.of(Long.parseLong(args[0])).orElseThrow();
        Path target = Path.of(args[1]);
        Path download = Path.of(args[2]);
        Files.createFile(Path.of(args[3], "ready"));
        try {
            parent.onExit().get(60, TimeUnit.SECONDS);
            installAndStart(target, download);
        } catch (TimeoutException e) {
            System.err.println("Die bisherige Anwendung wurde nicht beendet. Kein Austausch.");
        } finally {
            Files.deleteIfExists(download);
        }
    }

    static void installAndStart(Path target, Path download) throws IOException, InterruptedException {
        Path backup = target.resolveSibling(target.getFileName() + ".bak");
        boolean replaced = false;
        try {
            Files.copy(target, backup, REPLACE_EXISTING);
            replace(download, target);
            replaced = true;
            Process app = start(target);
            if (!app.waitFor(15, TimeUnit.SECONDS)) return;
            throw new IOException("Die neue Version wurde beim Start beendet. Exit-Code " + app.exitValue());
        } catch (IOException e) {
            e.printStackTrace();
            if (replaced) replace(backup, target);
            start(target);
        }
    }

    private static Process start(Path target) throws IOException {
        return new ProcessBuilder(javaCommand(), "-jar", target.toString())
                .redirectErrorStream(true)
                .redirectOutput(ProcessBuilder.Redirect.appendTo(target.resolveSibling("zuordner-start.log").toFile()))
                .start();
    }

    private static void replace(Path source, Path target) throws IOException, InterruptedException {
        // Virenscanner können die Datei nach dem Beenden noch kurz sperren.
        for (int attempt = 0; ; attempt++) {
            try {
                Files.move(source, target, ATOMIC_MOVE, REPLACE_EXISTING);
                return;
            } catch (IOException e) {
                if (attempt >= 10) throw e;
                Thread.sleep(500);
            }
        }
    }
}
