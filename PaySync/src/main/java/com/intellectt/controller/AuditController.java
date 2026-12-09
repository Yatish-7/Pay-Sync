package com.intellectt.controller;

import com.intellectt.model.AuditResponse;
import com.intellectt.services.AuditService;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Audit-trail endpoint. Restricted to ADMIN by SecurityConfig
 * ({@code /api/audit/**} requires role ADMIN).
 */
@RestController
@RequestMapping("/api/audit")
public class AuditController {

    private final AuditService auditService;

    public AuditController(AuditService auditService) {
        this.auditService = auditService;
    }

    /** Recent website activity, newest first, for the admin dashboard. */
    @GetMapping
    public List<AuditResponse> recent() {
        return auditService.recent();
    }
}
