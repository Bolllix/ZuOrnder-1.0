package de.zuordner.repository;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import de.zuordner.model.Bed;
import de.zuordner.model.Building;
import de.zuordner.model.Project;
import de.zuordner.model.Room;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Repository;

import java.io.File;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.AtomicMoveNotSupportedException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

/**
 * ============================================================================
 * BuildingTemplateRepository – speichert Gebäude-Vorlagen
 * ============================================================================
 * Vorlagen liegen (wie die Projekte) als JSON-Dateien im Ordner
 * %APPDATA%\ZuORDNER\data\building-templates (bzw. data/building-templates).
 * Zusätzlich können Gebäude aus allen vorhandenen Projekten als Vorlage
 * verwendet werden.
 */
@Repository
public class BuildingTemplateRepository {

    private final Map<String, Building> templates = new ConcurrentHashMap<>();
    private final ObjectMapper objectMapper;
    private final Path storageDir;
    private final ProjectRepository projectRepository;

    /**
     * Wird von Spring Boot benutzt ({@code @Autowired} = "diesen Konstruktor nehmen",
     * nötig, weil es zwei Konstruktoren gibt). Speicherort wie bei den Projekten:
     * %APPDATA%\ZuORDNER\data\building-templates bzw. data/building-templates.
     */
    @Autowired
    public BuildingTemplateRepository(ProjectRepository projectRepository) {
        this(projectRepository, defaultStorageDir());
    }

    /** Speicherort selbst festlegen – für automatische Tests mit temporärem Ordner. */
    public BuildingTemplateRepository(ProjectRepository projectRepository, Path storageDir) {
        this.projectRepository = projectRepository;
        this.objectMapper = new ObjectMapper().enable(SerializationFeature.INDENT_OUTPUT);
        this.storageDir = storageDir;

        initStorage();
        loadTemplatesFromDisk();
    }

    private static Path defaultStorageDir() {
        String appData = System.getenv("APPDATA");
        if (appData != null && !appData.trim().isEmpty()) {
            return Paths.get(appData, "ZuORDNER", "data", "building-templates");
        }
        return Paths.get("data", "building-templates");
    }

    private void initStorage() {
        try {
            if (!Files.exists(storageDir)) {
                Files.createDirectories(storageDir);
            }
        } catch (Exception e) {
            e.printStackTrace();
        }
    }

    private void loadTemplatesFromDisk() {
        try {
            File dir = storageDir.toFile();
            if (dir.exists() && dir.isDirectory()) {
                File[] files = dir.listFiles((d, name) -> name.endsWith(".json"));
                if (files != null) {
                    for (File f : files) {
                        try {
                            Building template = objectMapper.readValue(f, Building.class);
                            if (template != null && template.getId() != null) {
                                templates.put(template.getId(), template);
                            }
                        } catch (Exception e) {
                            System.err.println("Fehler beim Laden der Gebäude-Vorlage " + f.getName() + ": " + e.getMessage());
                        }
                    }
                }
            }
        } catch (Exception e) {
            e.printStackTrace();
        }
    }

    /** Alle gespeicherten Vorlagen (ohne die Gebäude aus Projekten). */
    public List<Building> getAllTemplates() {
        return new ArrayList<>(templates.values());
    }

    /** Lokale Änderungen haben über die feste Vorlagen-ID auch nach einem Update Vorrang. */
    public List<Map<String, Object>> getAllAvailableBuildingsWithSource() {
        List<Map<String, Object>> result = new ArrayList<>();
        Set<String> builtInIds = new HashSet<>();
        for (Building building : BuiltInBuildings.all()) {
            builtInIds.add(building.getId());
            Building local = templates.get(building.getId());
            var entry = templateEntry(local == null ? building : local, "Mitgelieferte Vorlage", "BUILT_IN");
            entry.put("customized", local != null);
            result.add(entry);
        }
        for (Building building : templates.values()) {
            if (!builtInIds.contains(building.getId())) {
                result.add(templateEntry(building, "Bibliothek / Vorlage", "PERSONAL"));
            }
        }
        for (Project project : projectRepository.getAllProjects()) {
            if (project.getBuildings() == null) continue;
            for (Building building : project.getBuildings()) {
                if (LegacySample.isOriginalBuilding(project, building)) continue;
                var entry = templateEntry(building, "Projekt: " + project.getName(), "PROJECT");
                entry.put("projectId", project.getId());
                result.add(entry);
            }
        }
        return result;
    }

