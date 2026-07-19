FROM eclipse-temurin:21-jre
WORKDIR /app
COPY target/timesheet-pro-1.1.0.jar app.jar
RUN mkdir -p /app/data
EXPOSE 8080
ENV TIMESHEET_DB_PATH=/app/data/timesheet.db
ENTRYPOINT ["java","-jar","/app/app.jar"]
