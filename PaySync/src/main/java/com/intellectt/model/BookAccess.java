package com.intellectt.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.time.LocalDateTime;

/**
 * A grant of access to a book for a specific user. The book owner (and any
 * admin) manages these. Maps to the "book_access" table. Plain POJO (no Lombok).
 */
@Entity
@Table(name = "book_access",
        uniqueConstraints = @UniqueConstraint(columnNames = {"book_id", "user_id"}))
public class BookAccess {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "book_id", nullable = false)
    private Long bookId;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    /** VIEW (read-only) or WRITE (can edit). */
    @Column(name = "access_level", nullable = false, length = 10)
    private String accessLevel;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    public BookAccess() {
    }

    public BookAccess(Long bookId, Long userId, String accessLevel, LocalDateTime createdAt) {
        this.bookId = bookId;
        this.userId = userId;
        this.accessLevel = accessLevel;
        this.createdAt = createdAt;
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Long getBookId() {
        return bookId;
    }

    public void setBookId(Long bookId) {
        this.bookId = bookId;
    }

    public Long getUserId() {
        return userId;
    }

    public void setUserId(Long userId) {
        this.userId = userId;
    }

    public String getAccessLevel() {
        return accessLevel;
    }

    public void setAccessLevel(String accessLevel) {
        this.accessLevel = accessLevel;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }
}
