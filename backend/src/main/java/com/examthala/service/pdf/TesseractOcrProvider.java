package com.examthala.service.pdf;

import com.examthala.config.AppProperties;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.TimeUnit;
import javax.imageio.ImageIO;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.rendering.ImageType;
import org.apache.pdfbox.rendering.PDFRenderer;
import org.springframework.stereotype.Service;

/**
 * Safe local Tesseract OCR provider using direct ProcessBuilder argument arrays
 * (zero shell invocation or command interpolation). Supports English and Tamil models.
 */
@Service
public class TesseractOcrProvider implements OcrProvider {

    private static final Set<String> ALLOWED_LANG_MODELS = Set.of("eng", "tam", "eng+tam", "tam+eng");
    private static final int PROBE_TIMEOUT_SECONDS = 5;

    private final AppProperties appProperties;

    public TesseractOcrProvider(AppProperties appProperties) {
        this.appProperties = appProperties;
    }

    @Override
    public OcrAvailability checkAvailability(String languageSupport) {
        AppProperties.PdfProperties props = appProperties.pdf();
        if (props != null && !props.effectiveOcrEnabled()) {
            return OcrAvailability.unavailable("OCR is disabled by configuration (PDF_OCR_ENABLED=false).");
        }
        String executable = props != null ? props.effectiveOcrExecutable() : "tesseract";
        String requestedLang = resolveTesseractLanguage(languageSupport, props);

        try {
            ProcessResult versionResult = runCommand(List.of(executable, "--version"), PROBE_TIMEOUT_SECONDS);
            if (versionResult.timedOut() || versionResult.exitCode() != 0) {
                return OcrAvailability.unavailable(
                        "Tesseract OCR executable is unavailable on this server. Install Tesseract OCR with English/Tamil data to process scanned PDFs."
                );
            }

            ProcessResult langResult = runCommand(List.of(executable, "--list-langs"), PROBE_TIMEOUT_SECONDS);
            if (!langResult.timedOut() && langResult.exitCode() == 0) {
                Set<String> installed = parseInstalledLanguages(langResult.output());
                for (String needed : requestedLang.split("\\+")) {
                    if (!installed.contains(needed)) {
                        return OcrAvailability.unavailable(
                                "Tesseract OCR is installed, but language model '" + needed + "' is missing."
                        );
                    }
                }
            }
            return OcrAvailability.ok("Tesseract OCR available (" + requestedLang + ").");
        } catch (IOException ex) {
            return OcrAvailability.unavailable(
                    "Tesseract OCR is not installed on this server. Scanned pages require manual entry or local Tesseract installation."
            );
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            return OcrAvailability.unavailable("OCR availability check was interrupted.");
        }
    }

