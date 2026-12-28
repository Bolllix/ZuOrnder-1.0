package de.zuordner;

import com.fasterxml.jackson.databind.ObjectMapper;
import de.zuordner.engine.AssignmentService;
import de.zuordner.engine.RuleEngine;
import de.zuordner.model.*;
import de.zuordner.repository.BuildingTemplateRepository;
import de.zuordner.repository.ProjectRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

class LegacySampleTest {
    @TempDir Path temp;

    private Path write(Project project) throws IOException {
        Path file = temp.resolve(project.getId() + ".json");
        new ObjectMapper().writeValue(file.toFile(), project);
        return file;
    }

    private BuildingTemplateRepository templates(ProjectRepository projects) {
        return new BuildingTemplateRepository(projects, temp.resolve("templates"));
    }

    @Test
    void alteInstallationArchiviertNurDasUnveraenderteMuster() throws IOException {
        Project sample = TestProjects.legacySample();
        sample.getPersons().forEach(p -> p.setId(UUID.randomUUID().toString()));
        sample.setUpdatedAt("2026-12-01");
        Path file = write(sample);
        byte[] before = Files.readAllBytes(file);

        Project own = TestProjects.legacySample();
        own.setId("eigenes-projekt");
        Path ownFile = write(own);
        byte[] saved = Files.readAllBytes(ownFile);
        var projects = new ProjectRepository(temp);
        assertEquals(1, projects.getAllProjects().size());
        assertTrue(projects.getProjectById(own.getId()).isPresent());
        assertArrayEquals(saved, Files.readAllBytes(ownFile));
        assertEquals(3, templates(projects).getAllAvailableBuildingsWithSource().size());

        Path backup = temp.resolve("sample-project-01.json.muster-backup");
        assertArrayEquals(before, Files.readAllBytes(backup));
        assertFalse(Files.exists(file));
        assertTrue(projects.deleteProject(own.getId()));
        assertTrue(new ProjectRepository(temp).getAllProjects().isEmpty());
        write(TestProjects.legacySample());
        assertTrue(new ProjectRepository(temp).getAllProjects().isEmpty());
        assertArrayEquals(before, Files.readAllBytes(backup));
    }

    @Test
    void bearbeitetesMusterUndEigeneVorlagenBleibenErhalten() throws IOException {
        Project sample = TestProjects.legacySample();
        sample.getPersons().get(0).setFirstname("Selbst eingetragen");
        Path file = write(sample);
        var projects = new ProjectRepository(temp);
        assertEquals("Selbst eingetragen", projects.getProjectById(sample.getId()).orElseThrow()
                .getPersons().get(0).getFirstname());
        assertTrue(Files.exists(file));
        assertEquals(1, templates(projects).getAllAvailableBuildingsWithSource().size());

        Building house = sample.getBuildings().get(0);
        templates(projects).saveTemplate(house);
        house.getRooms().get(0).setName("Sonnenzimmer");
        write(sample);
        var list = templates(new ProjectRepository(temp)).getAllAvailableBuildingsWithSource();
        assertEquals(List.of("Mitgelieferte Vorlage", "Bibliothek / Vorlage", "Projekt: " + sample.getName()),
                list.stream().map(t -> t.get("source")).toList());
        assertEquals("Sonnenzimmer", ((Building) list.get(2).get("building")).getRooms().get(0).getName());
    }

    @Test
    void regelAenderungenUndEigeneFelderBleibenErhalten() throws IOException {
        Project sample = TestProjects.legacySample();
        sample.getRules().get(0).setActive(false);
        write(sample);
        assertTrue(new ProjectRepository(temp).getProjectById(sample.getId()).isPresent());
        sample.getRules().get(0).setActive(true);
        sample.getPersons().get(0).getCustomAttributes().put("id", "Personalnummer");
        write(sample);
        assertTrue(new ProjectRepository(temp).getProjectById(sample.getId()).isPresent());
    }

    @Test
    void reineProbeberechnungWirdArchiviertManuelleAenderungenBleiben() throws IOException {
        Project sample = TestProjects.legacySample();
        var result = new AssignmentService(new RuleEngine()).calculateAssignment(
                sample.getPersons(), sample.getBuildings(), sample.getRules());
        sample.setAssignmentResult(result);
        result.setInputs(new ProjectRepository(temp).copyInputs(sample));
        write(sample);
        assertTrue(new ProjectRepository(temp).getAllProjects().isEmpty());
        result.getAssignments().get(0).setManualOverride(true);
        write(sample);
        assertTrue(new ProjectRepository(temp).getProjectById(sample.getId()).isPresent());
        result.getAssignments().get(0).setManualOverride(false);
        result.getInputs().persons().get(0).setFirstname("Aus altem Plan");
        write(sample);
        assertTrue(new ProjectRepository(temp).getProjectById(sample.getId()).isPresent());
    }
}
