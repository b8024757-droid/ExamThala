package com.examthala.security;

import java.util.ArrayList;
import java.util.Collection;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

/**
 * Verified authenticated staff principal stored in the Spring SecurityContext.
 * Authorities include both ROLE_<CODE> and exact RBAC permission codes (e.g. users:manage).
 */
public class AuthenticatedUser implements UserDetails {

    private final String id;
    private final String email;
    private final String displayName;
    private final int tokenVersion;
    private final String primaryRoleCode;
    private final String primaryRoleName;
    private final List<String> roleCodes;
    private final List<String> permissionCodes;
    private final List<GrantedAuthority> authorities;

    public AuthenticatedUser(
            String id,
            String email,
            String displayName,
            int tokenVersion,
            String primaryRoleCode,
            String primaryRoleName,
            List<String> roleCodes,
            List<String> permissionCodes
    ) {
        this.id = id;
        this.email = email;
        this.displayName = displayName;
        this.tokenVersion = tokenVersion;
        this.primaryRoleCode = primaryRoleCode;
        this.primaryRoleName = primaryRoleName;
        this.roleCodes = List.copyOf(roleCodes);
        this.permissionCodes = List.copyOf(permissionCodes);

        Set<GrantedAuthority> granted = new LinkedHashSet<>();
        for (String roleCode : this.roleCodes) {
            granted.add(new SimpleGrantedAuthority("ROLE_" + roleCode));
        }
        for (String permission : this.permissionCodes) {
            granted.add(new SimpleGrantedAuthority(permission));
        }
        this.authorities = Collections.unmodifiableList(new ArrayList<>(granted));
    }

    public String getId() {
        return id;
    }

    public String getEmail() {
        return email;
    }

    public String getDisplayName() {
        return displayName;
    }

    public int getTokenVersion() {
        return tokenVersion;
    }

    public String getPrimaryRoleCode() {
        return primaryRoleCode;
    }

    public String getPrimaryRoleName() {
        return primaryRoleName;
    }

    public List<String> getRoleCodes() {
        return roleCodes;
    }

    public List<String> getPermissionCodes() {
        return permissionCodes;
    }

    public boolean hasRole(String roleCode) {
        return roleCodes.contains(roleCode);
    }

    public boolean hasPermission(String permissionCode) {
        return permissionCodes.contains(permissionCode);
    }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return authorities;
    }

    @Override
    public String getPassword() {
        return null;
    }

    @Override
    public String getUsername() {
        return email;
    }

    @Override
    public boolean isAccountNonExpired() {
        return true;
    }

    @Override
    public boolean isAccountNonLocked() {
        return true;
    }

    @Override
    public boolean isCredentialsNonExpired() {
        return true;
    }

    @Override
    public boolean isEnabled() {
        return true;
    }
}
