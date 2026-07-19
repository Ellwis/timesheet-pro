package ir.niopdc.timesheet.auth;

import jakarta.servlet.http.HttpSession;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

@Component
public class CurrentUser {
    public static final String USER_ID = "USER_ID";
    public static final String USERNAME = "USERNAME";

    public long requireUserId(HttpSession session) {
        Object value = session.getAttribute(USER_ID);
        if (value instanceof Number number) return number.longValue();
        throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "وارد حساب نشده‌اید.");
    }
}
