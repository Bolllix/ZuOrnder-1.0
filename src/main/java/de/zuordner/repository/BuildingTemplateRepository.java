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
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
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

    /**
     * Sammelt alle verfügbaren Gebäude: mitgelieferte Vorlagen, selbst gespeicherte
     * Vorlagen PLUS alle Gebäude aus allen bisherigen Projekten!
     * Das Feld "source" sagt dem Frontend, woher ein Gebäude kommt. Nur Einträge
     * aus der "Bibliothek" bekommen dort einen Löschen-Knopf.
     */
    public List<Map<String, Object>> getAllAvailableBuildingsWithSource() {
        List<Map<String, Object>> result = new ArrayList<>();

        for (Building building : BuiltInBuildings.all()) {
            result.add(templateEntry(building, "Mitgelieferte Vorlage", false));
        }
        for (Building building : templates.values()) {
            result.add(templateEntry(building, "Bibliothek / Vorlage", true));
        }
        for (Project project : projectRepository.getAllProjects()) {
            if (project.getBuildings() == null) continue;
            for (Building building : project.getBuildings()) {
                if (LegacySample.isOriginalBuilding(project, building)) continue;
                result.add(templateEntry(building, "Projekt: " + project.getName(), false));
            }
        }
        return result;
    }

    /** Nur eigene Vorlagen lassen sich direkt ändern. Die übrigen Einträge sind Kopiervorlagen. */
    private Map<String, Object> templateEntry(Building building, String source, boolean editable) {
        Map<String, Object> item = new HashMap<>();
        item.put("id", building.getId());
        item.put("name", building.getName());
        item.put("source", source);
        item.put("editable", editable);
        item.put("roomCount", building.getRooms().size());
        item.put("bedCount", building.getAllBeds().size());
        item.put("building", building);
        return item;
    }

    /** Speichert ein Gebäude als Vorlage (Arbeitsspeicher + Datei). */
    public Building saveTemplate(Building building) {
        if (building.getId() == null || building.getId().trim().isEmpty()) {
            building.setId(UUID.randomUUID().toString());
        }
        templates.put(building.getId(), building);
        saveTemplateToDisk(building);
        return building;
    }

    /** Löscht eine Vorlage. Gibt false zurück, wenn es sie nicht gab. */
    public boolean deleteTemplate(String id) {
        Building removed = templates.remove(id);
        if (removed != null) {
            try {
                Path filePath = storageDir.resolve(id + ".json");
                Files.deleteIfExists(filePath);
            } catch (Exception e) {
                e.printStackTrace();
            }
            return true;
        }
        return false;
    }

    private void saveTemplateToDisk(Building building) {
        try {
            Path filePath = storageDir.resolve(building.getId() + ".json");
            objectMapper.writeValue(filePath.toFile(), building);
        } catch (Exception e) {
            e.printStackTrace();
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
