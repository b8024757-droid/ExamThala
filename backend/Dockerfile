# =============================================================================
# ExamThala Backend — Production Multi-Stage Dockerfile
# Builds the Spring Boot 4.2.1 (Java 21 LTS) API and installs local English +
# Tamil Tesseract OCR models (no external paid OCR/AI service required).
# =============================================================================

# --- Stage 1: Build executable JAR with the pinned Maven Wrapper -------------
FROM eclipse-temurin:21-jdk-jammy AS build

WORKDIR /workspace

# Copy Maven wrapper and pom.xml first for better dependency layer caching
COPY .mvn/ .mvn/
COPY mvnw pom.xml ./
RUN chmod +x mvnw && ./mvnw -B -q dependency:go-offline

# Copy backend source and Flyway V1-V9 migrations, then package JAR
COPY src/ src/
RUN ./mvnw -B clean package -DskipTests \
    && rm -f target/*.jar.original \
    && mv target/*.jar target/app.jar

# --- Stage 2: Hardened JRE 21 runtime with local Tesseract eng+tam OCR -------
FROM eclipse-temurin:21-jre-jammy AS runtime

RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        ca-certificates \
        curl \
        tesseract-ocr \
        tesseract-ocr-eng \
        tesseract-ocr-tam \
    && rm -rf /var/lib/apt/lists/* \
    && tesseract --list-langs | grep -qx 'eng' \
    && tesseract --list-langs | grep -qx 'tam'

# Create unprivileged application user and isolated persistent storage roots
RUN groupadd --system --gid 10001 examthala \
    && useradd --system --uid 10001 --gid examthala --home-dir /app --shell /usr/sbin/nologin examthala \
    && mkdir -p /app /var/lib/examthala/pdf-imports /var/lib/examthala/study-resources \
    && chown -R examthala:examthala /app /var/lib/examthala

WORKDIR /app

COPY --from=build --chown=examthala:examthala /workspace/target/app.jar /app/app.jar

USER examthala

ENV SPRING_PROFILES_ACTIVE=prod \
    SERVER_PORT=8080 \
    PDF_STORAGE_BASE_DIR=/var/lib/examthala/pdf-imports \
    STUDY_RESOURCE_STORAGE_BASE_DIR=/var/lib/examthala/study-resources \
    PDF_OCR_ENABLED=true \
    PDF_OCR_EXECUTABLE=tesseract \
    PDF_OCR_LANGUAGES=eng+tam \
    JAVA_OPTS="-XX:MaxRAMPercentage=75.0 -Djava.security.egd=file:/dev/./urandom -Dfile.encoding=UTF-8 -Duser.timezone=UTC"

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
    CMD curl -sf http://127.0.0.1:${SERVER_PORT}/api/v1/health | grep -q '"UP"' || exit 1

ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar /app/app.jar"]
