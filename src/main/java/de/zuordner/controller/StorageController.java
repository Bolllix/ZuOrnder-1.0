package de.zuordner.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import de.zuordner.model.*;
import de.zuordner.repository.BuildingTemplateRepository;
import de.zuordner.repository.ProjectMigration;
import de.zuordner.repository.ProjectRepository;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.*;
import java.util.stream.Stream;

@RestController
@RequestMapping("/api/storage")
public class StorageController {
    private static final String FORMAT = "ZuORDNER-1";
    private final ProjectRepository projects;
    private final BuildingTemplateRepository houses;
    private final ObjectMapper json = new ObjectMapper();

    public StorageController(ProjectRepository projects, BuildingTemplateRepository houses) {
        this.projects = projects;
        this.houses = houses;
    }

    @GetMapping
    public Map<String, Object> status() {
        var warnings = Stream.concat(projects.getLoadWarnings().stream(), houses.getLoadWarnings().stream()).toList();
        return Map.of("desktop", SystemController.isDesktopMode(), "warnings", warnings);
    }

    public record Backup(String format, List<Building> houses, List<Project> projects) {}
    public record Counts(int houses, int projects) {}

    @GetMapping("/export")
    public ResponseEntity<Backup> export(@RequestParam boolean housesOnly) {
        Backup backup = housesOnly
                ? new Backup(FORMAT, houseCopies(), List.of())
                : new Backup(FORMAT, houses.getAllTemplates(), projects.getAllProjects());
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(backup);
    }

    /** Auch Häuser erfassen, die bisher ausschließlich in einem Projekt vorkommen.
     * Keine Teilnehmer, Belegungen, Projektbezeichnungen oder Belegungs-IDs mitnehmen. */
    private List<Building> houseCopies() {
        Map<JsonNode, Building> distinct = new LinkedHashMap<>();
        for (var entry : houses.getAllAvailableBuildingsWithSource()) {
            if ("BUILT_IN".equals(entry.get("kind")) && !Boolean.TRUE.equals(entry.get("customized"))) continue;
            Building copy = houses.cloneBuilding((Building) entry.get("building"));
            ObjectNode key = json.valueToTree(copy);
            key.remove("id");
            for (var room : key.path("rooms")) {
                ((ObjectNode) room).remove("id");
                for (var bed : room.path("beds")) ((ObjectNode) bed).remove("id");
            }
            distinct.putIfAbsent(key, copy);
        }
        return new ArrayList<>(distinct.values());
    }

    /** Erst die gesamte Datei prüfen. IDs aus der Datei bestimmen niemals einen Zielpfad.
     * Innerhalb von Projekten bleiben die Verweise des Belegungsplans erhalten. */
    @PostMapping("/import")
    public synchronized ResponseEntity<Counts> restore(@RequestBody Backup backup) {
        if (!FORMAT.equals(backup.format()) || backup.houses() == null || backup.projects() == null
                || (backup.houses().isEmpty() && backup.projects().isEmpty())
                || !backup.houses().stream().allMatch(BuildingTemplateController::validate)
                || !backup.projects().stream().allMatch(this::validProject)) {
            return ResponseEntity.badRequest().build();
        }
        Set<String> houseNames = new HashSet<>();
        houses.getAllTemplates().forEach(h -> houseNames.add(h.getName()));
        Set<String> projectNames = new HashSet<>();
        projects.getAllProjects().forEach(p -> projectNames.add(p.getName()));
        for (Building source : backup.houses()) {
            Building copy = houses.cloneBuilding(source);
            copy.setName(uniqueName(copy.getName(), houseNames));
            houses.saveTemplate(copy);
        }
        for (Project p : backup.projects()) {
            p.setId(UUID.randomUUID().toString());
            p.setName(uniqueName(p.getName(), projectNames));
            ProjectMigration.migrate(p);
            projects.saveProject(p);
        }
        return ResponseEntity.ok(new Counts(backup.houses().size(), backup.projects().size()));
    }

    private boolean validProject(Project p) {
        if (p == null || p.getName() == null || p.getName().isBlank() || p.getBuildings() == null
                || p.getPersons() == null || p.getRules() == null) return false;
        return p.getBuildings().stream().allMatch(BuildingTemplateController::validate)
                && p.getPersons().stream().allMatch(Objects::nonNull)
                && p.getRules().stream().allMatch(Objects::nonNull);
    }

    private static String uniqueName(String name, Set<String> names) {
        String result = name;
        for (int i = 1; !names.add(result); i++) {
            result = name + (i == 1 ? " (Import)" : " (Import " + i + ")");
        }
        return result;
    }
}
