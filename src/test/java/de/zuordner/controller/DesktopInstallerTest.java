package de.zuordner.controller;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.concurrent.TimeUnit;
import java.util.jar.JarEntry;
import java.util.jar.JarOutputStream;
import java.util.jar.Manifest;

import static org.junit.jupiter.api.Assertions.*;

class DesktopInstallerTest {
    @Test
    void austauschNachBeendenUndRueckkehrBeiStartfehler(@TempDir Path temp) throws Exception {
        Path dir = Files.createDirectory(temp.resolve("Test Süd & West"));
        Path app = dir.resolve("programm.jar");
        Path update = dir.resolve("neu.download");
        writeApp(app, "alt");
        writeApp(update, "neu");
        byte[] original = Files.readAllBytes(app);

        // Der erste Prozess muss wirklich enden, bevor die JAR ausgetauscht werden darf.
        String java = ProcessHandle.current().info().command().orElseThrow();
        Process parent = new ProcessBuilder(java, "-jar", app.toString(), "update")
                .directory(dir.toFile()).redirectErrorStream(true)
                .redirectOutput(dir.resolve("test.log").toFile()).start();
        assertTrue(parent.waitFor(20, TimeUnit.SECONDS));
        assertEquals(0, parent.exitValue(), () -> "Startfehler in " + dir.resolve("test.log"));

        Path starts = dir.resolve("starts.txt");
        for (int i = 0; i < 200; i++) {
            if (Files.exists(starts) && Files.readString(starts).equals("neualt")) break;
            Thread.sleep(100);
        }
        assertEquals("neualt", Files.readString(starts));
        assertArrayEquals(original, Files.readAllBytes(app));
        assertFalse(Files.exists(update));
    }

    private static void writeApp(Path file, String version) throws IOException {
        Manifest manifest = new Manifest();
        manifest.getMainAttributes().putValue("Manifest-Version", "1.0");
        manifest.getMainAttributes().putValue("Main-Class", UpdateTestApp.class.getName());
        manifest.getMainAttributes().putValue("Implementation-Version", version);
        try (var jar = new JarOutputStream(Files.newOutputStream(file), manifest)) {
            for (Class<?> type : new Class<?>[] {UpdateTestApp.class, DesktopInstaller.class}) {
                jar.putNextEntry(new JarEntry(type.getName().replace('.', '/') + ".class"));
                try (var in = type.getResourceAsStream(type.getSimpleName() + ".class")) {
                    assertNotNull(in);
                    in.transferTo(jar);
                }
                jar.closeEntry();
            }
        }
    }
}

/** Miniatur-App ohne Spring. Die neue Version beendet sich absichtlich sofort. */
class UpdateTestApp {
    public static void main(String[] args) throws Exception {
        if (args.length > 0) {
            DesktopInstaller.launch(Path.of("programm.jar").toAbsolutePath(), Path.of("neu.download").toAbsolutePath());
        } else {
            Files.writeString(Path.of("starts.txt"), UpdateTestApp.class.getPackage().getImplementationVersion(),
                    java.nio.file.StandardOpenOption.CREATE, java.nio.file.StandardOpenOption.APPEND);
        }
    }
}
