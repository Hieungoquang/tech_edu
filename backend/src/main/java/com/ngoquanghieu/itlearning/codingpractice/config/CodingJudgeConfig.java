package com.ngoquanghieu.itlearning.codingpractice.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

import java.util.concurrent.Executor;

/**
 * Hàng đợi bất đồng bộ riêng cho chấm bài lập trình qua Judge0 CE,
 * đảm bảo không chặn HTTP request khi học viên Run / Submit.
 */
@Configuration
public class CodingJudgeConfig {

    @Bean(name = "codingJudgeExecutor")
    public Executor codingJudgeExecutor() {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        executor.setCorePoolSize(4);
        executor.setMaxPoolSize(8);
        executor.setQueueCapacity(200);
        executor.setThreadNamePrefix("coding-judge-");
        executor.initialize();
        return executor;
    }
}
