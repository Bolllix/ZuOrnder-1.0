package de.zuordner.importengine;

import de.zuordner.engine.RuleEngine;
import de.zuordner.model.Person;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class GenderNormalizationTest {

    @ParameterizedTest
    @CsvSource({
        "M, maennlich, MALE", "m., maennlich, MALE", "Male, maennlich, MALE", "MÄNNLICH, maennlich, MALE",
        "maennlich, maennlich, MALE", "Junge, maennlich, MALE", "boy, maennlich, MALE", "♂, maennlich, MALE",
        "M (männlich), maennlich, MALE", "F, weiblich, FEMALE", "f., weiblich, FEMALE", "w, weiblich, FEMALE",
        "FeMALE, weiblich, FEMALE", "Weiblich, weiblich, FEMALE", "Frau, weiblich, FEMALE", "♀, weiblich, FEMALE",
        "Mädchen, weiblich, FEMALE", "Maedchen, weiblich, FEMALE", "girl, weiblich, FEMALE",
        "D, divers, OTHER", "divers, divers, OTHER", "non-binary, divers, OTHER", "nicht binär, divers, OTHER",
        "anderes, divers, OTHER"
    })
    void importUndRegelnErkennenDieselbenAngaben(String input, String expected, RuleEngine.Gender classification) {
        String raw = "  " + input + "\u00a0";
        ImportValidationResult result = importGender(raw);
        assertEquals(expected, result.getValidPersons().get(0).getGender());
        assertTrue(result.getWarnings().isEmpty());
        Person person = new Person();
        person.setGender(raw);
        assertEquals(classification, RuleEngine.genderOf(person));
    }

    @Test
    void beiUnklarenAngabenWarnenStattRaten() {
        for (String value : List.of("M / F", "weiß nicht", "fehlt", "möglicherweise", "diverse Angaben", "k.A.")) {
            ImportValidationResult result = importGender(value);
            Person person = result.getValidPersons().get(0);
            assertEquals(value, person.getGender());
            assertEquals(RuleEngine.Gender.OTHER, RuleEngine.genderOf(person));
            assertEquals(1, result.getWarnings().size());
            assertTrue(result.getWarnings().get(0).contains(value));
        }
        assertEquals(RuleEngine.Gender.OTHER, RuleEngine.genderOf(new Person()));
    }

    private ImportValidationResult importGender(String value) {
        TableData data = new TableData("Liste", List.of("Name", "Sex"), List.of(List.of("Kim", value)));
        return new TableMappingService().mapTableToPersons(data, Map.of("Name", "name", "Sex", "gender"));
    }
}
