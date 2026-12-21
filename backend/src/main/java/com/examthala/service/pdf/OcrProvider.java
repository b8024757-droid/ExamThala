package com.examthala.service.pdf;

import org.apache.pdfbox.pdmodel.PDDocument;

/**
 * Abstraction for local, non-cloud OCR engines (Tesseract OCR implementation provided).
 * No external paid AI or cloud OCR services are required.
 */
public interface OcrProvider {

    OcrAvailability checkAvailability(String languageSupport);

    OcrResult extractPageText(PDDocument document, int pageIndexZeroBased, String languageSupport);

    record OcrAvailability(boolean available, String message) {
        public static OcrAvailability ok(String message) {
            return new OcrAvailability(true, message);
        }

        public static OcrAvailability unavailable(String message) {
            return new OcrAvailability(false, message);
        }
    }

    record OcrResult(String status, String text, String note) {
        public static OcrResult completed(String text, String note) {
            return new OcrResult("completed", text != null ? text : "", note);
        }

        public static OcrResult unavailable(String note) {
            return new OcrResult("unavailable", "", note);
        }

        public static OcrResult failed(String note) {
            return new OcrResult("failed", "", note);
        }

        public static OcrResult skipped(String note) {
            return new OcrResult("skipped", "", note);
        }
    }
}