    @Override
    public OcrResult extractPageText(PDDocument document, int pageIndexZeroBased, String languageSupport) {
        AppProperties.PdfProperties props = appProperties.pdf();
        if (props != null && !props.effectiveOcrEnabled()) {
            return OcrResult.unavailable("OCR is disabled by configuration (PDF_OCR_ENABLED=false).");
        }

        String executable = props != null ? props.effectiveOcrExecutable() : "tesseract";
        int dpi = props != null ? props.effectiveOcrDpi() : 200;
        int pageTimeout = props != null ? props.effectiveOcrPageTimeoutSeconds() : 30;
        String langModel = resolveTesseractLanguage(languageSupport, props);

        Path tempPng = null;
        try {
            PDFRenderer renderer = new PDFRenderer(document);
            BufferedImage image = renderer.renderImageWithDPI(pageIndexZeroBased, dpi, ImageType.GRAY);
            tempPng = Files.createTempFile("examthala-ocr-p" + (pageIndexZeroBased + 1) + "-", ".png");
            boolean written = ImageIO.write(image, "png", tempPng.toFile());
            image.flush();
            if (!written) {
                return OcrResult.failed("Failed to render scanned PDF page to PNG for OCR.");
            }

            // Direct argument array — no shell invocation, no interpolation.
            List<String> cmd = List.of(
                    executable,
                    tempPng.toAbsolutePath().toString(),
                    "stdout",
                    "-l",
                    langModel,
                    "--oem",
                    "1",
                    "--psm",
                    "6"
            );
            ProcessResult res = runCommand(cmd, pageTimeout);
            if (res.timedOut()) {
                return OcrResult.failed("OCR timed out after " + pageTimeout + "s on page " + (pageIndexZeroBased + 1) + ".");
            }
            if (res.exitCode() != 0) {
                return OcrResult.failed("OCR failed on page " + (pageIndexZeroBased + 1) + " (exit code " + res.exitCode() + ").");
            }
            String text = res.output() != null ? res.output().trim() : "";
            return OcrResult.completed(text, "Processed via local Tesseract OCR (" + langModel + ", " + dpi + " DPI). Verify glyph accuracy.");
        } catch (IOException ex) {
            return OcrResult.unavailable(
                    "Tesseract OCR could not run for page " + (pageIndexZeroBased + 1) + ". Ensure Tesseract and language packs (" + langModel + ") are installed."
            );
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            return OcrResult.failed("OCR interrupted on page " + (pageIndexZeroBased + 1) + ".");
        } catch (OutOfMemoryError err) {
            return OcrResult.failed("OCR exceeded memory limits on page " + (pageIndexZeroBased + 1) + ". Lower PDF_OCR_DPI or split the PDF.");
        } finally {
            if (tempPng != null) {
                try {
                    Files.deleteIfExists(tempPng);
                } catch (IOException ignored) {
                    // Best-effort temp file cleanup
                }
            }
        }
    }

    String resolveTesseractLanguage(String languageSupport, AppProperties.PdfProperties props) {
        String configured = props != null ? props.effectiveOcrLanguages() : "eng+tam";
        if (languageSupport == null || languageSupport.isBlank()) {
            return sanitizeLangModel(configured);
        }
        return switch (languageSupport.trim().toLowerCase(Locale.ROOT)) {
            case "en" -> "eng";
            case "ta" -> sanitizeLangModel(configured.contains("tam") ? "tam+eng" : "tam");
            default -> sanitizeLangModel(configured);
        };
    }

    private String sanitizeLangModel(String candidate) {
        String norm = candidate != null ? candidate.trim().toLowerCase(Locale.ROOT) : "eng+tam";
        return ALLOWED_LANG_MODELS.contains(norm) ? norm : "eng+tam";
    }

    private Set<String> parseInstalledLanguages(String output) {
        Set<String> langs = new HashSet<>();
        if (output == null) {
            return langs;
        }
        for (String line : output.split("\\R")) {
            String trimmed = line.trim().toLowerCase(Locale.ROOT);
            if (!trimmed.isEmpty() && !trimmed.startsWith("list of available")) {
                langs.add(trimmed);
            }
        }
        return langs;
    }

    private ProcessResult runCommand(List<String> command, int timeoutSeconds)
            throws IOException, InterruptedException {
        ProcessBuilder pb = new ProcessBuilder(command);
        pb.redirectErrorStream(true);
        Process process = pb.start();
        ByteArrayOutputStream buffer = new ByteArrayOutputStream();

        Thread reader = new Thread(() -> {
            try (InputStream in = process.getInputStream()) {
                byte[] chunk = new byte[4096];
                int read;
                // Cap captured stdout to 2 MB to avoid unbounded memory usage.
                int maxBytes = 2 * 1024 * 1024;
                while ((read = in.read(chunk)) != -1 && buffer.size() < maxBytes) {
                    int toWrite = Math.min(read, maxBytes - buffer.size());
                    buffer.write(chunk, 0, toWrite);
                }
            } catch (IOException ignored) {
                // Process terminated
            }
        });
        reader.setDaemon(true);
        reader.start();

        boolean finished = process.waitFor(timeoutSeconds, TimeUnit.SECONDS);
        if (!finished) {
            process.destroyForcibly();
            reader.join(1000);
            return new ProcessResult(-1, true, "");
        }
        reader.join(2000);
        return new ProcessResult(process.exitValue(), false, buffer.toString(StandardCharsets.UTF_8));
    }

    private record ProcessResult(int exitCode, boolean timedOut, String output) {}
}
