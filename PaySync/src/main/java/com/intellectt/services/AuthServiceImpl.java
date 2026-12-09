package com.intellectt.services;

import com.intellectt.config.JwtService;
import com.intellectt.model.AuthResponse;
import com.intellectt.model.LoginRequest;
import com.intellectt.model.RegisterRequest;
import com.intellectt.model.User;
import com.intellectt.model.UserResponse;
import com.intellectt.repository.UserRepository;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

/**
 * Implementation of {@link AuthService}.
 */
@Service
public class AuthServiceImpl implements AuthService {

    private static final org.slf4j.Logger log =
            org.slf4j.LoggerFactory.getLogger(AuthServiceImpl.class);

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final UserService userService;

    public AuthServiceImpl(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            UserService userService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.userService = userService;
    }

    // Simple in-memory brute-force throttle: after MAX_ATTEMPTS failed logins for
    // an email within WINDOW_MS, further attempts are rejected until the window
    // passes. (For multi-instance deployments move this to a shared store.)
    private static final int MAX_ATTEMPTS = 5;
    private static final long WINDOW_MS = 15 * 60 * 1000L;
    private final ConcurrentHashMap<String, long[]> loginAttempts = new ConcurrentHashMap<>();

    private void checkRateLimit(String key) {
        long[] rec = loginAttempts.get(key);
        if (rec != null && rec[0] >= MAX_ATTEMPTS
                && System.currentTimeMillis() - rec[1] < WINDOW_MS) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                    "Too many login attempts. Please wait a few minutes and try again.");
        }
    }

    private void recordFailure(String key) {
        long now = System.currentTimeMillis();
        loginAttempts.compute(key, (k, rec) ->
                (rec == null || now - rec[1] >= WINDOW_MS)
                        ? new long[] {1, now}
                        : new long[] {rec[0] + 1, rec[1]});
    }

    @Override
    public AuthResponse login(LoginRequest request) {
        String key = request.getEmail() == null ? "" : request.getEmail().trim().toLowerCase();
        log.info("Login attempt for '{}'", key);
        checkRateLimit(key);

        var userOpt = userRepository.findByEmail(request.getEmail().trim());
        if (userOpt.isEmpty()) {
            recordFailure(key);
            log.warn("Login failed (no such user) for '{}'", key);
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid email or password");
        }
        User user = userOpt.get();

        if (!user.isEnabled()) {
            log.warn("Login blocked (disabled account) for '{}'", key);
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Account is disabled");
        }
        if (!passwordEncoder.matches(request.getPassword(), user.getPassword())) {
            recordFailure(key);
            log.warn("Login failed (bad password) for '{}'", key);
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid email or password");
        }

        loginAttempts.remove(key); // success clears the counter
        log.info("Login success for '{}' (role={})", key, user.getRole());

        // Identity (token subject, audit, row stamps) is the email.
        String token = jwtService.generateToken(user.getId(), user.getEmail(), user.getRole());
        return new AuthResponse(
                token,
                user.getId(),
                user.getEmail(),
                user.getEmail(),
                user.getRole());
    }

    @Override
    public UserResponse register(RegisterRequest request) {
        return userService.create(request);
    }

    @Override
    public boolean isSetupRequired() {
        return userRepository.count() == 0;
    }

    @Override
    public UserResponse setupFirstAdmin(RegisterRequest request) {
        if (userRepository.count() > 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Setup already completed. Ask an admin to add new users.");
        }
        // The very first account is always an ADMIN, regardless of input.
        request.setRole("ADMIN");
        return userService.create(request);
    }
}
