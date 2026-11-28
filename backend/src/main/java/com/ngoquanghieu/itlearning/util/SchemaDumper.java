package com.ngoquanghieu.itlearning.util;

import org.springframework.boot.CommandLineRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

@Component
public class SchemaDumper implements CommandLineRunner {

    private final JdbcTemplate jdbcTemplate;

    public SchemaDumper(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    public void run(String... args) throws Exception {
        for (String a : args) {
            if ("--dumpUsersSchema".equals(a)) {
                try (java.io.PrintWriter pw = new java.io.PrintWriter(new java.io.FileWriter("users_schema.txt", false))) {
                    jdbcTemplate.query("SELECT column_name, data_type, is_nullable FROM information_schema.columns WHERE table_name='users' ORDER BY ordinal_position", rs -> {
                        try {
                            do {
                                pw.printf("%s | %s | %s\n", rs.getString(1), rs.getString(2), rs.getString(3));
                            } while (rs.next());
                        } catch (Exception e) {
                            // ignore
                        }
                    });
                } catch (Exception e) {
                    try (java.io.PrintWriter pw = new java.io.PrintWriter(new java.io.FileWriter("users_schema.txt", true))) {
                        pw.println("error: " + e.getMessage());
                    }
                }
            }
        }
    }
}
