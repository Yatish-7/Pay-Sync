package com.intellectt.config;

/**
 * The authenticated principal placed in the SecurityContext for each request.
 * Controllers can read it via @AuthenticationPrincipal.
 */
public record AuthUser(Long userId, String username, String role) {
}
