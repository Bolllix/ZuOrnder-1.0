package de.zuordner.repository;

import de.zuordner.model.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Repository;

import java.nio.file.Path;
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
    private final DataFiles<Building> files;
    private final ProjectRepository projectRepository;

    @Autowired
    public BuildingTemplateRepository(ProjectRepository projects, @Value("${zuordner.version}") String version) {
        this(projects, DataFiles.root().resolve("building-templates"), version);
    }

    public BuildingTemplateRepository(ProjectRepository projects, Path directory) {
        this(projects, directory, null);
    }

    public BuildingTemplateRepository(ProjectRepository projects, Path directory, String version) {
        projectRepository = projects;
        files = new DataFiles<>(directory, Building.class);
        files.load(version, (path, building) -> {
            building.getAllBeds(); // Auch beschädigte Zimmer bereits beim Laden erkennen.
            templates.put(building.getId(), building);
        });
    }

    public List<String> getLoadWarnings() {
        return files.warnings();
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
        String id = building.getId();
        try {
            files.save(id, building);
            templates.put(id, building);
            return building;
        } catch (RuntimeException e) {
            templates.computeIfPresent(id, (key, ignored) -> files.lastSaved(key));
            throw e;
        }
    }

    /** Bei einer Basisvorlage wird nur die lokale Anpassung entfernt. */
    public synchronized boolean deleteTemplate(String id) {
        if (!templates.containsKey(id)) return false;
        files.delete(id);
        templates.remove(id);
        return true;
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
