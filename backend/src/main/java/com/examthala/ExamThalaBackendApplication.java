package com.examthala;

import com.examthala.config.AppProperties;
import com.examthala.security.AuthSecurityProperties;
import com.examthala.security.CookieProperties;
import com.examthala.security.JwtProperties;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;

@SpringBootApplication
@EnableConfigurationProperties({
        AppProperties.class,
        JwtProperties.class,
        CookieProperties.class,
        AuthSecurityProperties.class
})
public class ExamThalaBackendApplication {

    public static void main(String[] args) {
        SpringApplication.run(ExamThalaBackendApplication.class, args);
    }
}
