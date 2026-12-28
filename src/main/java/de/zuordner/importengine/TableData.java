package de.zuordner.importengine;

import java.util.ArrayList;
import java.util.List;

/**
 * Eine eingelesene Tabelle: Spaltenüberschriften + Zeilen (alles als Text).
 * Wird vom {@link ExcelCsvImporter} erzeugt und im Import-Assistenten als
 * Vorschau angezeigt.
 */
public class TableData {
    private String sheetName;
    private List<String> headers;
    private List<List<String>> rows;
    /** Alle nicht leeren Datenzeilen, auch bei gekürzter Vorschau. */
    private int totalRows;
    private final List<Integer> rowNumbers = new ArrayList<>();

    void addDataRow(List<String> values, int rowNumber, int limit) {
        if (values.stream().allMatch(String::isBlank)) return;
        totalRows++;
        if (limit <= 0 || rows.size() < limit) {
            rows.add(values);
            rowNumbers.add(rowNumber);
        }
    }

    /** Warnungen sollen auch nach Leerzeilen auf die ursprüngliche Zeile verweisen. */
    int rowNumber(int index) {
        return index < rowNumbers.size() ? rowNumbers.get(index) : index + 2;
    }

    public TableData() {
        this.headers = new ArrayList<>();
        this.rows = new ArrayList<>();
    }

    public TableData(String sheetName, List<String> headers, List<List<String>> rows) {
        this.sheetName = sheetName;
        this.headers = headers != null ? headers : new ArrayList<>();
        this.rows = rows != null ? rows : new ArrayList<>();
        this.totalRows = this.rows.size();
    }

    public String getSheetName() {
        return sheetName;
    }

    public void setSheetName(String sheetName) {
        this.sheetName = sheetName;
    }

    public List<String> getHeaders() {
        return headers;
    }

    public void setHeaders(List<String> headers) {
        this.headers = headers;
    }

    public List<List<String>> getRows() {
        return rows;
    }

    public void setRows(List<List<String>> rows) {
        rowNumbers.clear();
        this.rows = rows;
        this.totalRows = rows != null ? rows.size() : 0;
    }

    public int getTotalRows() {
        return totalRows;
    }

    public void setTotalRows(int totalRows) {
        this.totalRows = totalRows;
    }
}
