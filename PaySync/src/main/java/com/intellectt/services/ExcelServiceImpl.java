package com.intellectt.services;

import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.apache.poi.hssf.usermodel.HSSFWorkbook;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellStyle;
import org.apache.poi.ss.usermodel.DataFormatter;
import org.apache.poi.ss.usermodel.Font;
import org.apache.poi.ss.usermodel.FormulaEvaluator;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.ss.usermodel.WorkbookFactory;
import org.apache.poi.ss.util.CellReference;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

/**
 * Implementation of {@link ExcelService}.
 *
 * <p>The grid JSON shape is {@code {"columns":["A","B"],"rows":[["1","2"]]}}.
 * The first row of an imported file is treated as the column headers.
 */
@Service
public class ExcelServiceImpl implements ExcelService {

    private static final org.slf4j.Logger log =
            org.slf4j.LoggerFactory.getLogger(ExcelServiceImpl.class);

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Override
    public String parseToGridJson(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "No file provided");
        }
        String original = file.getOriginalFilename() == null ? "" : file.getOriginalFilename();
        String name = original.toLowerCase();
        log.info("Import: parsing '{}' ({} bytes, type={})", original, file.getSize(), file.getContentType());
        try {
            List<List<String>> table = name.endsWith(".csv")
                    ? parseCsv(file.getInputStream())
                    : parseExcel(file.getInputStream());
            String grid = toGridJson(table);
            int rows = table.isEmpty() ? 0 : table.size() - 1;
            int cols = table.isEmpty() ? 0 : table.get(0).size();
            log.info("Import: parsed '{}' -> {} columns, {} data rows", original, cols, rows);
            return grid;
        } catch (ResponseStatusException ex) {
            throw ex;
        } catch (Exception ex) {
            log.error("Import failed for '{}': {}", original, ex.getMessage(), ex);
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Could not read file: " + ex.getMessage());
        }
    }

    private List<List<String>> parseExcel(InputStream in) throws Exception {
        List<List<String>> table = new ArrayList<>();
        try (Workbook workbook = WorkbookFactory.create(in)) {
            Sheet sheet = workbook.getSheetAt(0);
            if (sheet == null) {
                return table;
            }
            DataFormatter formatter = new DataFormatter();
            FormulaEvaluator evaluator = workbook.getCreationHelper().createFormulaEvaluator();

            int lastCol = 0;
            for (Row row : sheet) {
                lastCol = Math.max(lastCol, row.getLastCellNum());
            }
            for (Row row : sheet) {
                List<String> cells = new ArrayList<>();
                for (int c = 0; c < lastCol; c++) {
                    Cell cell = row.getCell(c, Row.MissingCellPolicy.RETURN_BLANK_AS_NULL);
                    cells.add(cell == null ? "" : formatter.formatCellValue(cell, evaluator));
                }
                table.add(cells);
            }
        }
        return table;
    }

    private List<List<String>> parseCsv(InputStream in) throws Exception {
        List<List<String>> table = new ArrayList<>();
        String content = new String(in.readAllBytes(), java.nio.charset.StandardCharsets.UTF_8);
        // Normalise line endings, then split on rows, respecting quoted newlines minimally.
        for (String line : content.replace("\r\n", "\n").replace("\r", "\n").split("\n", -1)) {
            if (line.isEmpty() && table.isEmpty()) {
                continue;
            }
            table.add(parseCsvLine(line));
        }
        // Drop a single trailing empty row produced by a final newline.
        if (!table.isEmpty()) {
            List<String> last = table.get(table.size() - 1);
            if (last.size() == 1 && last.get(0).isEmpty()) {
                table.remove(table.size() - 1);
            }
        }
        return table;
    }

    private List<String> parseCsvLine(String line) {
        List<String> fields = new ArrayList<>();
        StringBuilder sb = new StringBuilder();
        boolean inQuotes = false;
        for (int i = 0; i < line.length(); i++) {
            char ch = line.charAt(i);
            if (inQuotes) {
                if (ch == '"') {
                    if (i + 1 < line.length() && line.charAt(i + 1) == '"') {
                        sb.append('"');
                        i++;
                    } else {
                        inQuotes = false;
                    }
                } else {
                    sb.append(ch);
                }
            } else {
                if (ch == '"') {
                    inQuotes = true;
                } else if (ch == ',') {
                    fields.add(sb.toString());
                    sb.setLength(0);
                } else {
                    sb.append(ch);
                }
            }
        }
        fields.add(sb.toString());
        return fields;
    }

    /** Turn a raw table into grid JSON, using the first row as column headers. */
    private String toGridJson(List<List<String>> table) throws Exception {
        List<String> columns = new ArrayList<>();
        List<List<String>> rows = new ArrayList<>();

        if (table.isEmpty()) {
            columns.add("A");
        } else {
            int width = 0;
            for (List<String> r : table) {
                width = Math.max(width, r.size());
            }
            if (width == 0) {
                width = 1;
            }
            List<String> headerRow = table.get(0);
            for (int c = 0; c < width; c++) {
                String header = c < headerRow.size() ? headerRow.get(c) : "";
                columns.add(header == null || header.isBlank()
                        ? CellReference.convertNumToColString(c) : header);
            }
            for (int r = 1; r < table.size(); r++) {
                List<String> src = table.get(r);
                List<String> dest = new ArrayList<>();
                for (int c = 0; c < width; c++) {
                    dest.add(c < src.size() && src.get(c) != null ? src.get(c) : "");
                }
                rows.add(dest);
            }
        }

        Map<String, Object> grid = new LinkedHashMap<>();
        grid.put("columns", columns);
        grid.put("rows", rows);
        return objectMapper.writeValueAsString(grid);
    }

    @Override
    @SuppressWarnings("unchecked")
    public byte[] writeGrid(String sheetName, String gridJson, String format) {
        String fmt = (format == null ? "xlsx" : format.trim().toLowerCase());
        try {
            Map<String, Object> grid = (gridJson == null || gridJson.isBlank())
                    ? Map.of("columns", List.of("A"), "rows", List.of())
                    : objectMapper.readValue(gridJson, new TypeReference<Map<String, Object>>() {});

            List<String> columns = (List<String>) grid.getOrDefault("columns", List.of());
            List<List<String>> rows = (List<List<String>>) grid.getOrDefault("rows", List.of());

            // CSV: plain text, no workbook needed.
            if (fmt.equals("csv")) {
                return toCsvBytes(columns, rows);
            }

            // xls -> legacy HSSF workbook; anything else -> modern XSSF (xlsx).
            try (Workbook workbook = fmt.equals("xls") ? new HSSFWorkbook() : new XSSFWorkbook();
                    ByteArrayOutputStream out = new ByteArrayOutputStream()) {

                String safeName = (sheetName == null || sheetName.isBlank())
                        ? "Sheet1" : sheetName.replaceAll("[\\\\/?*\\[\\]:]", "_");
                Sheet sheet = workbook.createSheet(
                        safeName.length() > 31 ? safeName.substring(0, 31) : safeName);

                CellStyle headerStyle = workbook.createCellStyle();
                Font bold = workbook.createFont();
                bold.setBold(true);
                headerStyle.setFont(bold);

                Row header = sheet.createRow(0);
                for (int c = 0; c < columns.size(); c++) {
                    Cell cell = header.createCell(c);
                    cell.setCellValue(columns.get(c));
                    cell.setCellStyle(headerStyle);
                }

                for (int r = 0; r < rows.size(); r++) {
                    Row row = sheet.createRow(r + 1);
                    List<String> data = rows.get(r);
                    for (int c = 0; c < data.size(); c++) {
                        Cell cell = row.createCell(c);
                        writeCellValue(cell, data.get(c));
                    }
                }
                for (int c = 0; c < columns.size(); c++) {
                    sheet.autoSizeColumn(c);
                }

                workbook.write(out);
                return out.toByteArray();
            }
        } catch (Exception ex) {
            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR, "Could not build export file: " + ex.getMessage());
        }
    }

    /** Build a CSV file (header row + data rows), RFC-4180 quoted, UTF-8. */
    private byte[] toCsvBytes(List<String> columns, List<List<String>> rows) {
        StringBuilder sb = new StringBuilder();
        sb.append(csvRow(columns));
        for (List<String> row : rows) {
            sb.append(csvRow(row));
        }
        return sb.toString().getBytes(java.nio.charset.StandardCharsets.UTF_8);
    }

    private String csvRow(List<String> cells) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < cells.size(); i++) {
            if (i > 0) {
                sb.append(',');
            }
            sb.append(csvEscape(cells.get(i)));
        }
        sb.append("\r\n");
        return sb.toString();
    }

    private String csvEscape(String value) {
        if (value == null) {
            return "";
        }
        boolean needsQuote = value.contains(",") || value.contains("\"")
                || value.contains("\n") || value.contains("\r");
        String escaped = value.replace("\"", "\"\"");
        return needsQuote ? "\"" + escaped + "\"" : escaped;
    }

    /** Formulas (leading '=') become real Excel formulas; numbers become numeric cells. */
    private void writeCellValue(Cell cell, String value) {
        if (value == null || value.isEmpty()) {
            cell.setBlank();
            return;
        }
        if (value.startsWith("=") && value.length() > 1) {
            try {
                cell.setCellFormula(value.substring(1));
                return;
            } catch (Exception ex) {
                cell.setCellValue(value);
                return;
            }
        }
        try {
            cell.setCellValue(Double.parseDouble(value));
        } catch (NumberFormatException ex) {
            cell.setCellValue(value);
        }
    }
}
