
FROM maven:3.9-eclipse-temurin-21 AS build

WORKDIR /app

COPY pom.xml .
COPY src ./src
COPY .mvn ./.mvn
COPY mvnw .

RUN chmod +x mvnw

RUN ./mvnw -B -DskipTests clean package \
    && test -f target/PaySync-0.0.1-SNAPSHOT.war \
    && cp target/PaySync-0.0.1-SNAPSHOT.war /app/application.war

FROM eclipse-temurin:21-jre

WORKDIR /app

COPY --from=build /app/application.war /app/application.war

EXPOSE 10000

ENTRYPOINT ["sh", "-c", "java -XX:MaxRAMPercentage=75.0 -Dserver.port=${PORT:-10000} -jar /app/application.war"]
