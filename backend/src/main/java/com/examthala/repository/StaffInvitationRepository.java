package com.examthala.repository;

import com.examthala.entity.StaffInvitation;
import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface StaffInvitationRepository extends JpaRepository<StaffInvitation, String> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT si FROM StaffInvitation si JOIN FETCH si.user JOIN FETCH si.role WHERE si.tokenHash = :tokenHash")
    Optional<StaffInvitation> findByTokenHashForUpdate(@Param("tokenHash") String tokenHash);

    List<StaffInvitation> findByUserIdAndAcceptedAtIsNullAndRevokedAtIsNull(String userId);

    @Modifying
    @Query("UPDATE StaffInvitation si SET si.revokedAt = :now WHERE si.user.id = :userId AND si.acceptedAt IS NULL AND si.revokedAt IS NULL")
    int revokePendingForUser(@Param("userId") String userId, @Param("now") Instant now);
}
