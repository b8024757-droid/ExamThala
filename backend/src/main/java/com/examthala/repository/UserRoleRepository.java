package com.examthala.repository;

import com.examthala.entity.UserRole;
import com.examthala.entity.UserRoleId;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface UserRoleRepository extends JpaRepository<UserRole, UserRoleId> {

    @Query("SELECT ur FROM UserRole ur JOIN FETCH ur.role r LEFT JOIN FETCH r.permissions WHERE ur.user.id = :userId ORDER BY ur.primary DESC")
    List<UserRole> findByUserIdWithRolesAndPermissions(@Param("userId") String userId);

    @Query("SELECT ur FROM UserRole ur JOIN FETCH ur.role r LEFT JOIN FETCH r.permissions WHERE ur.user.id IN :userIds ORDER BY ur.primary DESC")
    List<UserRole> findByUserIdInWithRolesAndPermissions(@Param("userIds") List<String> userIds);

    @Query("SELECT COUNT(DISTINCT ur.user.id) FROM UserRole ur WHERE ur.role.code = :roleCode AND ur.user.status = 'active' AND ur.user.deletedAt IS NULL")
    long countActiveUsersByRoleCode(@Param("roleCode") String roleCode);

    @Query("SELECT ur.user.id FROM UserRole ur WHERE ur.role.id = :roleId")
    List<String> findUserIdsByRoleId(@Param("roleId") String roleId);

    void deleteByUserId(String userId);
}
