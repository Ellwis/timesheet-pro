package ir.niopdc.timesheet.work;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.LocalTime;

@Component
public class WorkCalculator {
    private final int requiredMinutes;
    private final LocalTime flexEnd;

    public WorkCalculator(@Value("${app.work.required-minutes:528}") int requiredMinutes,
                          @Value("${app.work.flex-end:09:00}") LocalTime flexEnd) {
        this.requiredMinutes = requiredMinutes;
        this.flexEnd = flexEnd;
    }

    public Result calculate(LocalTime checkIn, LocalTime checkOut, int leaveMinutes) {
        int worked = 0;
        if (checkIn != null && checkOut != null) {
            if (checkOut.isBefore(checkIn)) throw new IllegalArgumentException("ساعت خروج نمی‌تواند قبل از ورود باشد.");
            worked = Math.toIntExact(Duration.between(checkIn, checkOut).toMinutes());
        }
        int credited = Math.min(requiredMinutes, Math.max(0, leaveMinutes));
        int total = worked + credited;
        int overtime = Math.max(0, total - requiredMinutes);
        int shortage = Math.max(0, requiredMinutes - total);
        int late = checkIn == null || !checkIn.isAfter(flexEnd) ? 0 : Math.toIntExact(Duration.between(flexEnd, checkIn).toMinutes());
        return new Result(worked, credited, total, overtime, shortage, late, requiredMinutes);
    }

    public int requiredMinutes() {
        return requiredMinutes;
    }

    public record Result(int workedMinutes, int leaveMinutes, int creditedMinutes, int overtimeMinutes,
                         int shortageMinutes, int lateMinutes, int requiredMinutes) {
    }
}
