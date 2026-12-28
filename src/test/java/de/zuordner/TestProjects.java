package de.zuordner;

import com.fasterxml.jackson.databind.ObjectMapper;
import de.zuordner.model.Project;

import java.io.IOException;
import java.io.UncheckedIOException;

/** Die frühere Auslieferungsdatei dient nur noch als Testfall für Updates und Optimierung. */
public final class TestProjects {
    private static final ObjectMapper JSON = new ObjectMapper();

    private TestProjects() {}

    public static Project legacySample() {
        try (var in = TestProjects.class.getResourceAsStream("/legacy/sample-project-01.json")) {
            return JSON.readValue(in, Project.class);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
