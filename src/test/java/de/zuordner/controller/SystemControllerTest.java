package de.zuordner.controller;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.jar.JarEntry;
import java.util.jar.JarOutputStream;
import java.util.jar.Manifest;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Prüft den Versionsvergleich, auf dem das automatische Update beruht.
 */
class SystemControllerTest {

    @Test
    void neuereVersionWirdErkannt() {
        assertTrue(SystemController.isNewerVersion("2.2.0", "2.1.0"));
        assertTrue(SystemController.isNewerVersion("2.0.0", "1.1.0"));
        assertTrue(SystemController.isNewerVersion("2.0.1", "2.0.0"));
        assertTrue(SystemController.isNewerVersion("2.1", "2.0.9"));
    }

    @Test
    void updatePrueftDateiUndAngekuendigteVersion(@TempDir Path temp) throws Exception {
        Path file = temp.resolve("ZuORDNER Update.download");
        Manifest manifest = new Manifest();
        var attributes = manifest.getMainAttributes();
        attributes.putValue("Manifest-Version", "1.0");
        attributes.putValue("Implementation-Version", "2.2.0");
        attributes.putValue("Start-Class", "de.zuordner.ZuordnerApplication");
        try (var jar = new JarOutputStream(Files.newOutputStream(file), manifest)) {
            jar.putNextEntry(new JarEntry("BOOT-INF/classes/static/index.html"));
            jar.closeEntry();
        }
        String hash = "ab".repeat(32);
        assertDoesNotThrow(() -> SystemController.validateDownload(file, "2.2.0", hash.toUpperCase(), hash));
        assertThrows(IOException.class, () -> SystemController.validateDownload(file, "2.1.0", hash, hash));
        assertThrows(IOException.class, () -> SystemController.validateDownload(file, "2.2.0", "", hash));
        assertThrows(IOException.class, () -> SystemController.validateDownload(file, "2.2.0", "ff".repeat(32), hash));
        Files.writeString(file, "keine Programmdatei");
        assertThrows(IOException.class, () -> SystemController.validateDownload(file, "2.2.0", hash, hash));
    }

    @Test
    void statusLiefertDieLaufendeVersionOhneNetzzugriff() {
        var status = new SystemController("2.2.0").getUpdateStatus().getBody();
        assertEquals("2.2.0", status.get("currentVersion"));
        assertEquals("IDLE", status.get("step"));
    }

    @Test
    void gleicheOderAeltereVersionIstKeinUpdate() {
        assertFalse(SystemController.isNewerVersion("2.0.0", "2.0.0"));
        assertFalse(SystemController.isNewerVersion("1.1.0", "2.0.0"), "Version 2.0 darf nicht auf 1.1 'aktualisiert' werden");
        assertFalse(SystemController.isNewerVersion("2.0", "2.0.0"));
        assertFalse(SystemController.isNewerVersion("", "2.0.0"));
    }

    @Test
    void versionKommtAusDerKonfiguration() {
        assertEquals("2.0.0", new SystemController("2.0.0").getCurrentVersion());
        // Platzhalter nicht ersetzt (Start ohne Maven) -> Entwicklungsversion
        assertEquals("0.0.0-dev", new SystemController("@project.version@").getCurrentVersion());
    }
}
