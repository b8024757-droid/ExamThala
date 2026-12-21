package com.examthala.service;

import com.examthala.dto.PagedResponse;
import com.examthala.dto.cbt.AnswerOptionDto;
import com.examthala.dto.cbt.BulkCategorizeQuestionsRequest;
import com.examthala.dto.cbt.QuestionMediaAttachmentDto;
import com.examthala.dto.cbt.QuestionRequest;
import com.examthala.dto.cbt.QuestionResponse;
import com.examthala.entity.Examination;
import com.examthala.entity.Question;
import com.examthala.entity.QuestionOption;
import com.examthala.exception.BadRequestException;
import com.examthala.exception.ResourceNotFoundException;
import com.examthala.mapper.CbtMapper;
import com.examthala.repository.QuestionRepository;
import com.examthala.security.AuthenticatedUser;
import com.examthala.validation.SafeHttpUrlValidator;
import jakarta.persistence.criteria.Predicate;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Administrative question bank management service covering manual CRUD, bilingual options,
 * media attachment validation, duplication, archival, bulk categorization, and search.
 * PDF extraction itself is deferred to Phase 5.
 */
@Service
public class QuestionBankService {

    private static final Set<String> VALID_DIFFICULTIES = Set.of("easy", "moderate", "hard");
    private static final Set<String> VALID_LANGUAGES = Set.of("en", "ta", "bilingual");
    private static final Set<String> VALID_SOURCES = Set.of("manual", "pdf_import", "question_bank");
    private static final Set<String> VALID_VERIFICATION_STATUSES =
            Set.of("verified", "missing_answer", "needs_review", "extraction_error");
    private static final Map<String, String> SORT_FIELDS = Map.of(
            "updatedAt", "updatedAt",
            "createdAt", "createdAt",
            "subject", "subject",
            "topic", "topic",
            "difficulty", "difficulty",
            "verificationStatus", "verificationStatus",
            "marks", "marks"
    );

    private final QuestionRepository questionRepository;
    private final TaxonomyAndExamService taxonomyAndExamService;
    private final CbtMapper mapper;
    private final ContentQueryHelper queryHelper;
    private final AuditLogService auditLogService;
    private final SafeHttpUrlValidator urlValidator = new SafeHttpUrlValidator();

    public QuestionBankService(
            QuestionRepository questionRepository,
            TaxonomyAndExamService taxonomyAndExamService,
            CbtMapper mapper,
            ContentQueryHelper queryHelper,
            AuditLogService auditLogService
    ) {
        this.questionRepository = questionRepository;
        this.taxonomyAndExamService = taxonomyAndExamService;
        this.mapper = mapper;
        this.queryHelper = queryHelper;
        this.auditLogService = auditLogService;
    }

