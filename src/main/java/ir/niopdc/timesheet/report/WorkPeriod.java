package ir.niopdc.timesheet.report;

import java.time.LocalDate;

public record WorkPeriod(LocalDate from, LocalDate to) {

    public static WorkPeriod containing(LocalDate date) {
        LocalDate from;
        if (date.getDayOfMonth() >= 20) {
            from = date.withDayOfMonth(20);
        } else {
            from = date.minusMonths(1).withDayOfMonth(20);
        }
        return new WorkPeriod(from, from.plusMonths(1).minusDays(1));
    }
}
