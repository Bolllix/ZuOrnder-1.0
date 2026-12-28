package de.zuordner.repository;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.MapperFeature;
import com.fasterxml.jackson.databind.json.JsonMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import de.zuordner.model.AssignmentPair;
import de.zuordner.model.AssignmentResult;
import de.zuordner.model.Building;
import de.zuordner.model.Project;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.List;
import java.util.Set;

/** Erkennt ausschließlich die früher ausgelieferten Beispieldaten, auch nach einem Update. */
final class LegacySample {
    private static final String PROJECT_ID = "sample-project-01";
    private static final JsonMapper JSON = JsonMapper.builder()
            .enable(MapperFeature.SORT_PROPERTIES_ALPHABETICALLY).build();

    // SHA-256 der sortierten Eingaben nach ProjectMigration, ohne generierte IDs und Zeitstempel.
    // So muss die App keine Musterdaten mehr mitliefern oder beim Start erzeugen.
    private static final Set<String> PROJECTS = Set.of(
            "9d26689206cc4b40cb55c8969bdecc44af03c169633cfefa61aaf54049c345bf", // 1.x (Projektdatei)
            "66d1848dabf93ee04c27c19542c051e27ee44601a475a5c315a29f6c8054c5e6", // 1.1
            "109eae8ee9321d148fa34e82288b5a07c721747bd348c67009d223df5077faeb"  // 2.0 bis 2.2.0
    );
    private static final Set<String> BUILDINGS = Set.of(
            "d440f32d08f2d1b391b96d829344959522b90db77b0e533de9c63e4cd7745434", // A (1.x Projektdatei)
            "b124227f364deb37773190fd78041c0974452391f29171c93be2975e5b6617e6", // B (1.x Projektdatei)
            "8c7f110a18b4d3e61e258d5e2c8b631e4ac62efa33b718cee2603f452dd4936e", // A (1.1)
            "f7079e390af77bb2211b9d481478a88c5f55c3273ddf6f7829fd53a0d715f1de", // A (2.x)
            "1ae0d832292a59dc19ee4f4632a07a903d45d4b9379117fbefc87348a97e8c4f"  // B
    );

    private LegacySample() {}

    static boolean isUnchanged(Project project) {
        if (!PROJECT_ID.equals(project.getId())) return false;
        AssignmentResult result = project.getAssignmentResult();
        if (result != null && (result.isOutdated() || result.getAssignments() == null
                || result.getAssignments().stream().anyMatch(AssignmentPair::isManualOverride))) return false;

        ObjectNode data = JSON.valueToTree(project);
        data.remove(List.of("createdAt", "updatedAt", "assignmentResult"));
        return PROJECTS.contains(fingerprint(data));
    }

    /** Bei bearbeitetem Musterprojekt bleiben eigene und geänderte Gebäude als Vorlagen verfügbar. */
    static boolean isOriginalBuilding(Project project, Building building) {
        return PROJECT_ID.equals(project.getId()) && BUILDINGS.contains(fingerprint(JSON.valueToTree(building)));
    }

    private static String fingerprint(ObjectNode data) {
        removeGeneratedIds(data);
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(data.toString().getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    private static void removeGeneratedIds(JsonNode node) {
        if (!(node instanceof ObjectNode item)) return;
        item.remove("id");
        for (String collection : List.of("buildings", "rooms", "beds", "persons", "rules")) {
            item.path(collection).forEach(LegacySample::removeGeneratedIds);
        }
    }
}
