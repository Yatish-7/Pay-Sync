package com.intellectt.model;

import java.time.LocalDateTime;

/** API view of an audit-log entry. Plain POJO (no Lombok). */
public class AuditResponse {

    private Long id;
    private String username;
    private String action;
    private String details;
    private LocalDateTime createdAt;

    public AuditResponse() {
    }

    public AuditResponse(Long id, String username, String action, String details,
            LocalDateTime createdAt) {
        this.id = id;
        this.username = username;
        this.action = action;
        this.details = details;
        this.createdAt = createdAt;
    }

    public static AuditResponse from(AuditLog log) {
        return new AuditResponse(
                log.getId(),
                log.getUsername(),
                log.getAction(),
                log.getDetails(),
                log.getCreatedAt());
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getUsername() {
        return username;
    }

    public void setUsername(String username) {
        this.username = username;
    }

    public String getAction() {
        return action;
    }

    public void setAction(String action) {
        this.action = action;
    }

    public String getDetails() {
        return details;
    }

    public void setDetails(String details) {
        this.details = details;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }
}
