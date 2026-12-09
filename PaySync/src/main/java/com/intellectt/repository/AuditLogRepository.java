package com.intellectt.repository;

import com.intellectt.model.AuditLog;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

/**
 * Data-access layer for the "audit_logs" table.
 */
@Repository
public interface AuditLogRepository extends JpaRepository<AuditLog, Long> {

    /** The most recent audit entries, newest first. */
    List<AuditLog> findTop300ByOrderByCreatedAtDesc();
}
