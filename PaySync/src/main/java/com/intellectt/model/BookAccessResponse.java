package com.intellectt.model;

/** A user and their access level to a book, for the share dialog. Plain POJO. */
public class BookAccessResponse {

    private Long userId;
    private String email;
    private String role;
    /** OWNER, WRITE, VIEW, or NONE. */
    private String accessLevel;

    public BookAccessResponse() {
    }

    public BookAccessResponse(Long userId, String email, String role, String accessLevel) {
        this.userId = userId;
        this.email = email;
        this.role = role;
        this.accessLevel = accessLevel;
    }

    public Long getUserId() {
        return userId;
    }

    public void setUserId(Long userId) {
        this.userId = userId;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getRole() {
        return role;
    }

    public void setRole(String role) {
        this.role = role;
    }

    public String getAccessLevel() {
        return accessLevel;
    }

    public void setAccessLevel(String accessLevel) {
        this.accessLevel = accessLevel;
    }
}
