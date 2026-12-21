package com.examthala;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.examthala.entity.Category;
import com.examthala.entity.Examination;
import com.examthala.entity.RecruitingBody;
import com.examthala.exception.ResourceNotFoundException;
import com.examthala.repository.CategoryRepository;
import com.examthala.repository.ExaminationRepository;
import com.examthala.repository.RecruitingBodyRepository;
import com.examthala.service.PublicContentService;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

/**
 * Conditional end-to-end integration test requiring a live MySQL 8.0+ database
 * with Flyway V1–V5 migrations applied.
 *
 * Execute locally with:
 *   RUN_MYSQL_INTEGRATION_TESTS=true ./mvnw test -Dtest=MySqlPhase3IntegrationTest
 */
@SpringBootTest
@ActiveProfiles("dev")
@Transactional
@EnabledIfEnvironmentVariable(named = "RUN_MYSQL_INTEGRATION_TESTS", matches = "true")
class MySqlPhase3IntegrationTest {

    @Autowired private CategoryRepository categoryRepository;
    @Autowired private RecruitingBodyRepository recruitingBodyRepository;
    @Autowired private ExaminationRepository examinationRepository;
    @Autowired private PublicContentService publicContentService;

    @Test
    void enforcesParentChainVisibilityTamilUtf8AndUniqueSlugsInMySql() {
        String suffix = UUID.randomUUID().toString().substring(0, 8);

        Category category = new Category();
        category.setSlug("int-cat-" + suffix);
        category.setName("Integration Category");
        category.setTamilName("ஒருங்கிணைப்பு வகை");
        category.setDescription("Integration test category");
        category.setIconName("landmark");
        category.setDisplayOrder(1);
        category.setEditorialStatus("published");
        category = categoryRepository.saveAndFlush(category);

        RecruitingBody body = new RecruitingBody();
        body.setSlug("int-body-" + suffix);
        body.setAcronym("INT" + suffix.substring(0, 3).toUpperCase());
        body.setName("Integration Body");
        body.setTamilName("தேர்வாணையம்");
        body.setJurisdiction("state");
        body.setStateName("Tamil Nadu");
        body.setOfficialPortalUrl("https://www.tnpsc.gov.in");
        body.setEditorialStatus("published");
        body = recruitingBodyRepository.saveAndFlush(body);

        Examination exam = new Examination();
        exam.setSlug("int-exam-" + suffix);
        exam.setTitle("Integration Exam");
        exam.setTamilTitle("ஒருங்கிணைப்புத் தேர்வு");
        exam.setShortCode("INT");
        exam.setCategory(category);
        exam.setRecruitingBody(body);
        exam.setLevel("graduate");
        exam.setSummary("Summary");
        exam.setEligibilitySummary("Degree");
        exam.setAgeLimitSummary("18-32");
        exam.setRecruitmentStatus("upcoming");
        exam.setEditorialStatus("published");
        exam.setOfficialWebsiteUrl("https://www.tnpsc.gov.in");
        examinationRepository.saveAndFlush(exam);

        var publicExam = publicContentService.getExaminationBySlug(exam.getSlug());
        assertThat(publicExam.tamilTitle()).isEqualTo("ஒருங்கிணைப்புத் தேர்வு");

        // Unpublishing the parent category must immediately hide the published examination
        category.setEditorialStatus("draft");
        categoryRepository.saveAndFlush(category);

        assertThatThrownBy(() -> publicContentService.getExaminationBySlug(exam.getSlug()))
                .isInstanceOf(ResourceNotFoundException.class);

        // Unique slug constraint enforced by MySQL
        Category duplicateSlug = new Category();
        duplicateSlug.setSlug(category.getSlug());
        duplicateSlug.setName("Duplicate");
        duplicateSlug.setTamilName("நகல்");
        duplicateSlug.setDescription("Duplicate slug test");
        duplicateSlug.setIconName("book");
        duplicateSlug.setDisplayOrder(2);
        duplicateSlug.setEditorialStatus("draft");

        assertThatThrownBy(() -> categoryRepository.saveAndFlush(duplicateSlug))
                .isInstanceOf(DataIntegrityViolationException.class);
    }
}
