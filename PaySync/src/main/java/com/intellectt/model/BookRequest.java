package com.intellectt.model;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Payload to create or update a book (sheet). Plain POJO (no Lombok). */
public class BookRequest {

    @NotBlank(message = "Book name is required")
    @Size(max = 120, message = "Book name must be at most 120 characters")
    private String name;

    /** Grid contents as a JSON string. May be null/empty for a brand-new book. */
    private String gridData;

    public BookRequest() {
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getGridData() {
        return gridData;
    }

    public void setGridData(String gridData) {
        this.gridData = gridData;
    }
}
