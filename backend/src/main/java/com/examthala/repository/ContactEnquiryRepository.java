package com.examthala.repository;

import com.examthala.entity.ContactEnquiry;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface ContactEnquiryRepository
        extends JpaRepository<ContactEnquiry, String>, JpaSpecificationExecutor<ContactEnquiry> {

    long countByStatus(String status);
}
