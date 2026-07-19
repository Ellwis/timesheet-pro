package ir.niopdc.timesheet.report;

import org.junit.jupiter.api.Test;

import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;

class WorkPeriodTest {

    @Test
    void dateOnOrAfterTwentiethUsesCurrentMonth() {
        WorkPeriod period = WorkPeriod.containing(LocalDate.of(2026, 7, 20));

        assertThat(period.from()).isEqualTo(LocalDate.of(2026, 7, 20));
        assertThat(period.to()).isEqualTo(LocalDate.of(2026, 8, 19));
    }

    @Test
    void dateBeforeTwentiethUsesPreviousMonth() {
        WorkPeriod period = WorkPeriod.containing(LocalDate.of(2026, 7, 19));

        assertThat(period.from()).isEqualTo(LocalDate.of(2026, 6, 20));
        assertThat(period.to()).isEqualTo(LocalDate.of(2026, 7, 19));
    }
}
