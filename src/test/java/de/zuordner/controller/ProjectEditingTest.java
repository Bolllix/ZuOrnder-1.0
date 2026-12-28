package de.zuordner.controller;

import de.zuordner.TestProjects;
import de.zuordner.engine.AssignmentService;
import de.zuordner.engine.RuleEngine;
import de.zuordner.model.*;
import de.zuordner.repository.BuildingTemplateRepository;
import de.zuordner.repository.BuiltInBuildings;
import de.zuordner.repository.ProjectRepository;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.io.ByteArrayInputStream;
import java.nio.file.Path;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.*;

class ProjectEditingTest {
    @TempDir Path temp;
    private ProjectRepository projects;
    private Project project;
    private String id;
    private AssignmentController assignments;
    private PersonController persons;

    @BeforeEach
    void init() {
        projects = new ProjectRepository(temp.resolve("projects"));
        project = TestProjects.legacySample();
        id = "eigenes-projekt";
        project.setId(id);
        projects.saveProject(project);
        assignments = new AssignmentController(new AssignmentService(new RuleEngine()), projects);
        persons = new PersonController(projects);
    }

    private Project reload() {
        return new ProjectRepository(temp.resolve("projects")).getProjectById(id).orElseThrow();
    }

    @Test
    void mehrfacheAuswahlNurVollstaendigUndNurImAktuellenProjektLoeschen() {
        String first = project.getPersons().get(0).getId();
        String second = project.getPersons().get(1).getId();
        assertEquals(400, persons.deletePersons(id, Set.of()).getStatusCode().value());
        assertEquals(409, persons.deletePersons(id, Set.of(first, "fehlt")).getStatusCode().value());
        assertEquals(404, persons.deletePersons("fremd", Set.of(first)).getStatusCode().value());
        assertEquals(22, project.getPersons().size());
        persons.deletePersons(id, Set.of(first, second));
        assertEquals(20, reload().getPersons().size());
        Set<String> all = project.getPersons().stream().map(Person::getId).collect(Collectors.toSet());
        persons.addPerson(id, new Person("Später", "Anna", "weiblich", 19, null));
        persons.deletePersons(id, all);
        assertEquals(1, reload().getPersons().size());
        assertEquals("Anna", project.getPersons().get(0).getFirstname());
        persons.deletePerson(id, project.getPersons().get(0).getId());
        assertTrue(reload().getPersons().isEmpty());
    }

    @Test
    void bisherigerPlanUndExportBleibenNachAenderungenKonsistent() throws Exception {
        AssignmentResult original = assignments.calculateAssignment(id).getBody();
        assertNotNull(original);
        assertFalse(original.isOutdated());
        assertFalse(reload().getAssignmentResult().isOutdated());
        String oldName = project.getBuildings().get(0).getRooms().get(0).getName();
        Person added = new Person("Später", "Tom", "maennlich", 23, null);
        persons.addPerson(id, added);
        assertTrue(project.getAssignmentResult().isOutdated());
        assertEquals(22, original.getInputs().persons().size());
        persons.deletePerson(id, added.getId());
        assertFalse(project.getAssignmentResult().isOutdated());

        var rules = new RuleController(projects);
        rules.setStandardRuleActive(id, StandardRule.COUPLES_TOGETHER, Map.of("active", false));
        assertTrue(original.isOutdated());
        assertTrue(original.getInputs().rules().stream().allMatch(DynamicRule::isActive));
        rules.setStandardRuleActive(id, StandardRule.COUPLES_TOGETHER, Map.of("active", true));
        assertFalse(original.isOutdated());

        Building house = project.getBuildings().get(0);
        Room room = house.getRooms().get(0);
        var buildings = new BuildingController(projects);
        buildings.updateRoom(id, house.getId(), room.getId(), new BuildingController.RoomDetails("Neuer Name", 3, true, false));
        assertTrue(original.isOutdated());
        persons.deletePersons(id, Set.of(project.getPersons().get(0).getId(), project.getPersons().get(1).getId()));
        AssignmentResult stored = reload().getAssignmentResult();
        assertTrue(stored.isOutdated());
        assertNotNull(stored.getCalculatedAt());
        assertEquals(22, stored.getInputs().persons().size());
        assertEquals(oldName, stored.getInputs().buildings().get(0).getRooms().get(0).getName());

        var excel = assignments.exportExcel(id);
        assertTrue(excel.getStatusCode().is2xxSuccessful());
        assertTrue(excel.getHeaders().getContentDisposition().getFilename().contains("VERALTET"));
        try (var workbook = new XSSFWorkbook(new ByteArrayInputStream(excel.getBody()))) {
            assertEquals(22, workbook.getSheet("VERALTET - Teilnehmerliste").getLastRowNum());
            assertEquals(oldName, workbook.getSheet("VERALTET - Zimmerbelegung").getRow(1).getCell(1).getStringCellValue());
        }
        AssignmentResult current = assignments.calculateAssignment(id).getBody();
        assertFalse(current.isOutdated());
        assertEquals(20, current.getInputs().persons().size());
        assertEquals("Neuer Name", current.getInputs().buildings().get(0).getRooms().get(0).getName());
        assertFalse(reload().getAssignmentResult().isOutdated());
    }

