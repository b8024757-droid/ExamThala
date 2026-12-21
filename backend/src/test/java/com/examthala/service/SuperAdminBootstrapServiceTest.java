package com.examthala.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.examthala.entity.BootstrapLock;
import com.examthala.entity.Role;
import com.examthala.entity.User;
import com.examthala.exception.BadRequestException;
import com.examthala.exception.ConflictException;
import com.examthala.repository.BootstrapLockRepository;
import com.examthala.repository.RoleRepository;
import com.examthala.repository.UserRepository;
import com.examthala.repository.UserRoleRepository;
import java.time.Instant;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

class SuperAdminBootstrapServiceTest {

    private BootstrapLockRepository lockRepository;
    private UserRepository userRepository;
    private RoleRepository roleRepository;
    private UserRoleRepository userRoleRepository;
    private SecurityAuditService securityAuditService;
    private SuperAdminBootstrapService service;

    @BeforeEach
    void setUp() {
        lockRepository = mock(BootstrapLockRepository.class);
        userRepository = mock(UserRepository.class);
        roleRepository = mock(RoleRepository.class);
        userRoleRepository = mock(UserRoleRepository.class);
        securityAuditService = mock(SecurityAuditService.class);
        service = new SuperAdminBootstrapService(
                lockRepository,
                userRepository,
                roleRepository,
                userRoleRepository,
                new BCryptPasswordEncoder(4),
                securityAuditService
        );
    }

    @Test
    void rejectsRepeatedBootstrapOnceLockCompleted() {
        BootstrapLock lock = new BootstrapLock();
        lock.setLockName(BootstrapLock.SUPER_ADMIN_LOCK);
        lock.setCompletedAt(Instant.now());
        when(lockRepository.findByLockNameForUpdate(BootstrapLock.SUPER_ADMIN_LOCK)).thenReturn(Optional.of(lock));

        assertThatThrownBy(() -> service.bootstrapInitialSuperAdmin("Root", "root@examthala.example", "StrongPass#2026!"))
                .isInstanceOf(ConflictException.class)
                .hasFieldOrPropertyWithValue("errorCode", "BOOTSTRAP_ALREADY_COMPLETED");
    }

    @Test
    void rejectsWeakBootstrapPassword() {
        assertThatThrownBy(() -> service.bootstrapInitialSuperAdmin("Root", "root@examthala.example", "weak"))
                .isInstanceOf(BadRequestException.class)
                .hasFieldOrPropertyWithValue("errorCode", "WEAK_PASSWORD");
    }

    @Test
    void createsSuperAdminAndMarksBootstrapLockCompleted() {
        BootstrapLock lock = new BootstrapLock();
        lock.setLockName(BootstrapLock.SUPER_ADMIN_LOCK);
        Role superAdminRole = new Role();
        superAdminRole.setId("r-super");
        superAdminRole.setCode("SUPER_ADMIN");
        superAdminRole.setName("Super Administrator");

        when(lockRepository.findByLockNameForUpdate(BootstrapLock.SUPER_ADMIN_LOCK)).thenReturn(Optional.of(lock));
        when(userRoleRepository.countActiveUsersByRoleCode("SUPER_ADMIN")).thenReturn(0L);
        when(userRepository.existsByEmailIgnoreCase("root@examthala.example")).thenReturn(false);
        when(roleRepository.findByCode("SUPER_ADMIN")).thenReturn(Optional.of(superAdminRole));
        when(userRepository.saveAndFlush(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            u.setId("u-root");
            return u;
        });

        User created = service.bootstrapInitialSuperAdmin("Root Admin", "root@examthala.example", "StrongPass#2026!");
        assertThat(created.getId()).isEqualTo("u-root");
        assertThat(created.getPasswordHash()).startsWith("$2");
        assertThat(lock.getCompletedAt()).isNotNull();
        assertThat(lock.getCompletedByUserId()).isEqualTo("u-root");
        verify(userRoleRepository).save(any());
        verify(securityAuditService).recordWithExplicitActorInTransaction(
                eq("u-root"), eq("root@examthala.example"), eq("SUPER_ADMIN"),
                eq("SUPER_ADMIN_BOOTSTRAPPED"), eq("user"), eq("u-root"), eq("u-root"),
                eq("SUCCESS"), any(String.class), isNull());
    }
}
