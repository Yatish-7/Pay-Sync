package com.intellectt.services;

import org.springframework.web.multipart.MultipartFile;

/**
 * Converts between spreadsheet files and the portal's grid-JSON representation.
 * Implemented by {@code ExcelServiceImpl} (Apache POI for XLS/XLSX, manual CSV).
 */
public interface ExcelService {

    /**
     * Parse an uploaded .xls, .xlsx or .csv file into grid JSON of the form
     * {"columns":[...],"rows":[[...],[...]]}.
     */
    String parseToGridJson(MultipartFile file);

    /**
     * Render grid JSON into a spreadsheet file, returning the raw bytes.
     *
     * @param format one of "xlsx", "xls" or "csv" (defaults to xlsx if unknown)
     */
    byte[] writeGrid(String sheetName, String gridJson, String format);
}
