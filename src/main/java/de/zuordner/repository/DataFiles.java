package de.zuordner.repository;

import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.ByteBuffer;
import java.nio.channels.FileChannel;
import java.nio.file.*;
import java.util.*;

import static java.nio.file.StandardCopyOption.*;

/** Gemeinsame, vom Installationsverzeichnis getrennte Ablage für Projekte und Häuser. */
final class DataFiles<T> {
    static final ObjectMapper JSON = new ObjectMapper()
            .enable(SerializationFeature.INDENT_OUTPUT)
            .enable(DeserializationFeature.FAIL_ON_TRAILING_TOKENS);
    private final Path directory;
    private final Class<T> type;
    private final Map<String, byte[]> saved = new HashMap<>();
    private final List<String> warnings = new ArrayList<>();

    static Path root() {
        String appData = System.getenv("APPDATA");
        if (appData != null && !appData.isBlank()) return Path.of(appData, "ZuORDNER", "data");
        if (System.getProperty("os.name", "").startsWith("Windows")) {
            return Path.of(System.getProperty("user.home"), "AppData", "Roaming", "ZuORDNER", "data");
        }
        return Path.of("data");
    }

    DataFiles(Path directory, Class<T> type) {
        this.directory = directory;
        this.type = type;
    }

    List<String> warnings() {
        return List.copyOf(warnings);
    }

    private Path file(String id) {
        if (id == null || id.isBlank() || id.contains("/") || id.contains("\\") || id.contains(":")) {
            throw new IllegalArgumentException("Ungültige Datei-ID");
        }
        return directory.resolve(id + ".json");
    }

    interface Loader<T> {
        void load(Path path, T value) throws IOException;
    }

    /** Vor Migrationen einmal pro Programmversion den bisherigen Datenstand kopieren. */
    void load(String version, Loader<T> loader) {
        try {
            Files.createDirectories(directory);
            try (var files = Files.newDirectoryStream(directory, "*.json")) {
                for (Path path : files) {
                    String name = path.getFileName().toString();
                    String id = name.substring(0, name.length() - 5);
                    try {
                        byte[] bytes = Files.readAllBytes(path);
                        if (version != null && version.matches("[0-9]+[.][0-9]+[.][0-9]+")) {
                            Path backup = directory.resolveSibling("backups").resolve("v" + version)
                                    .resolve(directory.getFileName()).resolve(name);
                            if (Files.notExists(backup)) {
                                try {
                                    Files.createDirectories(backup.getParent());
                                    writeAtomic(backup, bytes);
                                } catch (IOException e) {
                                    warnings.add("Die Update-Sicherung für " + name + " ist fehlgeschlagen.");
                                }
                            }
                        }
                        var tree = JSON.readTree(bytes);
                        if (tree == null || !id.equals(tree.path("id").asText())) {
                            throw new IOException("Dateiname und ID passen nicht zusammen.");
                        }
                        T value = JSON.treeToValue(tree, type);
                        saved.put(id, bytes);
                        loader.load(path, value);
                    } catch (Exception e) {
                        saved.remove(id);
                        warnings.add(name + " konnte nicht geladen werden. Die Datei bleibt erhalten.");
                        System.err.println("Ladefehler bei " + name + ": " + e.getClass().getSimpleName());
                    }
                }
            }
        } catch (IOException | DirectoryIteratorException e) {
            warnings.add("Der Ordner " + directory.getFileName() + " konnte nicht gelesen werden.");
        }
    }

    /** Controller bearbeiten Objekte direkt. Bei Schreibfehlern den bestätigten Stand zurückholen. */
    T lastSaved(String id) {
        byte[] bytes = saved.get(id);
        if (bytes == null) return null;
        try {
            return JSON.readValue(bytes, type);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private void checkOriginal(Path target, byte[] previous) throws IOException {
        if (previous == null ? !Files.notExists(target) : !Arrays.equals(previous, Files.readAllBytes(target))) {
            throw new IOException("Die Datei wurde außerhalb von ZuORDNER geändert. Bitte neu starten.");
        }
    }

    void save(String id, T value) {
        Path target = file(id);
        try {
            byte[] updated = JSON.writeValueAsBytes(value);
            byte[] previous = saved.get(id);
            checkOriginal(target, previous);
            if (Arrays.equals(updated, previous)) return;
            Path backup = directory.resolve("previous").resolve(target.getFileName());
            if (Files.notExists(backup.getParent())) Files.createDirectory(backup.getParent());
            writeAtomic(backup, previous == null ? updated : previous);
            writeAtomic(target, updated);
            saved.put(id, updated);
        } catch (IOException e) {
            throw new UncheckedIOException("Datei konnte nicht gespeichert werden.", e);
        }
    }

    void delete(String id) {
        Path target = file(id);
        try {
            checkOriginal(target, saved.get(id));
            Files.delete(target);
            saved.remove(id);
        } catch (IOException e) {
            throw new UncheckedIOException("Datei konnte nicht gelöscht werden.", e);
        }
    }

    private static void writeAtomic(Path target, byte[] bytes) throws IOException {
        Path tmp = Files.createTempFile(target.getParent(), "zuordner-", ".tmp");
        try {
            try (FileChannel out = FileChannel.open(tmp, StandardOpenOption.WRITE)) {
                ByteBuffer buffer = ByteBuffer.wrap(bytes);
                while (buffer.hasRemaining()) out.write(buffer);
                out.force(true);
            }
            try {
                Files.move(tmp, target, ATOMIC_MOVE, REPLACE_EXISTING);
            } catch (AtomicMoveNotSupportedException e) {
                Files.move(tmp, target, REPLACE_EXISTING);
            }
        } finally {
            Files.deleteIfExists(tmp);
        }
    }
}
