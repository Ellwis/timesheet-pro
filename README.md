# TimeFlow 1.4.0

TimeFlow is a simple personal timesheet app for tracking work hours, leave, and period reports.

It is built with Java 21, Spring Boot, and SQLite.

## What You Can Do

- Create an account and sign in securely
- Record today's check-in and check-out in one click
- Edit any day manually and add a short note
- View your work entries in a monthly calendar
- Register hourly or full-day leave
- See your worked time, overtime, shortage, and delay
- Generate reports for a custom date range
- Download your report as a CSV file
- Use the app on desktop or mobile

## Main Features Explained Simply

### 1. Easy Login

You can register a new account and log in with your username and password.

### 2. Daily Time Tracking

You can:

- check in for today
- check out for today
- manually change entry and exit time for any date
- add notes for a workday

### 3. Calendar View

The app shows your month in a calendar format, so you can quickly see:

- days with complete records
- days with incomplete records
- leave days
- days with no entry

### 4. Leave Management

You can register two types of leave:

- Hourly leave
- Full-day leave

The app includes leave time in your daily work calculation.

### 5. Reports

You can view reports for any period and see:

- total worked time
- total leave time
- overtime
- shortage
- late minutes

### 6. CSV Export

You can export your report to a CSV file for sharing or saving.

### 7. Responsive Dashboard

The dashboard is designed to work well on both desktop and mobile screens.

## Run The App

```bash
mkdir -p data
mvn clean package
java -jar target/timesheet-pro-1.4.0.jar
```

Open:

`http://localhost:8080`

## Database

Default database path:

`./data/timesheet.db`

To use a custom database path:

```bash
TIMESHEET_DB_PATH=/opt/timesheet/data/timesheet.db java -jar target/timesheet-pro-1.4.0.jar
```
