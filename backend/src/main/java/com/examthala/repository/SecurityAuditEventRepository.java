package com.examthala.repository;

import com.examthala.entity.SecurityAuditEvent;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface SecurityAuditEventRepository
        extends JpaRepository<SecurityAuditEvent, String>, JpaSpecificationExecutor<SecurityAuditEvent> {

    Page<SecurityAuditEvent> findAllByOrderByCreatedAtDesc(Pageable pageable);

    Page<SecurityAuditEvent> findByEventTypeOrderByCreatedAtDesc(String eventType, Pageable pageable);
}
