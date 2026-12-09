package com.intellectt.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDateTime;

/**
 * A user-created "book" (a spreadsheet sheet). Each book holds a grid of cells
 * stored as a JSON string in {@code gridData}. Formula evaluation (SUM, +/-)
 * happens in the browser; the raw cell contents are persisted here.
 * Maps to the "books" table. Plain POJO (no Lombok).
 */
@Entity
@Table(name = "books")
public class Book {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 120)
    private String name;

    /** Id of the owning user (from the users table). */
    @Column(name = "owner_id", nullable = false)
    private Long ownerId;

    /**
     * The grid contents as a JSON string, e.g.
     * {"columns":["S No.","Date"],"rows":[["1","2026-01-01"]]}.
     */
    // Stored as a plain TEXT column (no @Lob: on PostgreSQL @Lob would use the
    // large-object stream API and fail with "Unable to access lob stream").
    @Column(name = "grid_data", columnDefinition = "TEXT")
    private String gridData;

    /** Username of the last person who created/updated this book. */
    @Column(name = "last_updated_by", length = 60)
    private String lastUpdatedBy;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    public Book() {
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public Long getOwnerId() {
        return ownerId;
    }

    public void setOwnerId(Long ownerId) {
        this.ownerId = ownerId;
    }

    public String getGridData() {
        return gridData;
    }

    public void setGridData(String gridData) {
        this.gridData = gridData;
    }

    public String getLastUpdatedBy() {
        return lastUpdatedBy;
    }

    public void setLastUpdatedBy(String lastUpdatedBy) {
        this.lastUpdatedBy = lastUpdatedBy;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(LocalDateTime updatedAt) {
        this.updatedAt = updatedAt;
    }
}
