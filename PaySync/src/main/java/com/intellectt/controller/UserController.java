package com.intellectt.controller;

import com.intellectt.config.AuthUser;
import com.intellectt.model.RegisterRequest;
import com.intellectt.model.UserResponse;
import com.intellectt.services.AuditService;
import com.intellectt.services.UserService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * User management endpoints. Restricted to ADMIN by SecurityConfig
 * ({@code /api/users/**} requires role ADMIN). This is how authorized users
 * are added so that only they can log in.
 */
@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserService userService;
    private final AuditService auditService;

    public UserController(UserService userService, AuditService auditService) {
        this.userService = userService;
        this.auditService = auditService;
    }

    @GetMapping
    public List<UserResponse> list() {
        return userService.findAll();
    }

    /** Add a new authorized user. */
    @PostMapping
    public UserResponse create(
            @AuthenticationPrincipal AuthUser actor,
            @Valid @RequestBody RegisterRequest request) {
        UserResponse created = userService.create(request);
        auditService.record(actor.username(), "USER_CREATE",
                "Created user '" + created.getUsername() + "' (" + created.getRole() + ")");
        return created;
    }

    /** Enable or disable a user's access. */
    @PatchMapping("/{id}/enabled")
    public UserResponse setEnabled(
            @AuthenticationPrincipal AuthUser actor,
            @PathVariable Long id,
            @RequestParam boolean enabled) {
        UserResponse updated = userService.setEnabled(id, enabled);
        auditService.record(actor.username(), enabled ? "USER_ENABLE" : "USER_DISABLE",
                (enabled ? "Enabled" : "Disabled") + " user '" + updated.getUsername() + "'");
        return updated;
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(
            @AuthenticationPrincipal AuthUser actor, @PathVariable Long id) {
        userService.delete(id);
        auditService.record(actor.username(), "USER_DELETE", "Deleted user #" + id);
        return ResponseEntity.noContent().build();
    }
}