    private Map<String, Object> templateEntry(Building building, String source, String kind) {
        Map<String, Object> item = new HashMap<>();
        item.put("id", building.getId());
        item.put("name", building.getName());
        item.put("source", source);
        item.put("kind", kind);
        item.put("editable", !"PROJECT".equals(kind));
        item.put("roomCount", building.getRooms().size());
        item.put("bedCount", building.getAllBeds().size());
        item.put("building", building);
        return item;
    }

    /** Speichert ein Gebäude als Vorlage (Arbeitsspeicher + Datei). */
    public synchronized Building saveTemplate(Building building) {
        if (building.getId() == null || building.getId().trim().isEmpty()) {
            building.setId(UUID.randomUUID().toString());
        }
        saveTemplateToDisk(building);
        templates.put(building.getId(), building);
        return building;
    }

    /** Bei einer Basisvorlage wird nur die lokale Anpassung entfernt. */
    public synchronized boolean deleteTemplate(String id) {
        if (!templates.containsKey(id)) return false;
        try {
            Files.deleteIfExists(templatePath(id));
            templates.remove(id);
            return true;
        } catch (IOException e) {
            throw new UncheckedIOException("Vorlage konnte nicht entfernt werden.", e);
        }
    }

    private Path templatePath(String id) {
        if (id.contains("/") || id.contains("\\") || id.contains(":")) throw new IllegalArgumentException("Ungültige Vorlagen-ID");
        return storageDir.resolve(id + ".json");
    }

    private void saveTemplateToDisk(Building building) {
        Path target = templatePath(building.getId());
        try {
            Path temp = Files.createTempFile(storageDir, "vorlage-", ".tmp");
            try {
                objectMapper.writeValue(temp.toFile(), building);
                try {
                    Files.move(temp, target, StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
                } catch (AtomicMoveNotSupportedException e) {
                    Files.move(temp, target, StandardCopyOption.REPLACE_EXISTING);
                }
            } finally {
                Files.deleteIfExists(temp);
            }
        } catch (IOException e) {
            throw new UncheckedIOException("Vorlage konnte nicht gespeichert werden.", e);
        }
    }

    /**
     * Erstellt eine saubere Tiefenkopie eines Gebäudes mit neuen UUIDs für Betten und Räume.
     * "Tiefenkopie" heißt: Auch Räume und Betten werden neu erzeugt. Sonst würden
     * zwei Projekte dieselben Räume/Betten-Objekte (mit denselben IDs) teilen.
     */
    public Building cloneBuilding(Building source) {
        Building copy = new Building(source.getName());
        if (source.getRooms() != null) {
            for (Room r : source.getRooms()) {
                Room rCopy = new Room(r.getName(), r.getFloor(), r.isGirlsRoom(), copy.getName());
                rCopy.setBoysRoom(r.isBoysRoom());
                if (r.getCustomAttributes() != null) rCopy.setCustomAttributes(new HashMap<>(r.getCustomAttributes()));
                if (r.getBeds() != null) {
                    for (Bed b : r.getBeds()) {
                        Bed bCopy = new Bed(b.getName(), b.getBedType(), rCopy.getName(), rCopy.getFloor(), copy.getName());
                        if (b.getCustomAttributes() != null) bCopy.setCustomAttributes(new HashMap<>(b.getCustomAttributes()));
                        rCopy.getBeds().add(bCopy);
                    }
                }
                copy.getRooms().add(rCopy);
            }
        }
        return copy;
    }
}
