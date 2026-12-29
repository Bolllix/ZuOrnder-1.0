package de.zuordner.controller;

import de.zuordner.engine.AssignmentService;
import de.zuordner.engine.RuleEngine;
import de.zuordner.model.*;
import de.zuordner.repository.BuildingTemplateRepository;
import de.zuordner.repository.BuiltInBuildings;
import de.zuordner.repository.ProjectRepository;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.io.ByteArrayInputStream;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class BedAndTemplateTest {
    @TempDir Path temp;

    private Bed mattress() {
        return new Bed("Reserve", BedType.FLOOR_MATTRESS, "", 0, "");
    }

    private BuildingTemplateRepository library(ProjectRepository projects) {
        return new BuildingTemplateRepository(projects, temp.resolve("templates"));
    }

    @Test
    void basisvorlageBleibtLokalBisZumZuruecksetzen() {
        var projects = new ProjectRepository(temp.resolve("projects"));
        var repo = library(projects);
        var templates = new BuildingTemplateController(repo, projects);
        Project earlier = projects.saveProject(new Project("Freizeit", ""));
        Building base = BuiltInBuildings.seminarhausNeumuehle();
        templates.importBuildingToProject(earlier.getId(), base);
        base.setName("Meine Neumühle");
        Room room = base.getRooms().get(0);
        room.setName("Wolkenzimmer");
        room.addBed(mattress());
        assertTrue(templates.saveBuildingTemplate(base).getStatusCode().is2xxSuccessful());

        var afterUpdate = library(projects);
        var entries = afterUpdate.getAllAvailableBuildingsWithSource();
        assertEquals(2, entries.size());
        var originalEntry = entries.get(0);
        assertEquals(true, originalEntry.get("customized"));
        assertEquals("BUILT_IN", originalEntry.get("kind"));
        Building saved = (Building) originalEntry.get("building");
        assertEquals(46, saved.getAllBeds().size());
        assertEquals("Wolkenzimmer", saved.getAllBeds().get(2).getRoomName());
        assertEquals(BedType.FLOOR_MATTRESS, saved.getAllBeds().get(2).getBedType());
        assertEquals(45, earlier.getAllBeds().size());
        Building copy = new BuildingTemplateController(afterUpdate, projects).copyBuildingTemplate(saved).getBody();
        assertNotNull(copy);
        assertNotEquals(saved.getId(), copy.getId());
        assertNotEquals(saved.getRooms().get(0).getId(), copy.getRooms().get(0).getId());
        assertNotEquals(saved.getAllBeds().get(2).getId(), copy.getAllBeds().get(2).getId());

        assertTrue(afterUpdate.deleteTemplate(BuiltInBuildings.NEUMUEHLE_ID));
        entries = library(projects).getAllAvailableBuildingsWithSource();
        assertEquals(3, entries.size());
        assertEquals(false, entries.get(0).get("customized"));
        assertEquals(45, entries.get(0).get("bedCount"));
        assertEquals(46, entries.get(1).get("bedCount"));
        assertEquals(45, entries.get(2).get("bedCount"));
    }

    @Test
    void speicherfehlerZeigtKeinenFalschenErfolg() throws Exception {
        var repo = library(new ProjectRepository(temp.resolve("projects")));
        Files.move(temp.resolve("templates"), temp.resolve("andere"));
        assertThrows(UncheckedIOException.class, () -> repo.saveTemplate(BuiltInBuildings.seminarhausNeumuehle()));
        assertTrue(repo.getAllTemplates().isEmpty());
    }

    @Test
    void bettenImZimmerAendernUndImExcelFiltern() throws Exception {
        var projects = new ProjectRepository(temp.resolve("projects"));
        Project project = new Project("Freizeit", "");
        Building house = new Building("Gartenhaus");
        Room room = new Room("Garten", 0, false, house.getName());
        room.addSingleBed("Fenster");
        house.getRooms().add(room);
        project.getBuildings().add(house);
        project.getPersons().add(new Person("Test", "Anna", "w", 22, null));
        projects.saveProject(project);
        var assignments = new AssignmentController(new AssignmentService(new RuleEngine()), projects);
        assignments.calculateAssignment(project.getId());
        var buildings = new BuildingController(projects);

        Bed first = mattress();
        first.setId(room.getBeds().get(0).getId());
        var invalid = new BuildingController.RoomDetails("Sonne", 1, false, false, List.of(first, first));
        assertEquals(400, buildings.updateRoom(project.getId(), house.getId(), room.getId(), invalid).getStatusCode().value());
        assertEquals("Garten", room.getName());
        var change = new BuildingController.RoomDetails("Sonne", 1, false, false, List.of(first));
        buildings.updateRoom(project.getId(), house.getId(), room.getId(), change);
        assertTrue(project.getAssignmentResult().isOutdated());
        assertEquals(BedType.SINGLE, project.getAssignmentResult().getInputs().buildings().get(0).getAllBeds().get(0).getBedType());
        var stored = new ProjectRepository(temp.resolve("projects")).getProjectById(project.getId()).orElseThrow();
        assertEquals("Sonne", stored.getAllBeds().get(0).getRoomName());
        assertEquals(BedType.FLOOR_MATTRESS, stored.getAllBeds().get(0).getBedType());
        assertEquals(1, assignments.calculateAssignment(project.getId()).getBody().getAssignments().size());
        try (var workbook = new XSSFWorkbook(new ByteArrayInputStream(assignments.exportExcel(project.getId()).getBody()))) {
            for (int i = 0; i < 2; i++) {
                var sheet = workbook.getSheetAt(i);
                assertTrue(sheet.getCTWorksheet().isSetAutoFilter());
                assertEquals("Bettart", sheet.getRow(0).getCell(10-i).getStringCellValue());
                assertEquals("Bodenmatratze", sheet.getRow(1).getCell(10-i).getStringCellValue());
            }
        }
        buildings.updateRoom(project.getId(), house.getId(), room.getId(),
                new BuildingController.RoomDetails("Sonne", 1, false, false, new ArrayList<>()));
        assertTrue(project.getAllBeds().isEmpty());
    }

    @Test
    void verbotGreiftNurFuerDieAusgewaehlteBettart() {
        RuleEngine engine = new RuleEngine();
        Person person = new Person("Test", "Anna", "w", 22, null);
        Room room = new Room("Test", 0, false, "Haus");
        for (BedType target : BedType.values()) {
            var rule = new DynamicRule("Bettart", "", RuleType.HARD, TargetScope.BED_PERSON, RuleAction.FORBID, -999999);
            rule.addCondition(new Condition("bed.bedType", Operator.EQUALS, target.name()));
            for (BedType type : BedType.values()) {
                Bed bed = new Bed("Test", type, "Test", 0, "Haus");
                assertEquals(type == target, engine.evaluatePersonBedPair(person, bed, room, List.of(rule)).isForbidden());
            }
        }
    }
}
