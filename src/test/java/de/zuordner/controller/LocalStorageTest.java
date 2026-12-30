package de.zuordner.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import de.zuordner.model.*;
import de.zuordner.repository.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class LocalStorageTest {
    @TempDir Path temp;

    @Test
    void updateUndWeitereNeustartsErhaltenDatenUndErsteSicherung() throws Exception {
        Path dir = temp.resolve("projects");
        var old = new ProjectRepository(dir);
        Project p = old.saveProject(new Project("Freizeit", ""));
        var houses = new BuildingTemplateRepository(old, temp.resolve("building-templates"));
        Building house = BuiltInBuildings.seminarhausNeumuehle();
        house.getRooms().get(0).setName("Gartenzimmer");
        houses.saveTemplate(house);
        Path file = dir.resolve(p.getId() + ".json");
        byte[] before = Files.readAllBytes(file);
        var updated = new ProjectRepository(dir, "2.4.0");
        var updatedHouses = new BuildingTemplateRepository(updated, temp.resolve("building-templates"), "2.4.0");
        assertEquals("Gartenzimmer", updatedHouses.getAllTemplates().get(0).getRooms().get(0).getName());
        assertTrue(Files.exists(temp.resolve("backups/v2.4.0/building-templates/" + house.getId() + ".json")));
        Project current = updated.getProjectById(p.getId()).orElseThrow();
        current.setName("Sommer");
        updated.saveProject(current);
        assertArrayEquals(before, Files.readAllBytes(dir.resolve("previous").resolve(file.getFileName())));
        assertEquals("Sommer", new ProjectRepository(dir, "2.4.0").getAllProjects().get(0).getName());
        assertArrayEquals(before, Files.readAllBytes(temp.resolve("backups/v2.4.0/projects").resolve(file.getFileName())));
    }

    @Test
    void schreibfehlerNimmtAenderungZurueckUndLoeschtNichts() throws Exception {
        Path dir = temp.resolve("projects");
        var repo = new ProjectRepository(dir);
        Project p = repo.saveProject(new Project("Stand vor dem Fehler", ""));
        Files.move(dir, temp.resolve("weg"));
        p.setName("Ungespeichert");
        assertThrows(UncheckedIOException.class, () -> repo.saveProject(p));
        assertThrows(UncheckedIOException.class, () -> repo.deleteProject(p.getId()));
        assertEquals("Stand vor dem Fehler", repo.getProjectById(p.getId()).orElseThrow().getName());
        assertThrows(UncheckedIOException.class, () -> repo.saveProject(new Project("Neu", "")));
        assertEquals(1, repo.getAllProjects().size());
        assertFalse(Files.exists(dir));
    }

    @Test
    void beschaedigteUndExternGeaenderteDateienNichtUeberschreiben() throws Exception {
        Path dir = Files.createDirectory(temp.resolve("projects"));
        Path broken = dir.resolve("alt.json");
        Files.writeString(broken, "{");
        var repo = new ProjectRepository(dir);
        assertEquals(1, repo.getLoadWarnings().size());
        Project p = new Project("Ersatz", "");
        p.setId("alt");
        assertThrows(UncheckedIOException.class, () -> repo.saveProject(p));
        assertEquals("{", Files.readString(broken));
        p.setId("../extern");
        assertThrows(IllegalArgumentException.class, () -> repo.saveProject(p));
        assertFalse(Files.exists(temp.resolve("extern.json")));
        p.setId("neu");
        repo.saveProject(p);
        Files.writeString(dir.resolve("neu.json"), "extern");
        assertThrows(UncheckedIOException.class, () -> repo.saveProject(p));
        assertEquals("extern", Files.readString(dir.resolve("neu.json")));
    }

    @Test
    void projektAusHausUndBeideArtenDerUebertragung() throws Exception {
        var repo = new ProjectRepository(temp.resolve("projects"));
        var houses = new BuildingTemplateRepository(repo, temp.resolve("templates"));
        var api = new StorageController(repo, houses);
        var controller = new BuildingTemplateController(houses, repo);
        var source = houses.saveTemplate(BuiltInBuildings.seminarhausNeumuehle());
        var p = controller.createWithHouse(new BuildingTemplateController.NewProject("Freizeit", "", source)).getBody();
        assertNotNull(p);
        assertTrue(p.getPersons().isEmpty());
        assertNotEquals(p.getAllBeds().get(0).getId(), source.getAllBeds().get(0).getId());
        p.getPersons().add(new Person("Privat", "Test", "m", 22, null));
        p.getAllBeds().get(0).setOccupantId("geheim");
        repo.saveProject(p);
        var single = api.export(true).getBody();
        assertNotNull(single);
        assertEquals(1, single.houses().size());
        assertTrue(single.projects().isEmpty());
        ObjectMapper json = new ObjectMapper();
        String contents = json.writeValueAsString(single);
        assertFalse(contents.contains("Privat"));
        assertFalse(contents.contains("geheim"));
        p.getBuildings().get(0).setName("Nur im Projekt");
        repo.saveProject(p);
        assertEquals(2, api.export(true).getBody().houses().size());
        var all = json.readValue(json.writeValueAsBytes(api.export(false).getBody()), StorageController.Backup.class);
        assertTrue(api.restore(all).getStatusCode().is2xxSuccessful());
        assertEquals(2, houses.getAllTemplates().size());
        assertEquals(2, repo.getAllProjects().size());
        assertEquals("Freizeit", repo.getProjectById(p.getId()).orElseThrow().getName());
        var copied = repo.getAllProjects().stream().filter(c -> !c.getId().equals(p.getId())).findFirst().orElseThrow();
        assertEquals("Privat", copied.getPersons().get(0).getLastname());
        assertEquals("Freizeit (Import)", copied.getName());
        assertEquals("Nur im Projekt", copied.getBuildings().get(0).getName());
        var invalid = new StorageController.Backup("ZuORDNER-1", List.of(source), List.of(new Project()));
        assertEquals(400, api.restore(invalid).getStatusCode().value());
        assertEquals(2, houses.getAllTemplates().size());
    }
}
