# syntax=docker/dockerfile:1

# Stage 1: Build Spring Boot executable JAR
FROM eclipse-temurin:26-jdk AS builder
WORKDIR /workspace

COPY gradlew settings.gradle build.gradle ./
COPY gradle ./gradle
RUN chmod +x gradlew && ./gradlew dependencies --no-daemon || true

COPY src ./src
RUN ./gradlew bootJar --no-daemon -x test

# Stage 2: Lightweight JRE runtime tuned for 512MB free-tier containers (Render)
FROM eclipse-temurin:26-jre
WORKDIR /app

COPY --from=builder /workspace/build/libs/*.jar app.jar
RUN mkdir -p /app/uploads /app/data

ENV PORT=8081
ENV JAVA_OPTS="-Xmx350m -Xms128m -XX:+UseSerialGC"
EXPOSE 8081

ENTRYPOINT ["sh", "-c", "java $JAVA_OPTS -Dserver.port=${PORT:-8081} -jar /app/app.jar"]
