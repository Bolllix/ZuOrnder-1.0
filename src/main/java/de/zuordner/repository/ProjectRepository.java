package de.zuordner.repository;

import de.zuordner.model.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Repository;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.LocalDateTime;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

/**
 * ============================================================================
 * ProjectRepository – lädt und speichert alle Projekte
 * ============================================================================
 * Jedes Projekt wird als eigene JSON-Datei gespeichert (JSON = Textformat,
 * das man auch mit einem Editor öffnen kann). Speicherort:
 *   - Windows-Desktop-Version: %APPDATA%\ZuORDNER\data\projects\  (bleibt bei Updates erhalten)
 *   - sonst (z.B. Entwicklung):  data/projects/ im Programmordner
 *
 * Beim Start werden alle Dateien eingelesen und im Arbeitsspeicher gehalten
 * (in der Map {@link #projects}). Jede Änderung wird sofort wieder auf die
 * Festplatte geschrieben.
 *
 * {@code @Repository} ist für Spring Boot ein Hinweis: "Diese Klasse kümmert
 * sich um das Speichern von Daten" – Spring erzeugt automatisch ein Objekt davon.
 */
@Repository
public class ProjectRepository {

    /** Alle Projekte im Arbeitsspeicher: Projekt-ID -> Projekt */
    private final Map<String, Project> projects = new ConcurrentHashMap<>();
    private final DataFiles<Project> files;

    @Autowired
    public ProjectRepository(@Value("${zuordner.version}") String version) {
        this(DataFiles.root().resolve("projects"), version);
    }

    public ProjectRepository(Path storageDir) {
        this(storageDir, null);
    }

    public ProjectRepository(Path storageDir, String version) {
        files = new DataFiles<>(storageDir, Project.class);
        files.load(version, (path, project) -> {
            boolean migrated = ProjectMigration.migrate(project);
            project.getAllBeds(); // Beschädigte Gebäude beim Laden melden, bevor sie die Übersicht blockieren.
            updateAssignmentStatus(project);
            if (LegacySample.isUnchanged(project)) {
                archiveSample(path);
                return;
            }
            if (migrated) {
                Path backup = path.resolveSibling(path.getFileName() + ".v1-backup");
                if (Files.notExists(backup)) Files.copy(path, backup, StandardCopyOption.COPY_ATTRIBUTES);
                files.save(project.getId(), project);
            }
            projects.put(project.getId(), project);
        });
    }

    public List<String> getLoadWarnings() {
        return files.warnings();
    }

    /** Die unveränderte Demo aus der Projektliste nehmen, ohne eine Sicherung zu überschreiben. */
    private static void archiveSample(Path file) {
        Path backup = file.resolveSibling(file.getFileName() + ".muster-backup");
        try {
            if (!Files.exists(backup)) Files.move(file, backup);
        } catch (IOException e) {
            System.err.println("Musterprojekt bleibt als Datei erhalten: " + e.getMessage());
        }
    }

    /** Liefert alle Projekte als Liste. */
    public List<Project> getAllProjects() {
        return new ArrayList<>(projects.values());
    }

    /**
     * Sucht ein Projekt anhand seiner ID. "Optional" ist eine Hülle, die entweder
     * ein Projekt enthält oder leer ist (statt null) – so vergisst man die
     * "nicht gefunden"-Prüfung nicht so leicht.
     */
    public Optional<Project> getProjectById(String id) {
        return Optional.ofNullable(projects.get(id));
    }

    /** Speichert ein Projekt (neu oder geändert) im Arbeitsspeicher UND auf der Festplatte. */
    public synchronized Project saveProject(Project project) {
        if (project.getId() == null || project.getId().trim().isEmpty()) {
            project.setId(UUID.randomUUID().toString());
        }
        String id = project.getId();
        try {
            updateAssignmentStatus(project);
            project.setUpdatedAt(LocalDateTime.now().toString());
            files.save(id, project);
            projects.put(id, project);
            return project;
        } catch (RuntimeException e) {
            projects.computeIfPresent(id, (key, ignored) -> files.lastSaved(key));
            throw e;
        }
    }

    /** Auch verschachtelte Räume, Betten und Bedingungen dürfen sich im alten Plan nicht mitändern. */
    public AssignmentResult.Inputs copyInputs(Project project) {
        return DataFiles.JSON.convertValue(inputsOf(project), AssignmentResult.Inputs.class);
    }

    private AssignmentResult.Inputs inputsOf(Project project) {
        return new AssignmentResult.Inputs(project.getPersons(), project.getBuildings(), project.getRules());
    }

    private void updateAssignmentStatus(Project project) {
        AssignmentResult result = project.getAssignmentResult();
        if (result == null) return;
        if (result.getInputs() == null) {
            // Bei älteren Projektdateien kennen wir nur den Stand beim ersten Laden.
            result.setInputs(copyInputs(project));
            return;
        }
        // Wird eine Änderung rückgängig gemacht, passt der Plan wieder.
        result.setOutdated(!DataFiles.JSON.valueToTree(result.getInputs()).equals(DataFiles.JSON.valueToTree(inputsOf(project))));
    }

    /** Löscht ein Projekt samt Datei. Gibt false zurück, wenn es das Projekt nicht gab. */
    public synchronized boolean deleteProject(String id) {
        if (!projects.containsKey(id)) return false;
        files.delete(id);
        projects.remove(id);
        return true;
    }
}
