package com.intellectt.services;

import com.intellectt.model.RegisterRequest;
import com.intellectt.model.User;
import com.intellectt.model.UserResponse;
import java.util.List;

/**
 * User management operations. Implemented by {@code UserServiceImpl}.
 */
public interface UserService {

    List<UserResponse> findAll();

    UserResponse create(RegisterRequest request);

    UserResponse setEnabled(Long id, boolean enabled);

    void delete(Long id);

    /** Loads the full entity (including password hash) for authentication. */
    User getByUsername(String username);
}
