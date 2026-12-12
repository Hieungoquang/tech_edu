package com.ngoquanghieu.itlearning.learningpath.event;

import lombok.Getter;
import org.springframework.context.ApplicationEvent;

@Getter
public class LearningActivityCompletedEvent extends ApplicationEvent {
    private final Long userId;
    private final String sourceEvent;
    private final Long referenceId;
    private final Double score;

    public LearningActivityCompletedEvent(Object source, Long userId, String sourceEvent, Long referenceId, Double score) {
        super(source);
        this.userId = userId;
        this.sourceEvent = sourceEvent;
        this.referenceId = referenceId;
        this.score = score;
    }
}
