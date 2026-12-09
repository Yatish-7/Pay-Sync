package com.intellectt.controller;

import com.intellectt.config.AuthUser;
import com.intellectt.model.AuthResponse;
import com.intellectt.model.LoginRequest;
import com.intellectt.model.RegisterRequest;
import com.intellectt.model.UserResponse;
import jakarta.validation.Valid;
import java.util.Map;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import com.intellectt.services.AuditService;
import com.intellectt.services.AuthService;

/**
 * Authentication endpoints. {@code /api/auth/**} is public; {@code /me} needs a token.
 */
@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;
    private final AuditService auditService;

    public AuthController(AuthService authService, AuditService auditService) {
        this.authService = authService;
        this.auditService = auditService;
    }

    /** Called when the user clicks "Login" on the portal. */
    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest request) {
        AuthResponse response = authService.login(request);
        auditService.record(response.getUsername(), "LOGIN", "Signed in to the portal");
        return response;
    }

    /** Tells the portal whether the first-run admin setup is still needed. */
    @GetMapping("/setup-status")
    public Map<String, Object> setupStatus() {
        return Map.of("setupRequired", authService.isSetupRequired());
    }

    /** Creates the first ADMIN account. Works only while no users exist. */
    @PostMapping("/setup")
    public UserResponse setup(@Valid @RequestBody RegisterRequest request) {
        UserResponse created = authService.setupFirstAdmin(request);
        auditService.record(created.getUsername(), "SETUP",
                "Created the first admin account during first-run setup");
        return created;
    }

    /** Returns the currently authenticated user (from the JWT). */
    @GetMapping("/me")
    public Map<String, Object> me(@AuthenticationPrincipal AuthUser user) {
        return Map.of(
                "userId", user.userId(),
                "username", user.username(),
                "role", user.role());
    }
}
