package com.examthala.repository;

import com.examthala.entity.WebsiteSettings;
import org.springframework.data.jpa.repository.JpaRepository;

public interface WebsiteSettingsRepository extends JpaRepository<WebsiteSettings, Short> {
}
