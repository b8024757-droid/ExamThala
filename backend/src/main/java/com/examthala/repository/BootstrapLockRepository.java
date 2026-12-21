package com.examthala.repository;

import com.examthala.entity.BootstrapLock;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface BootstrapLockRepository extends JpaRepository<BootstrapLock, String> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT b FROM BootstrapLock b WHERE b.lockName = :lockName")
    Optional<BootstrapLock> findByLockNameForUpdate(@Param("lockName") String lockName);
}
