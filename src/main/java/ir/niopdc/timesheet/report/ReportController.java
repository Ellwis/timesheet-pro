package ir.niopdc.timesheet.report;

import ir.niopdc.timesheet.auth.CurrentUser;
import ir.niopdc.timesheet.work.TimesheetController;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import org.springframework.web.bind.annotation.*;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/reports")
public class ReportController {
    @GetMapping("/current-period")
    public WorkPeriod currentPeriod() {
        return WorkPeriod.containing(LocalDate.now());
    }

    private final TimesheetController timesheet;
    private final CurrentUser currentUser;

    public ReportController(TimesheetController timesheet, CurrentUser currentUser) {
        this.timesheet = timesheet;
        this.currentUser = currentUser;
    }

    @GetMapping("/summary")
    public Summary summary(@RequestParam LocalDate from, @RequestParam LocalDate to, HttpSession s) {
        List<TimesheetController.DayView> days = timesheet.range(from, to, s);
        return new Summary(days.stream().mapToInt(TimesheetController.DayView::workedMinutes).sum(), days.stream().mapToInt(TimesheetController.DayView::leaveMinutes).sum(), days.stream().mapToInt(TimesheetController.DayView::overtimeMinutes).sum(), days.stream().mapToInt(TimesheetController.DayView::shortageMinutes).sum(), days.stream().mapToInt(TimesheetController.DayView::lateMinutes).sum(), days);
    }

    @GetMapping(value = "/csv", produces = "text/csv;charset=UTF-8")
    public void csv(@RequestParam LocalDate from, @RequestParam LocalDate to, HttpSession s, HttpServletResponse response) throws IOException {
        currentUser.requireUserId(s);
        List<TimesheetController.DayView> days = timesheet.range(from, to, s);
        response.setHeader("Content-Disposition", "attachment; filename=timesheet-" + from + "-" + to + ".csv");
        StringBuilder b = new StringBuilder("\uFEFFdate,check_in,check_out,worked_minutes,leave_minutes,overtime_minutes,shortage_minutes,late_minutes,note\n");
        for (var d : days)
            b.append(d.date()).append(',').append(n(d.checkIn())).append(',').append(n(d.checkOut())).append(',').append(d.workedMinutes()).append(',').append(d.leaveMinutes()).append(',').append(d.overtimeMinutes()).append(',').append(d.shortageMinutes()).append(',').append(d.lateMinutes()).append(',').append(q(d.note())).append('\n');
        response.getOutputStream().write(b.toString().getBytes(StandardCharsets.UTF_8));
    }

    private static String n(Object v) {
        return v == null ? "" : v.toString();
    }

    private static String q(String v) {
        return v == null ? "" : "\"" + v.replace("\"", "\"\"") + "\"";
    }

    public record Summary(int workedMinutes, int leaveMinutes, int overtimeMinutes, int shortageMinutes,
                          int lateMinutes, List<TimesheetController.DayView> days) {
    }
}
