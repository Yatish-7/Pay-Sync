package com.intellectt.services;

import com.intellectt.model.AuditResponse;
import java.util.List;

/**
 * Records and retrieves the website audit trail.
 * Implemented by {@code AuditServiceImpl}.
 */
public interface AuditService {

    /** Record an action. Never throws — auditing must not break the main flow. */
    void record(String username, String action, String details);

    /** Most recent audit entries (newest first) for the admin dashboard. */
    List<AuditResponse> recent();
}
