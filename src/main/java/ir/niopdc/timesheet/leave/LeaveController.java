package ir.niopdc.timesheet.leave;

import ir.niopdc.timesheet.auth.CurrentUser;
import ir.niopdc.timesheet.work.WorkCalculator;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.*;
import java.util.List;

@RestController
@RequestMapping("/api/leaves")
public class LeaveController {
    private final JdbcClient jdbc;
    private final CurrentUser currentUser;
    private final WorkCalculator calculator;

    public LeaveController(JdbcClient jdbc, CurrentUser currentUser, WorkCalculator calculator) {
        this.jdbc = jdbc;
        this.currentUser = currentUser;
        this.calculator = calculator;
    }

    @PostMapping
    @Transactional
    public LeaveView create(@Valid @RequestBody LeaveRequest r, HttpSession s) {
        long uid = currentUser.requireUserId(s);
        int minutes;
        if (r.type() == LeaveType.DAILY) {
            minutes = calculator.requiredMinutes();
        } else {
            if (r.startTime() == null || r.endTime() == null || !r.endTime().isAfter(r.startTime()))
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "بازه مرخصی ساعتی نامعتبر است.");
            minutes = Math.toIntExact(Duration.between(r.startTime(), r.endTime()).toMinutes());
        }
        jdbc.sql("INSERT INTO leave_request(user_id,leave_date,leave_type,start_time,end_time,minutes,description,created_at) VALUES(?,?,?,?,?,?,?,?)")
                .params(uid, r.date().toString(), r.type().name(), str(r.startTime()), str(r.endTime()), minutes, r.description(), LocalDateTime.now().toString()).update();
        long id = jdbc.sql("SELECT last_insert_rowid()").query(Long.class).single();
        return getOne(uid, id);
    }

    @GetMapping
    public List<LeaveView> list(@RequestParam LocalDate from, @RequestParam LocalDate to, HttpSession s) {
        long uid = currentUser.requireUserId(s);
        return jdbc.sql("SELECT * FROM leave_request WHERE user_id=? AND leave_date BETWEEN ? AND ? ORDER BY leave_date DESC,id DESC").params(uid, from.toString(), to.toString()).query((rs, n) -> map(rs)).list();
    }

    @DeleteMapping("/{id}")
    public void delete(@PathVariable long id, HttpSession s) {
        long uid = currentUser.requireUserId(s);
        if (jdbc.sql("DELETE FROM leave_request WHERE id=? AND user_id=?").params(id, uid).update() == 0)
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "مرخصی پیدا نشد.");
    }

    private LeaveView getOne(long uid, long id) {
        return jdbc.sql("SELECT * FROM leave_request WHERE id=? AND user_id=?").params(id, uid).query((rs, n) -> map(rs)).single();
    }

    private LeaveView map(java.sql.ResultSet rs) throws java.sql.SQLException {
        return new LeaveView(rs.getLong("id"), LocalDate.parse(rs.getString("leave_date")), LeaveType.valueOf(rs.getString("leave_type")), parse(rs.getString("start_time")), parse(rs.getString("end_time")), rs.getInt("minutes"), rs.getString("description"));
    }

    private static String str(Object v) {
        return v == null ? null : v.toString();
    }

    private static LocalTime parse(String v) {
        return v == null ? null : LocalTime.parse(v);
    }

    public enum LeaveType {HOURLY, DAILY}

    public record LeaveRequest(@NotNull LocalDate date, @NotNull LeaveType type, LocalTime startTime, LocalTime endTime,
                               @Size(max = 500) String description) {
    }

    public record LeaveView(long id, LocalDate date, LeaveType type, LocalTime startTime, LocalTime endTime,
                            int minutes, String description) {
    }
}
