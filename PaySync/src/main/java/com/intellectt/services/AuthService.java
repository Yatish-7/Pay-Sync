package com.intellectt.services;

import com.intellectt.model.AuthResponse;
import com.intellectt.model.LoginRequest;
import com.intellectt.model.RegisterRequest;
import com.intellectt.model.UserResponse;

/**
 * Authentication operations. Implemented by {@code AuthServiceImpl}.
 */
public interface AuthService {

    /** Validate credentials and return a JWT plus basic user info. */
    AuthResponse login(LoginRequest request);

    /** Create a new authorized user (used by admins). */
    UserResponse register(RegisterRequest request);

    /** True when no users exist yet, so the first-run admin setup is needed. */
    boolean isSetupRequired();

    /** Create the first ADMIN, allowed only while the users table is empty. */
    UserResponse setupFirstAdmin(RegisterRequest request);
}
