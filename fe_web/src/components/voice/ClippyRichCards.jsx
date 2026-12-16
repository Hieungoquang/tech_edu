import React, { useState } from 'react';
import api from '../../api/client';

export const AI_FLASHCARDS_STORAGE_KEY = 'techedu_ai_flashcard_sets_v1';

export function loadSavedAiFlashcardSets() {
  try {
    const raw = localStorage.getItem(AI_FLASHCARDS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveAiFlashcardSet(deck) {
  const existing = loadSavedAiFlashcardSets();
  const filtered = existing.filter((s) => s.id !== deck.id);
  const normalized = {
    id: deck.id,
    title: deck.title || 'Bộ Flashcard AI',
    category: deck.category || 'AI Flashcards',
    description: deck.description || 'Bộ thẻ ghi nhớ do Clippy AI tạo.',
    cardCount: (deck.cards || []).length,
    source: 'AI',
    createdAt: new Date().toISOString(),
    cards: (deck.cards || []).map((c, idx) => ({
      id: c.id || `${deck.id}-${idx + 1}`,
      front: c.front || '',
      back: c.back || '',
      hint: c.hint || '',
    })),
  };
  const next = [normalized, ...filtered].slice(0, 25);
  try {
    localStorage.setItem(AI_FLASHCARDS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* ignore quota */
  }
  return normalized;
}

function extractTag(text, tagName) {
  const prefix = `[${tagName}:`;
  const startIdx = text.indexOf(prefix);
  if (startIdx === -1) return { data: null, rest: text };

  const jsonStart = startIdx + prefix.length;
  if (text[jsonStart] !== '{') return { data: null, rest: text };

  let depth = 0;
  let inString = false;
  let escaped = false;
  let jsonEnd = -1;

  for (let i = jsonStart; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      depth += 1;
    } else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        jsonEnd = i;
        break;
      }
    }
  }

  if (jsonEnd === -1) return { data: null, rest: text };
  const closeBracketIdx = text[jsonEnd + 1] === ']' ? jsonEnd + 2 : jsonEnd + 1;
  const jsonStr = text.slice(jsonStart, jsonEnd + 1);
  const rest = (text.slice(0, startIdx) + text.slice(closeBracketIdx)).trim();

  try {
    const data = JSON.parse(jsonStr);
    return { data, rest };
  } catch {
    return { data: null, rest };
  }
}

export function parseClippyRichCards(rawText) {
  let cleanText = String(rawText || '');
  const { data: agentAction, rest: r1 } = extractTag(cleanText, 'AGENT_ACTION');
  cleanText = r1;
  const { data: quizCard, rest: r2 } = extractTag(cleanText, 'QUIZ_CARD');
  cleanText = r2;
  const { data: flashcardSet, rest: r3 } = extractTag(cleanText, 'FLASHCARD_SET');
  cleanText = r3;
  const { data: stepGuide, rest: r4 } = extractTag(cleanText, 'STEP_GUIDE');
  cleanText = r4;
  return {
    cleanText,
    agentAction,
    quizCard,
    flashcardSet,
    stepGuide,
  };
}

/* ==================== 1. AGENT ACTION CARD ==================== */
export function AgentActionCard({ action, onRunAction }) {
  if (!action) return null;
  const isComplete = action.type === 'COMPLETE_LESSON';
  return (
    <div className="clippy-rich-card clippy-action-card">
      <div className="clippy-rich-card__head">
        <span className="clippy-rich-badge clippy-rich-badge--blue">
          <i className={`fa-solid ${isComplete ? 'fa-circle-check' : 'fa-compass'}`} />
          {isComplete ? 'Hành động học tập' : 'Điều hướng nhanh'}
        </span>
      </div>
      <div className="clippy-action-card__row">
        <span className="clippy-action-card__label">{action.label || 'Thực thi lệnh'}</span>
        <button
          type="button"
          className="clippy-rich-btn clippy-rich-btn--primary"
          onClick={() => onRunAction?.(action)}
        >
          <i className={`fa-solid ${isComplete ? 'fa-check' : 'fa-arrow-right'}`} />
          {isComplete ? 'Thực hiện' : 'Mở ngay'}
        </button>
      </div>
    </div>
  );
}

/* ==================== 2. SOCRATIC VOICE QUIZ CARD ==================== */
const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

export function SocraticQuizCard({ quiz, onSpeakText }) {
  const questions = Array.isArray(quiz?.questions) ? quiz.questions : [];
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState({});
  const [xpStatus, setXpStatus] = useState(null);
  const [claimingXp, setClaimingXp] = useState(false);

  if (!questions.length) return null;

  const total = questions.length;
  const current = questions[idx];
  const chosen = answers[idx];
  const isAnswered = chosen !== undefined;
  const allDone = Object.keys(answers).length === total;
  const correctCount = questions.reduce(
    (sum, q, i) => (answers[i] === q.correctIndex ? sum + 1 : sum),
    0
  );

  const handleSelect = async (optIndex) => {
    if (isAnswered) return;
    const nextAnswers = { ...answers, [idx]: optIndex };
    setAnswers(nextAnswers);

    const isRight = optIndex === current.correctIndex;
    const feedback = isRight
      ? `Chính xác! ${current.explanation || ''}`
      : `Chưa đúng rồi, đáp án đúng là ${OPTION_LETTERS[current.correctIndex]}. ${current.explanation || ''}`;
    onSpeakText?.(feedback);

    if (Object.keys(nextAnswers).length === total && !xpStatus && !claimingXp) {
      const finalCorrect = questions.reduce(
        (sum, q, i) => (nextAnswers[i] === q.correctIndex ? sum + 1 : sum),
        0
      );
      if (finalCorrect * 2 >= total) {
        setClaimingXp(true);
        try {
          const res = await api.post('/api/ai/mini-quiz-reward', {
            correct: finalCorrect,
            total,
            title: quiz.title || 'Kiểm tra nhanh Clippy AI',
          });
          setXpStatus(res.data?.xpAwarded ? `+${res.data.xpAwarded} XP` : 'Hoàn thành');
        } catch {
          setXpStatus('Hoàn thành');
        } finally {
          setClaimingXp(false);
        }
      }
    }
  };

  const handleNext = () => {
    if (idx + 1 < total) {
      const nextIdx = idx + 1;
      setIdx(nextIdx);
      onSpeakText?.(`Câu ${nextIdx + 1}: ${questions[nextIdx].question}`);
    }
  };

  return (
    <div className="clippy-rich-card clippy-quiz-card">
      <div className="clippy-rich-card__head">
        <span className="clippy-rich-badge clippy-rich-badge--indigo">
          <i className="fa-solid fa-bolt" /> {quiz.title || 'Kiểm tra nhanh'}
        </span>
        <span className="clippy-rich-counter">
          Câu {idx + 1}/{total}
        </span>
      </div>

      <div className="clippy-quiz-q">{current.question}</div>

      <div className="clippy-quiz-opts">
        {(current.options || []).map((opt, optIdx) => {
          let cls = 'clippy-quiz-opt';
          if (isAnswered) {
            if (optIdx === current.correctIndex) cls += ' is-correct';
            else if (optIdx === chosen) cls += ' is-wrong';
          }
          return (
            <button
              key={optIdx}
              type="button"
              className={cls}
              disabled={isAnswered}
              onClick={() => handleSelect(optIdx)}
            >
              <span className="clippy-quiz-opt__letter">{OPTION_LETTERS[optIdx] || optIdx + 1}</span>
              <span>{opt}</span>
            </button>
          );
        })}
      </div>

      {isAnswered && (
        <div className={`clippy-quiz-feedback ${chosen === current.correctIndex ? 'is-correct' : 'is-wrong'}`}>
          <strong>{chosen === current.correctIndex ? 'Chính xác!' : `Đáp án đúng: ${OPTION_LETTERS[current.correctIndex]}`}</strong>{' '}
          {current.explanation}
        </div>
      )}

      <div className="clippy-rich-card__foot">
        <button
          type="button"
          className="clippy-rich-btn clippy-rich-btn--ghost"
          onClick={() => onSpeakText?.(`Câu ${idx + 1}: ${current.question}`)}
        >
          <i className="fa-solid fa-volume-high" /> Đọc câu hỏi
        </button>

        {idx + 1 < total ? (
          <button
            type="button"
            className="clippy-rich-btn clippy-rich-btn--primary"
            disabled={!isAnswered}
            onClick={handleNext}
          >
            Câu tiếp <i className="fa-solid fa-arrow-right" />
          </button>
        ) : allDone ? (
          <span className="clippy-quiz-score">
            <i className="fa-solid fa-trophy" /> {correctCount}/{total} đúng
            {xpStatus && <em className="clippy-xp-pill">{xpStatus}</em>}
          </span>
        ) : null}
      </div>
    </div>
  );
}

/* ==================== 4. AUTO-GENERATED FLASHCARD SET CARD ==================== */
export function FlashcardSetCard({ deck, onNavigate }) {
  const cards = Array.isArray(deck?.cards) ? deck.cards : [];
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [savedId, setSavedId] = useState(null);

  if (!cards.length) return null;
  const card = cards[cardIdx];

  const handleSave = () => {
    const saved = saveAiFlashcardSet(deck);
    setSavedId(saved.id);
  };

  return (
    <div className="clippy-rich-card clippy-fc-card">
      <div className="clippy-rich-card__head">
        <span className="clippy-rich-badge clippy-rich-badge--teal">
          <i className="fa-solid fa-layer-group" /> {deck.title || 'Bộ Flashcard AI'}
        </span>
        <span className="clippy-rich-counter">
          {cardIdx + 1}/{cards.length}
        </span>
      </div>

      <button
        type="button"
        className={`clippy-fc-face ${flipped ? 'is-back' : ''}`}
        onClick={() => setFlipped((f) => !f)}
      >
        <span className="clippy-fc-side">{flipped ? 'Mặt sau · Đáp án' : 'Mặt trước · Bấm để lật'}</span>
        <div className="clippy-fc-text">{flipped ? card.back : card.front}</div>
        {!flipped && card.hint && <span className="clippy-fc-hint">Gợi ý: {card.hint}</span>}
      </button>

      <div className="clippy-rich-card__foot">
        <div className="clippy-fc-nav">
          <button
            type="button"
            className="clippy-rich-btn clippy-rich-btn--ghost"
            disabled={cardIdx === 0}
            onClick={() => {
              setCardIdx((i) => Math.max(0, i - 1));
              setFlipped(false);
            }}
          >
            <i className="fa-solid fa-chevron-left" />
          </button>
          <button
            type="button"
            className="clippy-rich-btn clippy-rich-btn--ghost"
            disabled={cardIdx + 1 >= cards.length}
            onClick={() => {
              setCardIdx((i) => Math.min(cards.length - 1, i + 1));
              setFlipped(false);
            }}
          >
            <i className="fa-solid fa-chevron-right" />
          </button>
        </div>

        {savedId ? (
          <button
            type="button"
            className="clippy-rich-btn clippy-rich-btn--success"
            onClick={() => onNavigate?.(`/flashcards/study/${savedId}`)}
          >
            <i className="fa-solid fa-check" /> Đã lưu · Học ngay
          </button>
        ) : (
          <button
            type="button"
            className="clippy-rich-btn clippy-rich-btn--primary"
            onClick={handleSave}
          >
            <i className="fa-solid fa-bookmark" /> Lưu vào Flashcards
          </button>
        )}
      </div>
    </div>
  );
}

/* ==================== 6. STEP-BY-STEP GUIDED PRACTICE CARD ==================== */
export function StepGuideCard({ guide, onSpeakText }) {
  const steps = Array.isArray(guide?.steps) ? guide.steps : [];
  const [activeIdx, setActiveIdx] = useState(0);
  const [doneSet, setDoneSet] = useState(() => new Set());

  if (!steps.length) return null;
  const curr = steps[activeIdx];
  const progressPct = Math.round((doneSet.size / steps.length) * 100);

  const handleCompleteStep = () => {
    const nextDone = new Set(doneSet);
    nextDone.add(activeIdx);
    setDoneSet(nextDone);

    if (activeIdx + 1 < steps.length) {
      const nextIdx = activeIdx + 1;
      setActiveIdx(nextIdx);
      const ns = steps[nextIdx];
      onSpeakText?.(`Bước ${ns.step}: ${ns.title}. ${ns.instruction}`);
    } else {
      onSpeakText?.('Tuyệt vời! Bạn đã hoàn thành tất cả các bước thực hành.');
    }
  };

  return (
    <div className="clippy-rich-card clippy-guide-card">
      <div className="clippy-rich-card__head">
        <span className="clippy-rich-badge clippy-rich-badge--amber">
          <i className="fa-solid fa-list-check" /> {guide.title || 'Hướng dẫn từng bước'}
        </span>
        <span className="clippy-rich-counter">
          {doneSet.size}/{steps.length} xong
        </span>
      </div>

      <div className="clippy-guide-bar">
        <div className="clippy-guide-bar__fill" style={{ width: `${progressPct}%` }} />
      </div>

      <div className="clippy-guide-dots">
        {steps.map((s, i) => (
          <button
            key={s.step || i}
            type="button"
            className={`clippy-guide-dot ${i === activeIdx ? 'is-active' : ''} ${doneSet.has(i) ? 'is-done' : ''}`}
            onClick={() => setActiveIdx(i)}
            title={s.title}
          >
            {doneSet.has(i) ? <i className="fa-solid fa-check" /> : s.step || i + 1}
          </button>
        ))}
      </div>

      <div className="clippy-guide-body">
        <div className="clippy-guide-step-title">
          Bước {curr.step || activeIdx + 1}: {curr.title}
        </div>
        <p className="clippy-guide-step-desc">{curr.instruction}</p>
        {curr.tip && (
          <div className="clippy-guide-tip">
            <i className="fa-solid fa-lightbulb" /> {curr.tip}
          </div>
        )}
      </div>

      <div className="clippy-rich-card__foot">
        <button
          type="button"
          className="clippy-rich-btn clippy-rich-btn--ghost"
          onClick={() => onSpeakText?.(`Bước ${curr.step || activeIdx + 1}: ${curr.title}. ${curr.instruction}`)}
        >
          <i className="fa-solid fa-volume-high" /> Nghe bước này
        </button>

        <button
          type="button"
          className="clippy-rich-btn clippy-rich-btn--primary"
          onClick={handleCompleteStep}
        >
          {activeIdx + 1 < steps.length ? (
            <>Đã xong · Bước tiếp <i className="fa-solid fa-arrow-right" /></>
          ) : (
            <><i className="fa-solid fa-check-double" /> Hoàn tất</>
          )}
        </button>
      </div>
    </div>
  );
}
