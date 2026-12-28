package de.zuordner;

import de.zuordner.importengine.ExcelCsvImporter;
import de.zuordner.importengine.TableData;
import de.zuordner.importengine.TableMappingService;
import org.apache.poi.hssf.usermodel.HSSFWorkbook;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

public class ExcelCsvImporterTest {

    @Test
    void vorschauZaehltAuchDieNichtAngezeigtenCsvZeilen() throws Exception {
        try (FileInputStream input = new FileInputStream("Test123.csv")) {
            TableData preview = new ExcelCsvImporter().readTablePreview(input, "Liste.csv", null, 0, 5);
            assertEquals(5, preview.getRows().size());
            assertEquals(30, preview.getTotalRows());
        }
    }

    @Test
    void versetzteKopfzeileUndLeerzeilenInCsv() throws Exception {
        String text = "Anmeldungen\nName;Sex\n;\nAlex;F\nKim;unklar\n";
        TableData table = new ExcelCsvImporter().readTablePreview(
                new ByteArrayInputStream(text.getBytes(StandardCharsets.UTF_8)), "Liste.csv", null, 1, 5);
        assertEquals(2, table.getTotalRows());
        assertEquals(List.of("Name", "Sex"), table.getHeaders());
        var result = new TableMappingService().mapTableToPersons(table, Map.of("col_0", "name", "col_1", "gender"));
        assertEquals("weiblich", result.getValidPersons().get(0).getGender());
        assertTrue(result.getWarnings().get(0).startsWith("Zeile 5"));
    }

    @ParameterizedTest
    @ValueSource(strings = {"xlsx", "xls"})
    void excelVorschauUndVollimportZaehlenGleich(String format) throws Exception {
        byte[] file;
        try (Workbook workbook = format.equals("xlsx") ? new XSSFWorkbook() : new HSSFWorkbook();
             var out = new ByteArrayOutputStream()) {
            Sheet sheet = workbook.createSheet("Freizeit");
            sheet.createRow(0).createCell(0).setCellValue("Titel");
            sheet.createRow(1).createCell(0).setCellValue("Name");
            for (int i = 0; i < 17; i++) {
                sheet.createRow(2 + i * 2).createCell(0).setCellValue("Person " + i);
            }
            sheet.createRow(5).createCell(0).setCellValue("  ");
            sheet.createRow(90).createCell(0);
            workbook.write(out);
            file = out.toByteArray();
        }
        ExcelCsvImporter importer = new ExcelCsvImporter();
        TableData preview = importer.readTablePreview(new ByteArrayInputStream(file), "Liste." + format, null, 1, 5);
        TableData full = importer.readTablePreview(new ByteArrayInputStream(file), "Liste." + format, null, 1, 0);
        assertEquals("Freizeit", preview.getSheetName());
        assertEquals(17, preview.getTotalRows());
        assertEquals(17, full.getRows().size());
        assertEquals(full.getRows().subList(0, 5), preview.getRows());
    }

    @Test
    public void testReadGermanSemicolonCsv() throws Exception {
        ExcelCsvImporter importer = new ExcelCsvImporter();
        File csvFile = new File("Test123.csv");
        assertTrue(csvFile.exists(), "Test123.csv file should exist");

        try (FileInputStream fis = new FileInputStream(csvFile)) {
            TableData tableData = importer.readTablePreview(fis, "Test123.csv", "CSV Data", 0, 0);

            assertNotNull(tableData);
            assertEquals(9, tableData.getHeaders().size(), "Headers count should be 9");
            assertEquals("Vorname", tableData.getHeaders().get(0));
            assertEquals("Nachname", tableData.getHeaders().get(1));
            assertEquals("Alter", tableData.getHeaders().get(2));
            assertEquals("Geschlecht", tableData.getHeaders().get(3));

            assertEquals(30, tableData.getRows().size(), "Row count should be 30 participants");

            // Verify first participant: Marie Schäfer, 12, Weiblich
            assertEquals("Marie", tableData.getRows().get(0).get(0));
            assertEquals("Schäfer", tableData.getRows().get(0).get(1));
            assertEquals("12", tableData.getRows().get(0).get(2));
            assertEquals("Weiblich", tableData.getRows().get(0).get(3));
        }
    }
}