    @Transactional(readOnly = true)
    public PagedResponse<QuestionResponse> listQuestions(
            String examinationId,
            String subject,
            String topic,
            String difficulty,
            String language,
            String source,
            String verificationStatus,
            Boolean archived,
            String search,
            int page,
            int size,
            String sortBy,
            String sortDir
    ) {
        String normDifficulty = queryHelper.normalizeFilter(difficulty, VALID_DIFFICULTIES, "difficulty");
        String normLanguage = queryHelper.normalizeFilter(language, VALID_LANGUAGES, "language");
        String normSource = queryHelper.normalizeFilter(source, VALID_SOURCES, "source");
        String normStatus = queryHelper.normalizeFilter(
                verificationStatus, VALID_VERIFICATION_STATUSES, "verificationStatus");
        String normExamId = queryHelper.trimToNull(examinationId);
        String normSubject = queryHelper.trimToNull(subject);
        String normTopic = queryHelper.trimToNull(topic);
        String normSearch = queryHelper.normalizeSearchQuery(search);

        Pageable pageable = queryHelper.buildPageable(
                page, size, sortBy, sortDir, SORT_FIELDS, "updatedAt", Sort.Direction.DESC);

        Specification<Question> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (normExamId != null) {
                predicates.add(cb.equal(root.get("examination").get("id"), normExamId));
            }
            if (normSubject != null) {
                predicates.add(cb.like(cb.lower(root.get("subject")), queryHelper.escapeLikePattern(normSubject), '\\'));
            }
            if (normTopic != null) {
                predicates.add(cb.like(cb.lower(root.get("topic")), queryHelper.escapeLikePattern(normTopic), '\\'));
            }
            if (normDifficulty != null) {
                predicates.add(cb.equal(root.get("difficulty"), normDifficulty));
            }
            if (normLanguage != null) {
                predicates.add(cb.equal(root.get("language"), normLanguage));
            }
            if (normSource != null) {
                predicates.add(cb.equal(root.get("source"), normSource));
            }
            if (normStatus != null) {
                predicates.add(cb.equal(root.get("verificationStatus"), normStatus));
            }
            if (archived != null) {
                predicates.add(cb.equal(root.get("archived"), archived));
            }
            if (normSearch != null) {
                String pattern = queryHelper.escapeLikePattern(normSearch);
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("textEn")), pattern, '\\'),
                        cb.like(cb.lower(root.get("textTa")), pattern, '\\'),
                        cb.like(cb.lower(root.get("subject")), pattern, '\\'),
                        cb.like(cb.lower(root.get("topic")), pattern, '\\')
                ));
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };

        Page<Question> result = questionRepository.findAll(spec, pageable);
        List<QuestionResponse> content = result.getContent().stream()
                .map(mapper::toQuestionResponse)
                .toList();
        return new PagedResponse<>(
                content, result.getNumber(), result.getSize(), result.getTotalElements(), result.getTotalPages());
    }

    @Transactional(readOnly = true)
    public QuestionResponse getQuestion(String id) {
        return mapper.toQuestionResponse(findQuestionOrThrow(id));
    }

    @Transactional
    public QuestionResponse createQuestion(QuestionRequest request) {
        AuthenticatedUser actor = queryHelper.currentActor();
        Examination exam = taxonomyAndExamService.findExaminationOrThrow(request.examinationId());

        Question question = new Question();
        applyQuestionFields(question, request, exam, actor, true);

        Question saved = questionRepository.saveAndFlush(question);
        auditLogService.record(
                "QUESTION_CREATED",
                "question",
                saved.getId(),
                truncateForAudit(saved.getTextEn()),
                "Created question in subject '" + saved.getSubject() + "' with status '" + saved.getVerificationStatus() + "'."
        );
        return mapper.toQuestionResponse(saved);
    }

    @Transactional
    public QuestionResponse updateQuestion(String id, QuestionRequest request) {
        AuthenticatedUser actor = queryHelper.currentActor();
        Question question = findQuestionOrThrow(id);
        Examination exam = taxonomyAndExamService.findExaminationOrThrow(request.examinationId());

        // Clear existing options and flush to avoid unique constraint collision on (question_id, option_order)
        if (!question.getOptions().isEmpty()) {
            question.getOptions().clear();
            questionRepository.flush();
        }

        applyQuestionFields(question, request, exam, actor, false);
        Question saved = questionRepository.saveAndFlush(question);
        auditLogService.record(
                "QUESTION_UPDATED",
                "question",
                saved.getId(),
                truncateForAudit(saved.getTextEn()),
                "Updated question (status: '" + saved.getVerificationStatus() + "')."
        );
        return mapper.toQuestionResponse(saved);
    }

    @Transactional
    public QuestionResponse duplicateQuestion(String id) {
        AuthenticatedUser actor = queryHelper.currentActor();
        Question source = findQuestionOrThrow(id);

        Question copy = new Question();
        copy.setExamination(source.getExamination());
        copy.setSubject(source.getSubject());
        copy.setTopic(source.getTopic());
        copy.setDifficulty(source.getDifficulty());
        copy.setLanguage(source.getLanguage());
        copy.setSource("question_bank");
        copy.setPdfImportJobId(null);
        copy.setSourcePageNumber(null);
        copy.setTextEn(source.getTextEn() + " (Copy)");
        copy.setTextTa(source.getTextTa() != null && !source.getTextTa().isBlank()
                ? source.getTextTa() + " (நகல்)"
                : null);
        copy.setExplanationEn(source.getExplanationEn());
        copy.setExplanationTa(source.getExplanationTa());
        copy.setMarks(source.getMarks());
        copy.setNegativeMarks(source.getNegativeMarks());
        copy.setMediaType(source.getMediaType());
        copy.setMediaLabel(source.getMediaLabel());
        copy.setMediaContent(source.getMediaContent());
        copy.setMediaTableHeadersJson(source.getMediaTableHeadersJson());
        copy.setMediaTableRowsJson(source.getMediaTableRowsJson());
        copy.setDuplicateSimilarityPercent(null);
        copy.setExtractionWarning(null);
        copy.setArchived(false);
        copy.setCreatedByUserId(actor != null ? actor.getId() : null);
        copy.setUpdatedByUserId(actor != null ? actor.getId() : null);

        Map<String, String> optionIdMap = new HashMap<>();
        List<QuestionOption> copiedOptions = new ArrayList<>();
        for (QuestionOption srcOpt : source.getOptions()) {
            String newOptId = UUID.randomUUID().toString();
            optionIdMap.put(srcOpt.getId(), newOptId);

            QuestionOption optCopy = new QuestionOption();
            optCopy.setId(newOptId);
            optCopy.setQuestion(copy);
            optCopy.setOptionOrder(srcOpt.getOptionOrder());
            optCopy.setLabel(srcOpt.getLabel());
            optCopy.setTextEn(srcOpt.getTextEn());
            optCopy.setTextTa(srcOpt.getTextTa());
            copiedOptions.add(optCopy);
        }
        copy.setOptions(copiedOptions);

        String mappedCorrectId = source.getCorrectOptionId() != null
                ? optionIdMap.get(source.getCorrectOptionId())
                : null;
        copy.setCorrectOptionId(mappedCorrectId);
        // Copies start as needs_review (or missing_answer if no answer key exists) so reviewers confirm edits.
        copy.setVerificationStatus(mappedCorrectId != null ? "needs_review" : "missing_answer");

        Question saved = questionRepository.saveAndFlush(copy);
        auditLogService.record(
                "QUESTION_DUPLICATED",
                "question",
                saved.getId(),
                truncateForAudit(saved.getTextEn()),
                "Duplicated from question " + source.getId() + "."
        );
        return mapper.toQuestionResponse(saved);
    }

    @Transactional
    public QuestionResponse setArchived(String id, boolean archived) {
        AuthenticatedUser actor = queryHelper.currentActor();
        Question question = findQuestionOrThrow(id);
        question.setArchived(archived);
        question.setUpdatedByUserId(actor != null ? actor.getId() : null);
        Question saved = questionRepository.save(question);
        auditLogService.record(
                archived ? "QUESTION_ARCHIVED" : "QUESTION_RESTORED",
                "question",
                saved.getId(),
                truncateForAudit(saved.getTextEn()),
                archived ? "Archived question from active selection." : "Restored archived question."
        );
        return mapper.toQuestionResponse(saved);
    }

    @Transactional
    public QuestionResponse updateVerificationStatus(String id, String status, String extractionWarning) {
        AuthenticatedUser actor = queryHelper.currentActor();
        Question question = findQuestionOrThrow(id);
        String normalized = queryHelper.normalizeFilter(status, VALID_VERIFICATION_STATUSES, "verificationStatus");
        if (normalized == null) {
            throw new BadRequestException("Verification status is required.");
        }
        if ("verified".equals(normalized)) {
            if (question.getCorrectOptionId() == null || question.getCorrectOptionId().isBlank()) {
                throw new BadRequestException("Cannot mark a question as verified without a valid correctOptionId.");
            }
            boolean matchesOption = question.getOptions().stream()
                    .anyMatch(opt -> opt.getId().equals(question.getCorrectOptionId()));
            if (!matchesOption) {
                throw new BadRequestException("The configured correctOptionId does not match any option on this question.");
            }
            if (question.getOptions().size() < 2) {
                throw new BadRequestException("Verified questions must contain at least 2 answer options.");
            }
        }
        question.setVerificationStatus(normalized);
        question.setExtractionWarning(queryHelper.trimToNull(extractionWarning));
        question.setUpdatedByUserId(actor != null ? actor.getId() : null);

        Question saved = questionRepository.save(question);
        auditLogService.record(
                "QUESTION_VERIFICATION_UPDATED",
                "question",
                saved.getId(),
                truncateForAudit(saved.getTextEn()),
                "Set verification status to '" + normalized + "'."
        );
        return mapper.toQuestionResponse(saved);
    }

    @Transactional
    public int bulkCategorize(BulkCategorizeQuestionsRequest request) {
        AuthenticatedUser actor = queryHelper.currentActor();
        String subject = queryHelper.trimRequired(request.subject(), "Subject");
        String topic = queryHelper.trimRequired(request.topic(), "Topic");

        List<String> uniqueIds = request.questionIds().stream()
                .map(String::trim)
                .distinct()
                .toList();

        List<Question> questions = questionRepository.findAllById(uniqueIds);
        if (questions.size() != uniqueIds.size()) {
            throw new ResourceNotFoundException("One or more specified question IDs do not exist.");
        }
        String actorId = actor != null ? actor.getId() : null;
        for (Question q : questions) {
            q.setSubject(subject);
            q.setTopic(topic);
            q.setUpdatedByUserId(actorId);
        }
        questionRepository.saveAll(questions);
        auditLogService.record(
                "QUESTION_BULK_CATEGORIZED",
                "question",
                uniqueIds.get(0),
                "Bulk categorization (" + questions.size() + " questions)",
                "Recategorized " + questions.size() + " questions to '" + subject + " / " + topic + "'."
        );
        return questions.size();
    }

    Question findQuestionOrThrow(String id) {
        return questionRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Question not found: " + id));
    }

    private void applyQuestionFields(
            Question question,
            QuestionRequest request,
            Examination exam,
            AuthenticatedUser actor,
            boolean isCreate
    ) {
        String textEn = queryHelper.trimRequired(request.textEn(), "Question text in English");
        String textTa = queryHelper.trimToNull(request.textTa());
        String language = request.language().trim().toLowerCase(Locale.ROOT);
        String difficulty = request.difficulty().trim().toLowerCase(Locale.ROOT);
        String source = request.source() != null && !request.source().isBlank()
                ? request.source().trim().toLowerCase(Locale.ROOT)
                : "manual";

        if (!VALID_SOURCES.contains(source)) {
            throw new BadRequestException("Invalid question source: " + source);
        }

        if (request.marks() == null || request.marks().compareTo(BigDecimal.ZERO) <= 0) {
            throw new BadRequestException("Question marks must be greater than zero.");
        }
        if (request.negativeMarks() == null || request.negativeMarks().compareTo(BigDecimal.ZERO) < 0) {
            throw new BadRequestException("Negative marks cannot be negative.");
        }
        if (request.duplicateSimilarityPercent() != null
                && (request.duplicateSimilarityPercent().compareTo(BigDecimal.ZERO) < 0
                || request.duplicateSimilarityPercent().compareTo(BigDecimal.valueOf(100)) > 0)) {
            throw new BadRequestException("Duplicate similarity percent must be between 0 and 100.");
        }

        List<AnswerOptionDto> optionDtos = request.options();
        if (optionDtos == null || optionDtos.size() < 2 || optionDtos.size() > 6) {
            throw new BadRequestException("Questions must contain between 2 and 6 answer options.");
        }

        Set<String> seenEnglishTexts = new HashSet<>();
        Set<String> seenOptionIds = new HashSet<>();
        List<QuestionOption> builtOptions = new ArrayList<>(optionDtos.size());
        Map<String, String> incomingToResolvedOptionId = new HashMap<>();

        for (int i = 0; i < optionDtos.size(); i++) {
            AnswerOptionDto optDto = optionDtos.get(i);
            String optTextEn = queryHelper.trimRequired(optDto.textEn(), "Option " + (i + 1) + " English text");
            String normKey = optTextEn.toLowerCase(Locale.ROOT);
            if (!seenEnglishTexts.add(normKey)) {
                throw new BadRequestException("Duplicate answer option text detected: '" + optTextEn + "'.");
            }

            String incomingId = queryHelper.trimToNull(optDto.id());
            String resolvedId;
            if (incomingId != null) {
                if (incomingId.length() > 36 || !isUuidFormat(incomingId)) {
                    // Reject arbitrary non-UUID IDs so CHAR(36) stays valid and predictable.
                    resolvedId = UUID.randomUUID().toString();
                } else {
                    resolvedId = incomingId;
                }
                if (!seenOptionIds.add(incomingId)) {
                    throw new BadRequestException("Duplicate option ID supplied: " + incomingId);
                }
                incomingToResolvedOptionId.put(incomingId, resolvedId);
            } else {
                resolvedId = UUID.randomUUID().toString();
            }

            String label = queryHelper.trimToNull(optDto.label());
            if (label == null) {
                label = mapper.optionLabelForIndex(i);
            }

            QuestionOption option = new QuestionOption();
            option.setId(resolvedId);
            option.setQuestion(question);
            option.setOptionOrder(i + 1);
            option.setLabel(label);
            option.setTextEn(optTextEn);
            option.setTextTa(queryHelper.trimToNull(optDto.textTa()));
            builtOptions.add(option);
        }

        String requestedCorrectId = queryHelper.trimToNull(request.correctOptionId());
        String resolvedCorrectId = null;
        if (requestedCorrectId != null) {
            resolvedCorrectId = incomingToResolvedOptionId.getOrDefault(requestedCorrectId, requestedCorrectId);
            final String targetId = resolvedCorrectId;
            boolean validRef = builtOptions.stream().anyMatch(opt -> opt.getId().equals(targetId));
            if (!validRef) {
                throw new BadRequestException("correctOptionId must reference one of the supplied answer options.");
            }
        }

        String verificationStatus = request.verificationStatus() != null && !request.verificationStatus().isBlank()
                ? request.verificationStatus().trim().toLowerCase(Locale.ROOT)
                : (resolvedCorrectId != null ? "needs_review" : "missing_answer");
        if (!VALID_VERIFICATION_STATUSES.contains(verificationStatus)) {
            throw new BadRequestException("Invalid verification status: " + verificationStatus);
        }
        if ("verified".equals(verificationStatus) && resolvedCorrectId == null) {
            throw new BadRequestException("A verified question must specify a valid correctOptionId.");
        }

        applyMedia(question, request.media());

        question.setExamination(exam);
        question.setSubject(queryHelper.trimRequired(request.subject(), "Subject"));
        question.setTopic(queryHelper.trimRequired(request.topic(), "Topic"));
        question.setDifficulty(difficulty);
        question.setLanguage(language);
        question.setSource(source);
        question.setPdfImportJobId(queryHelper.trimToNull(request.pdfImportJobId()));
        question.setSourcePageNumber(request.sourcePageNumber());
        question.setTextEn(textEn);
        question.setTextTa(textTa);
        question.setCorrectOptionId(resolvedCorrectId);
        question.setExplanationEn(queryHelper.trimToNull(request.explanationEn()));
        question.setExplanationTa(queryHelper.trimToNull(request.explanationTa()));
        question.setMarks(request.marks());
        question.setNegativeMarks(request.negativeMarks());
        question.setVerificationStatus(verificationStatus);
        question.setDuplicateSimilarityPercent(request.duplicateSimilarityPercent());
        question.setExtractionWarning(queryHelper.trimToNull(request.extractionWarning()));
        if (request.isArchived() != null) {
            question.setArchived(request.isArchived());
        } else if (isCreate) {
            question.setArchived(false);
        }

        question.getOptions().addAll(builtOptions);

        String actorId = actor != null ? actor.getId() : null;
        if (isCreate) {
            question.setCreatedByUserId(actorId);
        }
        question.setUpdatedByUserId(actorId);
    }

    private void applyMedia(Question question, QuestionMediaAttachmentDto media) {
        if (media == null) {
            question.setMediaType(null);
            question.setMediaLabel(null);
            question.setMediaContent(null);
            question.setMediaTableHeadersJson(null);
            question.setMediaTableRowsJson(null);
            return;
        }
        String type = media.type().trim().toLowerCase(Locale.ROOT);
        String content = queryHelper.trimRequired(media.content(), "Media content");
        if ("image".equals(type) && !urlValidator.isValid(content, null)) {
            throw new BadRequestException("Image media content must be a valid http:// or https:// URL.");
        }
        if ("table".equals(type)) {
            if (media.tableHeaders() == null || media.tableHeaders().isEmpty()) {
                throw new BadRequestException("Table media attachments must include tableHeaders.");
            }
            if (media.tableRows() == null || media.tableRows().isEmpty()) {
                throw new BadRequestException("Table media attachments must include tableRows.");
            }
        }
        question.setMediaType(type);
        question.setMediaLabel(queryHelper.trimRequired(media.label(), "Media label"));
        question.setMediaContent(content);
        question.setMediaTableHeadersJson(
                media.tableHeaders() != null && !media.tableHeaders().isEmpty()
                        ? mapper.writeJson(media.tableHeaders())
                        : null
        );
        question.setMediaTableRowsJson(
                media.tableRows() != null && !media.tableRows().isEmpty()
                        ? mapper.writeJson(media.tableRows())
                        : null
        );
    }

    private boolean isUuidFormat(String value) {
        try {
            UUID.fromString(value);
            return true;
        } catch (IllegalArgumentException ex) {
            return false;
        }
    }

    private String truncateForAudit(String text) {
        if (text == null) {
            return "Question";
        }
        return text.length() <= 120 ? text : text.substring(0, 117) + "...";
    }
}
