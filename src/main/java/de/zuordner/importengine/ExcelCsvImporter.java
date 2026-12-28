package de.zuordner.importengine;

import com.opencsv.CSVParser;
import com.opencsv.CSVParserBuilder;
import com.opencsv.CSVReader;
import com.opencsv.CSVReaderBuilder;
import org.apache.poi.ss.usermodel.*;
import org.springframework.stereotype.Service;

import java.io.InputStream;
import java.io.StringReader;
import java.nio.charset.StandardCharsets;
import java.util.*;

/**
 * ============================================================================
 * ExcelCsvImporter – liest Excel- und CSV-Dateien als einfache Tabelle ein
 * ============================================================================
 * Ergebnis ist immer ein {@link TableData}-Objekt: eine Liste von Spalten-
 * überschriften und eine Liste von Zeilen (jede Zeile = Liste von Texten).
 * Was die Spalten bedeuten (Vorname, Alter, ...), entscheidet erst später der
 * {@link TableMappingService} anhand der Auswahl im Import-Assistenten.
 *
 * Unterstützt werden:
 *   - .xlsx / .xls  über die Bibliothek Apache POI
 *   - .csv          über OpenCSV (Trennzeichen ; , Tab oder | wird automatisch erkannt)
 */
@Service
public class ExcelCsvImporter {

    /**
     * Liefert die Namen aller Tabellenblätter einer Excel-Datei
     * (bei CSV gibt es nur ein Blatt: "CSV Data").
     */
    public List<String> getSheetNames(InputStream inputStream, String filename) throws Exception {
        if (filename != null && filename.toLowerCase().endsWith(".csv")) {
            return List.of("CSV Data");
        }

        List<String> sheets = new ArrayList<>();
        try (Workbook workbook = WorkbookFactory.create(inputStream)) {
            for (int i = 0; i < workbook.getNumberOfSheets(); i++) {
                sheets.add(workbook.getSheetName(i));
            }
        }
        return sheets;
    }

    /**
     * Liest eine Tabelle ein.
     *
     * @param headerRowIndex  in welcher Zeile die Überschriften stehen (0 = erste Zeile)
     * @param maxPreviewRows  höchstens so viele Datenzeilen zurückgeben (0 = ALLE Zeilen)
     */
    public TableData readTablePreview(InputStream inputStream, String filename, String sheetName, int headerRowIndex, int maxPreviewRows) throws Exception {
        if (headerRowIndex < 0) throw new IllegalArgumentException("Ungültige Kopfzeile");
        if (filename != null && filename.toLowerCase().endsWith(".csv")) {
            return readCsvTable(inputStream, headerRowIndex, maxPreviewRows);
        } else {
            return readExcelTable(inputStream, sheetName, headerRowIndex, maxPreviewRows);
        }
    }

    /** Liest eine CSV-Datei (Text, Spalten durch ein Trennzeichen getrennt). */
    private TableData readCsvTable(InputStream inputStream, int headerRowIndex, int maxPreviewRows) throws Exception {
        byte[] bytes = inputStream.readAllBytes();
        if (bytes.length == 0) {
            return new TableData("CSV Data", new ArrayList<>(), new ArrayList<>());
        }

        // Zeichenkodierung: Zuerst UTF-8 versuchen. Tauchen dabei "kaputte" Zeichen (\uFFFD)
        // auf, war die Datei wohl im älteren Windows-Format (ISO-8859-1) gespeichert.
        String content = new String(bytes, StandardCharsets.UTF_8);
        if (content.contains("\uFFFD")) {
            content = new String(bytes, StandardCharsets.ISO_8859_1);
        }

        // Unsichtbare "Byte Order Mark" (BOM) am Dateianfang entfernen – Excel schreibt sie
        // oft in CSV-Dateien, sonst hieße die erste Spalte z.B. "\uFEFFVorname".
        content = content.replace("\uFEFF", "").replace("\u00EF\u00BB\u00BF", "");

        // Trennzeichen erkennen (deutsches Excel nutzt ";" statt ",")
        char delimiter = detectCsvDelimiter(content, headerRowIndex);
        CSVParser parser = new CSVParserBuilder().withSeparator(delimiter).build();
        TableData table = new TableData();
        table.setSheetName("CSV Data");
        try (CSVReader reader = new CSVReaderBuilder(new StringReader(content)).withCSVParser(parser).build()) {
            int index = 0;
            String[] line;
            while ((line = reader.readNext()) != null) {
                if (index == headerRowIndex) {
                    for (int c = 0; c < line.length; c++) {
                        table.getHeaders().add(columnName(line[c], c));
                    }
                } else if (index > headerRowIndex) {
                    List<String> values = Arrays.stream(line).map(String::strip).toList();
                    table.addDataRow(values, index + 1, maxPreviewRows);
                }
                index++;
            }
        }
        return table;
    }

    private String columnName(String value, int index) {
        return value.isBlank() ? "Spalte " + (index + 1) : value.strip();
    }

    /** Bei einer Titelzeile vor den Überschriften zählt die gewählte Kopfzeile. */
    private char detectCsvDelimiter(String content, int headerRowIndex) {
        String firstLine = content.lines().skip(headerRowIndex).findFirst().orElse("");
        long semicolons = firstLine.chars().filter(ch -> ch == ';').count();
        long commas = firstLine.chars().filter(ch -> ch == ',').count();
        long tabs = firstLine.chars().filter(ch -> ch == '\t').count();
        long pipes = firstLine.chars().filter(ch -> ch == '|').count();

        if (semicolons >= commas && semicolons >= tabs && semicolons >= pipes && semicolons > 0) {
            return ';';
        }
        if (tabs >= commas && tabs >= pipes && tabs > 0) {
            return '\t';
        }
        if (pipes >= commas && pipes > 0) {
            return '|';
        }
        return ',';
    }

    /** Liest ein Tabellenblatt einer Excel-Datei (.xlsx oder .xls). */
    private TableData readExcelTable(InputStream inputStream, String sheetName, int headerRowIndex, int maxPreviewRows) throws Exception {
        TableData table = new TableData();
        DataFormatter formatter = new DataFormatter();
        try (Workbook workbook = WorkbookFactory.create(inputStream)) {
            Sheet sheet = sheetName == null ? null : workbook.getSheet(sheetName);
            if (sheet == null) sheet = workbook.getSheetAt(0);
            table.setSheetName(sheet.getSheetName());

            Row headerRow = sheet.getRow(headerRowIndex);
            if (headerRow != null) {
                for (int c = 0; c < headerRow.getLastCellNum(); c++) {
                    table.getHeaders().add(columnName(formatter.formatCellValue(headerRow.getCell(c)), c));
                }
            }

            for (Row row : sheet) {
                if (row.getRowNum() <= headerRowIndex) continue;
                int columns = table.getHeaders().isEmpty() ? row.getLastCellNum() : table.getHeaders().size();
                List<String> values = new ArrayList<>();
                for (int c = 0; c < columns; c++) {
                    values.add(formatter.formatCellValue(row.getCell(c)).strip());
                }
                table.addDataRow(values, row.getRowNum() + 1, maxPreviewRows);
            }
        }
        return table;
    }
}
