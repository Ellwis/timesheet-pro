package ir.niopdc.timesheet.auth;

import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final JdbcClient jdbc;
    private final PasswordEncoder encoder;

    public AuthController(JdbcClient jdbc, PasswordEncoder encoder) {
        this.jdbc = jdbc;
        this.encoder = encoder;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, String> register(@Valid @RequestBody RegisterRequest request) {
        String username = request.username().trim();
        long count = jdbc.sql("SELECT COUNT(*) FROM app_user WHERE username=? COLLATE NOCASE")
                .param(username)
                .query(Long.class)
                .single();

        if (count > 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "این نام کاربری قبلاً ثبت شده است.");
        }

        jdbc.sql("INSERT INTO app_user(username,password_hash,display_name,created_at) VALUES(?,?,?,?)")
                .params(username, encoder.encode(request.password()), request.displayName().trim(), LocalDateTime.now().toString())
                .update();

        return Map.of("message", "ثبت‌نام با موفقیت انجام شد.");
    }

    @PostMapping("/login")
    public Map<String, Object> login(@Valid @RequestBody LoginRequest request, HttpSession session) {
        String username = request.username().trim();
        UserRow user = jdbc.sql("SELECT id,username,password_hash,display_name FROM app_user WHERE username=? COLLATE NOCASE")
                .param(username)
                .query((rs, rowNum) -> new UserRow(
                        rs.getLong("id"),
                        rs.getString("username"),
                        rs.getString("password_hash"),
                        rs.getString("display_name")
                ))
                .optional()
                .orElseThrow(() -> unauthorized());

        if (!encoder.matches(request.password(), user.passwordHash())) {
            throw unauthorized();
        }

        session.setAttribute(CurrentUser.USER_ID, user.id());
        session.setAttribute(CurrentUser.USERNAME, user.username());
        session.setMaxInactiveInterval(7 * 24 * 60 * 60);

        return userResponse(user);
    }

    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void logout(HttpSession session) {
        session.invalidate();
    }

    @GetMapping("/me")
    public Map<String, Object> me(HttpSession session) {
        long userId = requireSessionUserId(session);
        return jdbc.sql("SELECT id,username,display_name FROM app_user WHERE id=?")
                .param(userId)
                .query((rs, rowNum) -> Map.<String, Object>of(
                        "id", rs.getLong("id"),
                        "username", rs.getString("username"),
                        "displayName", rs.getString("display_name")
                ))
                .optional()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "کاربر پیدا نشد."));
    }

    private long requireSessionUserId(HttpSession session) {
        Object value = session.getAttribute(CurrentUser.USER_ID);
        if (value instanceof Number number) return number.longValue();
        throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "وارد حساب نشده‌اید.");
    }

    private ResponseStatusException unauthorized() {
        return new ResponseStatusException(HttpStatus.UNAUTHORIZED, "نام کاربری یا رمز عبور نادرست است.");
    }

    private Map<String, Object> userResponse(UserRow user) {
        return Map.of(
                "id", user.id(),
                "username", user.username(),
                "displayName", user.displayName()
        );
    }

    public record RegisterRequest(
            @NotBlank(message = "نام کاربری اجباری است.")
            @Pattern(regexp = "[A-Za-z0-9_.-]{3,40}", message = "نام کاربری باید ۳ تا ۴۰ کاراکتر انگلیسی باشد.")
            String username,
            @NotBlank(message = "رمز عبور اجباری است.")
            @Size(min = 4, max = 100, message = "رمز عبور باید حداقل ۴ کاراکتر باشد.")
            String password,
            @NotBlank(message = "نام و نام خانوادگی اجباری است.")
            @Size(max = 80, message = "نام و نام خانوادگی طولانی است.")
            String displayName
    ) {
    }

    public record LoginRequest(
            @NotBlank(message = "نام کاربری اجباری است.") String username,
            @NotBlank(message = "رمز عبور اجباری است.") String password
    ) {
    }

    public record UserRow(long id, String username, String passwordHash, String displayName) {
    }
}
