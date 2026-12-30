package de.zuordner.controller;

import de.zuordner.model.Building;
import de.zuordner.model.Project;
import de.zuordner.model.Room;
import de.zuordner.repository.BuildingTemplateRepository;
import de.zuordner.repository.ProjectRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/**
 * ============================================================================
 * BuildingTemplateController – Gebäude-Vorlagen (wiederverwendbare Gebäude)
 * ============================================================================
 * Hat man ein Gebäude einmal mit allen Räumen und Betten angelegt, kann man es
 * als Vorlage speichern und in anderen Projekten wiederverwenden – oder ein
 * Gebäude direkt aus einem anderen Projekt kopieren.
 */
@RestController
public class BuildingTemplateController {

    private final BuildingTemplateRepository buildingTemplateRepository;
    private final ProjectRepository projectRepository;

    public BuildingTemplateController(BuildingTemplateRepository buildingTemplateRepository, ProjectRepository projectRepository) {
        this.buildingTemplateRepository = buildingTemplateRepository;
        this.projectRepository = projectRepository;
    }

    /**
     * Liefert alle verfügbaren Gebäude-Vorlagen sowie Gebäude aus anderen Projekten.
     */
    @GetMapping("/api/building-templates")
    public ResponseEntity<List<Map<String, Object>>> getAvailableBuildings() {
        return ResponseEntity.ok(buildingTemplateRepository.getAllAvailableBuildingsWithSource());
    }

    public record NewProject(String name, String description, Building building) {}

    /** Ein einzelner Speichervorgang, auch wenn ein Haus aus einem alten Projekt stammt. */
    @PostMapping("/api/projects/from-building")
    public ResponseEntity<Project> createWithHouse(@RequestBody NewProject request) {
        if (request.name() == null || request.name().isBlank()
                || request.building() == null || !validate(request.building())) {
            return ResponseEntity.badRequest().build();
        }
        Project project = new Project(request.name().strip(), request.description());
        project.getBuildings().add(buildingTemplateRepository.cloneBuilding(request.building()));
        return ResponseEntity.ok(projectRepository.saveProject(project));
    }

    /**
     * Speichert ein Gebäude als dauerhafte Vorlage in die Bibliothek.
     */
    @PostMapping("/api/building-templates")
    public ResponseEntity<Building> saveBuildingTemplate(@RequestBody Building building) {
        if (!validate(building)) return ResponseEntity.badRequest().build();
        return ResponseEntity.ok(buildingTemplateRepository.saveTemplate(building));
    }

    /** Die Kopie erhält für Gebäude, Zimmer und Betten eigene IDs. */
    @PostMapping("/api/building-templates/copy")
    public ResponseEntity<Building> copyBuildingTemplate(@RequestBody Building building) {
        if (!validate(building)) return ResponseEntity.badRequest().build();
        return ResponseEntity.ok(buildingTemplateRepository.saveTemplate(buildingTemplateRepository.cloneBuilding(building)));
    }

    static boolean validate(Building building) {
        if (building == null || building.getName() == null || building.getName().isBlank() || building.getRooms() == null) return false;
        for (Room room : building.getRooms()) {
            if (room == null || !Room.validBeds(room.getBeds()) || room.getName() == null
                    || room.getName().isBlank() || (room.isGirlsRoom() && room.isBoysRoom())) return false;
            room.setName(room.getName().strip());
        }
        // setName übernimmt den vollständigen Standort der Zimmer in ihre Betten.
        building.setName(building.getName().strip());
        return true;
    }

    /**
     * Löscht eine Gebäude-Vorlage aus der Bibliothek.
     */
    @DeleteMapping("/api/building-templates/{templateId}")
    public ResponseEntity<Void> deleteBuildingTemplate(@PathVariable String templateId) {
        boolean deleted = buildingTemplateRepository.deleteTemplate(templateId);
        if (deleted) {
            return ResponseEntity.ok().build();
        }
        return ResponseEntity.notFound().build();
    }

    /**
     * Importiert ein Gebäude (aus Vorlage oder aus einem anderen Projekt) in ein Zielprojekt.
     */
    @PostMapping("/api/projects/{projectId}/buildings/import-template")
    public ResponseEntity<Project> importBuildingToProject(
            @PathVariable String projectId,
            @RequestBody Building sourceBuilding) {
        return projectRepository.getProjectById(projectId)
                .map(project -> {
                    // Erstelle eine saubere Kopie mit frischen IDs
                    Building cloned = buildingTemplateRepository.cloneBuilding(sourceBuilding);
                    project.getBuildings().add(cloned);
                    Project saved = projectRepository.saveProject(project);
                    return ResponseEntity.ok(saved);
                })
                .orElse(ResponseEntity.notFound().build());
    }
}
