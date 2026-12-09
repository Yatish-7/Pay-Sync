package com.intellectt.services;

import com.intellectt.model.AuditLog;
import com.intellectt.model.AuditResponse;
import com.intellectt.repository.AuditLogRepository;
import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

/**
 * Implementation of {@link AuditService}.
 */
@Service
public class AuditServiceImpl implements AuditService {

    private static final Logger log = LoggerFactory.getLogger(AuditServiceImpl.class);

    private final AuditLogRepository auditLogRepository;

    public AuditServiceImpl(AuditLogRepository auditLogRepository) {
        this.auditLogRepository = auditLogRepository;
    }

    @Override
    public void record(String username, String action, String details) {
        try {
            AuditLog entry = new AuditLog(
                    username == null ? "system" : username,
                    action,
                    details,
                    LocalDateTime.now());
            auditLogRepository.save(entry);
        } catch (Exception ex) {
            // Auditing must never break the action that triggered it.
            log.warn("Failed to write audit log for action {}: {}", action, ex.getMessage());
        }
    }

    @Override
    public List<AuditResponse> recent() {
        return auditLogRepository.findTop300ByOrderByCreatedAtDesc().stream()
                .map(AuditResponse::from)
                .collect(Collectors.toList());
    }
}
