package ir.niopdc.timesheet.work;

import ir.niopdc.timesheet.auth.CurrentUser;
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
import java.util.*;

@RestController
@RequestMapping("/api/timesheet")
public class TimesheetController {
    private final JdbcClient jdbc;
    private final CurrentUser currentUser;
    private final WorkCalculator calculator;

    public TimesheetController(JdbcClient jdbc, CurrentUser currentUser, WorkCalculator calculator) {
        this.jdbc = jdbc;
        this.currentUser = currentUser;
        this.calculator = calculator;
    }

    @PostMapping("/check-in")
    @Transactional
    public DayView checkIn(HttpSession session) {
        long userId = currentUser.requireUserId(session);
        LocalDate date = LocalDate.now();
        LocalTime now = LocalTime.now().withSecond(0).withNano(0);
        jdbc.sql("INSERT INTO time_entry(user_id,work_date,check_in,created_at,updated_at) VALUES(?,?,?,?,?) ON CONFLICT(user_id,work_date) DO UPDATE SET check_in=excluded.check_in,updated_at=excluded.updated_at")
                .params(userId, date.toString(), now.toString(), LocalDateTime.now().toString(), LocalDateTime.now().toString()).update();
        return day(userId, date);
    }

    @PostMapping("/check-out")
    @Transactional
    public DayView checkOut(HttpSession session) {
        long userId = currentUser.requireUserId(session);
        LocalDate date = LocalDate.now();
        int updated = jdbc.sql("UPDATE time_entry SET check_out=?,updated_at=? WHERE user_id=? AND work_date=? AND check_in IS NOT NULL")
                .params(LocalTime.now().withSecond(0).withNano(0).toString(), LocalDateTime.now().toString(), userId, date.toString()).update();
        if (updated == 0) throw new ResponseStatusException(HttpStatus.CONFLICT, "ابتدا ورود را ثبت کنید.");
        return day(userId, date);
    }

    @PutMapping("/{date}")
    @Transactional
    public DayView save(@PathVariable LocalDate date, @Valid @RequestBody SaveDayRequest req, HttpSession session) {
        long userId = currentUser.requireUserId(session);
        if (req.checkIn() != null && req.checkOut() != null && req.checkOut().isBefore(req.checkIn()))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "خروج قبل از ورود معتبر نیست.");
        String now = LocalDateTime.now().toString();
        jdbc.sql("INSERT INTO time_entry(user_id,work_date,check_in,check_out,note,created_at,updated_at) VALUES(?,?,?,?,?,?,?) ON CONFLICT(user_id,work_date) DO UPDATE SET check_in=excluded.check_in,check_out=excluded.check_out,note=excluded.note,updated_at=excluded.updated_at")
                .params(userId, date.toString(), str(req.checkIn()), str(req.checkOut()), req.note(), now, now).update();
        return day(userId, date);
    }

    @GetMapping("/{date}")
    public DayView get(@PathVariable LocalDate date, HttpSession s) {
        return day(currentUser.requireUserId(s), date);
    }

    @GetMapping
    public List<DayView> range(@RequestParam LocalDate from, @RequestParam LocalDate to, HttpSession s) {
        if (to.isBefore(from) || Duration.between(from.atStartOfDay(), to.plusDays(1).atStartOfDay()).toDays() > 370)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "بازه گزارش نامعتبر است.");
        long uid = currentUser.requireUserId(s);
        List<DayView> out = new ArrayList<>();
        for (LocalDate d = from; !d.isAfter(to); d = d.plusDays(1)) out.add(day(uid, d));
        return out;
    }

    private DayView day(long uid, LocalDate date) {
        Entry e = jdbc.sql("SELECT id,check_in,check_out,note FROM time_entry WHERE user_id=? AND work_date=?").params(uid, date.toString())
                .query((rs, n) -> new Entry(rs.getLong("id"), time(rs.getString("check_in")), time(rs.getString("check_out")), rs.getString("note"))).optional().orElse(new Entry(null, null, null, null));
        int leave = jdbc.sql("SELECT COALESCE(SUM(minutes),0) FROM leave_request WHERE user_id=? AND leave_date=?").params(uid, date.toString()).query(Integer.class).single();
        var r = calculator.calculate(e.checkIn(), e.checkOut(), leave);
        return new DayView(date, e.id(), e.checkIn(), e.checkOut(), e.note(), r.workedMinutes(), r.leaveMinutes(), r.creditedMinutes(), r.overtimeMinutes(), r.shortageMinutes(), r.lateMinutes(), r.requiredMinutes());
    }

    private static LocalTime time(String v) {
        return v == null ? null : LocalTime.parse(v);
    }

    private static String str(Object v) {
        return v == null ? null : v.toString();
    }

    public record SaveDayRequest(LocalTime checkIn, LocalTime checkOut, @Size(max = 500) String note) {
    }

    record Entry(Long id, LocalTime checkIn, LocalTime checkOut, String note) {
    }

    public record DayView(LocalDate date, Long id, LocalTime checkIn, LocalTime checkOut, String note,
                          int workedMinutes, int leaveMinutes, int creditedMinutes, int overtimeMinutes,
                          int shortageMinutes, int lateMinutes, int requiredMinutes) {
    }
}