    @Test
    void raumBearbeitenBehaeltBettenUndUebertraegtStandort() {
        var controller = new BuildingController(projects);
        Building house = project.getBuildings().get(0);
        Room room = house.getRooms().get(0);
        String bedId = room.getBeds().get(0).getId();
        var change = new BuildingController.RoomDetails("  Wald  ", 2, false, true);
        assertEquals(404, controller.updateRoom(id, house.getId(), "unbekannt", change).getStatusCode().value());
        for (var invalid : new BuildingController.RoomDetails[]{
                new BuildingController.RoomDetails("  ", 2, false, true),
                new BuildingController.RoomDetails("Wald", 2, true, true)}) {
            assertEquals(400, controller.updateRoom(id, house.getId(), room.getId(), invalid).getStatusCode().value());
        }
        controller.updateRoom(id, house.getId(), room.getId(), change);
        Room saved = reload().getBuildings().get(0).getRooms().get(0);
        assertTrue(saved.isBoysRoom());
        assertFalse(saved.isGirlsRoom());
        assertEquals("Wald", saved.getName());
        assertEquals(bedId, saved.getBeds().get(0).getId());
        assertEquals(2, saved.getBeds().size());
        for (Bed bed : saved.getBeds()) {
            assertEquals(2, bed.getFloor());
            assertEquals("Wald", bed.getRoomName());
            assertEquals(house.getName(), bed.getBuildingName());
        }
    }

    @Test
    void vorlageBleibtUnabhaengigVonProjektUndMitgeliefertemOriginal() {
        Path dir = temp.resolve("templates");
        var templates = new BuildingTemplateRepository(projects, dir);
        var controller = new BuildingTemplateController(templates, projects);
        Building copy = templates.cloneBuilding(BuiltInBuildings.seminarhausNeumuehle());
        controller.saveBuildingTemplate(copy);
        controller.importBuildingToProject(id, copy);
        Room edited = copy.getRooms().get(0);
        edited.setName("Sonne");
        edited.setFloor(7);
        edited.setGirlsRoom(true);
        controller.saveBuildingTemplate(copy);
        var saved = new BuildingTemplateRepository(projects, dir).getAllTemplates();
        assertEquals(1, saved.size());
        assertEquals("Sonne", saved.get(0).getAllBeds().get(0).getRoomName());
        assertEquals(7, saved.get(0).getAllBeds().get(0).getFloor());
        assertTrue(saved.get(0).getRooms().get(0).isGirlsRoom());
        assertEquals(45, saved.get(0).getAllBeds().size());
        assertEquals("Zimmer 1 (2-Bett)", project.getBuildings().get(2).getRooms().get(0).getName());
        assertEquals("Zimmer 1 (2-Bett)", BuiltInBuildings.seminarhausNeumuehle().getRooms().get(0).getName());
    }
}
