package com.intellectt.model;

import java.time.LocalDateTime;
import java.util.List;

/** API view of a book. The {@code gridData} is included for the full fetch. Plain POJO (no Lombok). */
public class BookResponse {

    private Long id;
    private String name;
    private String gridData;
    private String lastUpdatedBy;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    // Access/ownership info (populated by the service per requesting user).
    private Long ownerId;
    private String ownerEmail;
    /** The requesting user's access: ADMIN, OWNER, WRITE or VIEW. */
    private String myAccess;
    /** Users (besides the owner) who have been granted access to this book. */
    private List<BookAccessResponse> sharedWith;

    public BookResponse() {
    }

    public BookResponse(Long id, String name, String gridData, String lastUpdatedBy,
            LocalDateTime createdAt, LocalDateTime updatedAt) {
        this.id = id;
        this.name = name;
        this.gridData = gridData;
        this.lastUpdatedBy = lastUpdatedBy;
        this.createdAt = createdAt;
        this.updatedAt = updatedAt;
    }

    /** Full view including the grid, shown when a book tab is opened. */
    public static BookResponse from(Book book) {
        return new BookResponse(
                book.getId(),
                book.getName(),
                book.getGridData(),
                book.getLastUpdatedBy(),
                book.getCreatedAt(),
                book.getUpdatedAt());
    }

    /** Lightweight view without grid data, for listing books in the sidebar. */
    public static BookResponse summary(Book book) {
        return new BookResponse(
                book.getId(),
                book.getName(),
                null,
                book.getLastUpdatedBy(),
                book.getCreatedAt(),
                book.getUpdatedAt());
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

    public Long getOwnerId() {
        return ownerId;
    }

    public void setOwnerId(Long ownerId) {
        this.ownerId = ownerId;
    }

    public String getOwnerEmail() {
        return ownerEmail;
    }

    public void setOwnerEmail(String ownerEmail) {
        this.ownerEmail = ownerEmail;
    }

    public String getMyAccess() {
        return myAccess;
    }

    public void setMyAccess(String myAccess) {
        this.myAccess = myAccess;
    }

    public List<BookAccessResponse> getSharedWith() {
        return sharedWith;
    }

    public void setSharedWith(List<BookAccessResponse> sharedWith) {
        this.sharedWith = sharedWith;
    }
}
