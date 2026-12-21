package com.examthala.service;

import com.examthala.entity.User;
import java.io.Console;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

/**
 * Explicitly invoked one-time Super Admin provisioning runner.
 * Strictly disabled during normal application startup. Activates only when:
 *   BOOTSTRAP_SUPER_ADMIN_ENABLED=true
 * (or --app.security.auth.bootstrap-super-admin-enabled=true).
 *
 * Accepts credentials either interactively via System.console() (masked password input)
 * or via protected environment variables:
 *   BOOTSTRAP_ADMIN_NAME, BOOTSTRAP_ADMIN_EMAIL, BOOTSTRAP_ADMIN_PASSWORD.
 * Credentials are never logged.
 */
@Component
@ConditionalOnProperty(prefix = "app.security.auth", name = "bootstrap-super-admin-enabled", havingValue = "true")
public class SuperAdminBootstrapRunner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(SuperAdminBootstrapRunner.class);

    private final SuperAdminBootstrapService bootstrapService;

    public SuperAdminBootstrapRunner(SuperAdminBootstrapService bootstrapService) {
        this.bootstrapService = bootstrapService;
    }

    @Override
    public void run(ApplicationArguments args) {
        String name = System.getenv("BOOTSTRAP_ADMIN_NAME");
        String email = System.getenv("BOOTSTRAP_ADMIN_EMAIL");
        String password = System.getenv("BOOTSTRAP_ADMIN_PASSWORD");

        if (isBlank(name) || isBlank(email) || isBlank(password)) {
            Console console = System.console();
            if (console == null) {
                throw new IllegalStateException(
                        "BOOTSTRAP_SUPER_ADMIN_ENABLED=true requires either an interactive console "
                                + "or BOOTSTRAP_ADMIN_NAME, BOOTSTRAP_ADMIN_EMAIL, and BOOTSTRAP_ADMIN_PASSWORD environment variables.");
            }
            console.printf("%n=== ExamThala One-Time Super Admin Bootstrap ===%n");
            if (isBlank(name)) {
                name = console.readLine("Display name: ");
            }
            if (isBlank(email)) {
                email = console.readLine("Email address: ");
            }
            if (isBlank(password)) {
                char[] pwdChars = console.readPassword("Password (12-128 chars, mixed case + digit + symbol): ");
                char[] confirmChars = console.readPassword("Confirm password: ");
                String pwd = pwdChars != null ? new String(pwdChars) : "";
                String confirm = confirmChars != null ? new String(confirmChars) : "";
                if (!pwd.equals(confirm)) {
                    throw new IllegalStateException("Passwords do not match. Bootstrap aborted.");
                }
                password = pwd;
            }
        }

        User created = bootstrapService.bootstrapInitialSuperAdmin(name, email, password);
        log.info(
                "Initial Super Admin provisioning completed for userId={}. "
                        + "Set BOOTSTRAP_SUPER_ADMIN_ENABLED=false and clear BOOTSTRAP_ADMIN_* variables before normal operation.",
                created.getId());
    }

    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
