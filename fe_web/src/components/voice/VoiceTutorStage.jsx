import React from 'react';

const SPEED_OPTIONS = [0.75, 1.0, 1.25, 1.5];

export default function VoiceTutorStage({
  voiceTutor,
  wakeWordEnabled,
  wakeListening,
  onToggleWakeWord,
  onSwitchToText,
}) {
  const {
    voiceState,
    statusMeta,
    wsConnected,
    voices,
    selectedVoice,
    setSelectedVoice,
    playbackRate,
    setPlaybackRate,
    autoSpeak,
    setAutoSpeak,
    liveTranscript,
    lastAnswer,
    lastSources,
    isPaused,
    isListening,
    isProcessing,
    isSpeaking,
    errorMsg,
    waveLevels,
    handleMicPress,
    stopSpeaking,
    togglePausePlayback,
    replayLastAnswer,
  } = voiceTutor;

  return (
    <div className="vt-stage">
      {/* Top Status & Connection Pill */}
      <div className="vt-status-bar">
        <span className={`vt-status-pill is-${statusMeta.tone}`}>
          <i className={statusMeta.icon} />
          <span>{statusMeta.label}</span>
        </span>
        <span className={`vt-conn-badge ${wsConnected ? 'is-ws' : 'is-rest'}`} title={wsConnected ? 'WebSocket thời gian thực' : 'REST API'}>
          <span className="vt-conn-dot" />
          {wsConnected ? 'Realtime' : 'REST'}
        </span>
      </div>

      {/* Central Mic & Waveform Area */}
      <div className="vt-center-stage">
        <div className={`vt-wave-bars ${isListening || isSpeaking ? 'is-active' : ''} ${isSpeaking ? 'is-speaking' : ''}`} aria-hidden="true">
          {waveLevels.map((lvl, i) => (
            <span
              key={i}
              className="vt-wave-bar"
              style={{
                height: `${Math.round((isListening ? lvl : isSpeaking ? 0.35 + ((i % 3) * 0.25) : 0.22) * 44)}px`,
              }}
            />
          ))}
        </div>

        <button
          type="button"
          className={`vt-mic-btn is-${voiceState}`}
          onClick={handleMicPress}
          disabled={isProcessing}
          aria-label={isListening ? 'Dừng ghi âm và gửi câu hỏi' : isSpeaking ? 'Ngắt lời AI và nói tiếp' : 'Bắt đầu nói'}
        >
          <span className="vt-mic-ring" />
          <i
            className={
              isListening
                ? 'fa-solid fa-stop'
                : isProcessing
                ? 'fa-solid fa-spinner fa-spin'
                : isSpeaking
                ? 'fa-solid fa-hand'
                : 'fa-solid fa-microphone'
            }
          />
        </button>

        <div className="vt-mic-hint">
          {isListening
            ? 'Đang nghe... Nhấn nút để gửi câu hỏi cho Clippy'
            : isProcessing
            ? 'Clippy đang tra cứu tài liệu RAG và tạo câu trả lời...'
            : isSpeaking
            ? 'Nhấn Micro để ngắt lời AI và đặt câu hỏi tiếp'
            : 'Nhấn Micro để đặt câu hỏi bằng giọng nói tiếng Việt'}
        </div>
      </div>

      {/* Error & Fallback Banner */}
      {errorMsg && (
        <div className="vt-error-banner">
          <div className="vt-error-text">
            <i className="fa-solid fa-circle-exclamation" />
            <span>{errorMsg}</span>
          </div>
          <button type="button" className="vt-fallback-btn" onClick={onSwitchToText}>
            Chuyển sang nhập văn bản
          </button>
        </div>
      )}

      {/* Transcript & Latest Answer Card */}
      <div className="vt-transcript-area">
        {liveTranscript && (
          <div className="vt-card vt-user-transcript">
            <span className="vt-card-label">
              <i className="fa-solid fa-user" /> Câu hỏi của bạn
            </span>
            <p>{liveTranscript}</p>
          </div>
        )}

        {lastAnswer ? (
          <div className="vt-card vt-ai-answer">
            <div className="vt-card-head">
              <span className="vt-card-label">
                <i className="fa-solid fa-sparkles" /> Trả lời từ Clippy
              </span>
              <div className="vt-mini-audio-actions">
                {isSpeaking ? (
                  <>
                    <button type="button" onClick={togglePausePlayback} title={isPaused ? 'Tiếp tục nghe' : 'Tạm dừng'}>
                      <i className={isPaused ? 'fa-solid fa-play' : 'fa-solid fa-pause'} />
                    </button>
                    <button type="button" onClick={stopSpeaking} title="Ngắt lời AI">
                      <i className="fa-solid fa-stop" />
                    </button>
                  </>
                ) : (
                  <button type="button" onClick={replayLastAnswer} title="Nghe lại câu trả lời">
                    <i className="fa-solid fa-rotate-left" /> Nghe lại
                  </button>
                )}
              </div>
            </div>
            <p className="vt-answer-text">{lastAnswer}</p>

            {Array.isArray(lastSources) && lastSources.length > 0 && (
              <div className="vt-sources">
                <span className="vt-sources-label">
                  <i className="fa-solid fa-book-open" /> Nguồn tham khảo:
                </span>
                <div className="vt-source-chips">
                  {lastSources.slice(0, 3).map((src, idx) => (
                    <span key={idx} className="vt-source-chip">
                      {src.sourceTitle || src.title || 'Tài liệu khóa học'}
                      {src.pageNumber ? ` · Tr.${src.pageNumber}` : ''}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="vt-empty-hint">
            Hội thoại giọng nói tự động lưu ngữ cảnh nhiều lượt và đồng bộ với lịch sử trò chuyện văn bản.
          </div>
        )}
      </div>

      {/* Audio & Voice Controls Bar */}
      <div className="vt-controls-panel">
        <div className="vt-control-row">
          <label className="vt-control-group">
            <span>Giọng đọc</span>
            <select
              value={selectedVoice}
              onChange={(e) => setSelectedVoice(e.target.value)}
              className="vt-select"
            >
              {voices.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              ))}
            </select>
          </label>

          <div className="vt-control-group">
            <span>Tốc độ</span>
            <div className="vt-speed-pills">
              {SPEED_OPTIONS.map((spd) => (
                <button
                  key={spd}
                  type="button"
                  className={`vt-speed-btn${playbackRate === spd ? ' active' : ''}`}
                  onClick={() => setPlaybackRate(spd)}
                >
                  {spd}x
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="vt-toggles-row">
          <label className="vt-toggle-chip">
            <input
              type="checkbox"
              checked={autoSpeak}
              onChange={(e) => setAutoSpeak(e.target.checked)}
            />
            <span>Tự động đọc trả lời</span>
          </label>

          <button
            type="button"
            className={`vt-wake-chip${wakeWordEnabled ? ' active' : ''}`}
            onClick={onToggleWakeWord}
            title="Chỉ lắng nghe khi bạn chủ động bật và cấp quyền Micro"
          >
            <i className="fa-solid fa-ear-listen" />
            <span>
              {wakeWordEnabled
                ? wakeListening
                  ? 'Hey Clippy: Đang bật'
                  : 'Hey Clippy: Chờ quyền'
                : 'Bật "Hey Clippy"'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
