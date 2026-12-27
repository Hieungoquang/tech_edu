import React, { useEffect, useMemo, useState } from 'react';

function detectOfficeApp(task) {
  const ext = String(task?.acceptedExtension || '').toLowerCase();
  const code = String(task?.subjectCode || '').toUpperCase();
  const name = String(task?.subjectName || '').toUpperCase();
  const title = String(task?.title || '').toUpperCase();
  const hay = `${code} ${name} ${title}`;

  if (ext.includes('.docx') || ext.includes('.doc') || hay.includes('WORD')) {
    return {
      key: 'WORD',
      appName: 'Microsoft Word',
      shortExt: task?.acceptedExtension || '.docx',
      icon: 'fa-file-word',
      iconSrc: '/images/courses/word-icon.svg',
      accentBg: '#EFF6FF',
      accentColor: '#1D4ED8',
      accentBorder: '#BFDBFE',
    };
  }
  if (ext.includes('.xlsx') || ext.includes('.xls') || hay.includes('EXCEL') || hay.includes('BẢNG TÍNH')) {
    return {
      key: 'EXCEL',
      appName: 'Microsoft Excel',
      shortExt: task?.acceptedExtension || '.xlsx',
      icon: 'fa-file-excel',
      iconSrc: '/images/courses/excel-icon.svg',
      accentBg: '#ECFDF5',
      accentColor: '#15803D',
      accentBorder: '#BBF7D0',
    };
  }
  if (ext.includes('.pptx') || ext.includes('.ppt') || hay.includes('POWERPOINT') || hay.includes('PPT') || hay.includes('TRÌNH CHIẾU')) {
    return {
      key: 'POWERPOINT',
      appName: 'Microsoft PowerPoint',
      shortExt: task?.acceptedExtension || '.pptx',
      icon: 'fa-file-powerpoint',
      iconSrc: '/images/courses/powerpoint-icon.svg',
      accentBg: '#FFF7ED',
      accentColor: '#C2410C',
      accentBorder: '#FED7AA',
    };
  }
  return {
    key: 'OFFICE',
    appName: task?.subjectName || 'Thực hành Office',
    shortExt: task?.acceptedExtension || '.docx',
    icon: 'fa-file-lines',
    iconSrc: null,
    accentBg: '#F0F7FF',
    accentColor: '#2B84D8',
    accentBorder: '#BAE0FD',
  };
}

/**
 * Tách nội dung đề bài thành các khối nhiệm vụ/câu hỏi để dễ đọc mà KHÔNG làm thay đổi hay cắt xén bất kỳ ký tự nào của đề gốc.
 */
function parseInstructionSections(rawText) {
  const text = String(rawText || '');
  if (!text.trim()) return { intro: '', sections: [] };

  const lines = text.split(/\r?\n/);
  const headingPattern = /^\s*(?:(?:Câu|Bài|Yêu cầu|Nhiệm vụ|Phần|Slide)\s*\d+|(?:\d{1,2})\s*[.)])\s*(.*)$/i;

  const sections = [];
  let introLines = [];
  let current = null;

  for (const line of lines) {
    const match = line.match(headingPattern);
    if (match) {
      if (current) {
        sections.push({
          heading: current.heading,
          body: current.bodyLines.join('\n').trim(),
        });
      }
      current = {
        heading: line.trim(),
        bodyLines: [],
      };
    } else if (current) {
      current.bodyLines.push(line);
    } else {
      introLines.push(line);
    }
  }

  if (current) {
    sections.push({
      heading: current.heading,
      body: current.bodyLines.join('\n').trim(),
    });
  }

  // Chỉ chia thẻ nhiệm vụ khi phát hiện ít nhất 2 mục rõ ràng
  if (sections.length < 2) {
    return { intro: text.trim(), sections: [] };
  }

  return {
    intro: introLines.join('\n').trim(),
    sections,
  };
}

function getTaskStatus(task, isSelected, isSubmitted) {
  if (isSubmitted) {
    return { key: 'SUBMITTED', label: 'Đã nộp', tone: 'submitted', icon: 'fa-check-double' };
  }
  if (task?.uploaded) {
    return { key: 'UPLOADED', label: 'Đã tải bài làm', tone: 'uploaded', icon: 'fa-circle-check' };
  }
  if (isSelected) {
    return { key: 'IN_PROGRESS', label: 'Đang thực hiện', tone: 'active', icon: 'fa-pen-to-square' };
  }
  return { key: 'NOT_STARTED', label: 'Chưa thực hiện', tone: 'idle', icon: 'fa-regular fa-circle' };
}

function OfficeAppIcon({ meta, size = 24 }) {
  if (meta?.iconSrc) {
    return (
      <img
        src={meta.iconSrc}
        alt={meta.appName}
        style={{ width: size, height: size, objectFit: 'contain', display: 'block', flexShrink: 0 }}
      />
    );
  }
  return <i className={`fa-solid ${meta?.icon || 'fa-file-lines'}`} style={{ fontSize: size * 0.72, color: meta?.accentColor }} />;
}

export default function OfficePracticalRoom({
  exam,
  practicalTasks = [],
  activePracticalTab = 0,
  setActivePracticalTab,
  theoryScore10 = null,
  remaining = null,
  formatClock,
  uploadingTaskId = null,
  uploadFeedback = {},
  handleUploadPractical,
  submitting = false,
  confirmOpen = false,
  setConfirmOpen,
  doSubmit,
}) {
  const [dragOverTaskId, setDragOverTaskId] = useState(null);
  const [wordViewMode, setWordViewMode] = useState('pdf'); // 'pdf' | 'text'
  const [pdfLoading, setPdfLoading] = useState(true);

  const activeTask = practicalTasks[activePracticalTab] || practicalTasks[0] || null;
  const activeMeta = useMemo(() => (activeTask ? detectOfficeApp(activeTask) : null), [activeTask]);
  const isWordWithPdf = Boolean(
    activeMeta?.key === 'WORD' && (activeTask?.instructionPdfUrl || activeTask?.instructionFileUrl)
  );
  const wordPdfSrc = activeTask
    ? (activeTask.instructionPdfUrl || `/api/web/certbank/files/task/${activeTask.taskId}/instruction-pdf`)
    : null;

  useEffect(() => {
    setWordViewMode('pdf');
    setPdfLoading(true);
  }, [activeTask?.taskId]);
  const uploadedCount = practicalTasks.filter((t) => t.uploaded).length;
  const totalTasks = practicalTasks.length;
  const progressPct = totalTasks > 0 ? Math.round((uploadedCount * 100) / totalTasks) : 0;

  const isCriticalTime = remaining !== null && remaining <= 60;
  const isWarningTime = remaining !== null && remaining > 60 && remaining <= 300;

  const rawInstruction =
    activeTask?.instructionText ||
    activeTask?.description ||
    'Thực hiện các thao tác trên phần mềm Office theo đề bài và tải lên tệp bài làm hoàn chỉnh bên dưới.';
  const parsedInstruction = useMemo(() => parseInstructionSections(rawInstruction), [rawInstruction]);

  const activeFeedback = activeTask ? uploadFeedback[activeTask.taskId] : null;
  const isUploadingActive = activeTask && uploadingTaskId === activeTask.taskId;

  const handleDropFile = (e, task) => {
    e.preventDefault();
    setDragOverTaskId(null);
    if (!task || uploadingTaskId === task.taskId) return;
    const dropped = e.dataTransfer?.files?.[0];
    if (dropped) {
      handleUploadPractical(task, dropped);
    }
  };

  return (
    <div className="ca-room-shell opr-shell">
      {/* Sticky Minimalist Header */}
      <header className="opr-header">
        <div className="opr-header-inner">
          <div className="opr-header-title">
            <div className="opr-phase-row">
              <span className="opr-phase-pill">
                <i className="fa-solid fa-laptop-file" /> Phần 2 · Thực hành Office
              </span>
              {theoryScore10 !== null && (
                <span className="opr-theory-pill">
                  <i className="fa-solid fa-circle-check" />
                  Lý thuyết: {Number(theoryScore10).toFixed(2)}/10 · Đạt
                </span>
              )}
            </div>
            <h1 className="opr-exam-name" title={exam?.title}>{exam?.title}</h1>
          </div>

          <div className="opr-header-controls">
            <div
              className={`opr-timer ${isCriticalTime ? 'critical' : isWarningTime ? 'warning' : ''}`}
              title="Thời gian còn lại của phần thực hành"
            >
              <i className={`fa-regular ${isCriticalTime ? 'fa-bell' : 'fa-clock'}`} />
              <span>{formatClock(remaining)}</span>
              {isCriticalTime && <small className="opr-timer-tag">Sắp hết giờ</small>}
            </div>

            <button
              type="button"
              className="btn btn-primary opr-submit-btn"
              disabled={submitting}
              onClick={() => setConfirmOpen(true)}
            >
              <i className={`fa-solid ${submitting ? 'fa-spinner fa-spin' : 'fa-paper-plane'}`} />
              <span>{submitting ? 'Đang nộp bài...' : `Nộp bài (${uploadedCount}/${totalTasks})`}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main 2-Column Workspace */}
      <div className="opr-workspace">
        {/* Left Sidebar: Practical Tasks List & Progress */}
        <aside className="opr-sidebar">
          <div className="opr-card opr-progress-card">
            <div className="opr-progress-head">
              <span className="opr-progress-label">Tiến độ thực hành</span>
              <strong className="opr-progress-value">{uploadedCount}/{totalTasks} bài</strong>
            </div>
            <div className="opr-progress-track" role="progressbar" aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100}>
              <div className="opr-progress-fill" style={{ width: `${progressPct}%` }} />
            </div>
            <p className="opr-progress-hint">
              {uploadedCount === totalTasks && totalTasks > 0
                ? 'Bạn đã tải đủ tất cả tệp bài làm. Hãy kiểm tra kỹ trước khi nộp.'
                : `Còn ${Math.max(0, totalTasks - uploadedCount)} bài chưa tải lên tệp bài làm.`}
            </p>
          </div>

          <div className="opr-card opr-task-list-card">
            <div className="opr-section-label">Danh sách bài thực hành</div>
            <div className="opr-task-list" role="tablist" aria-label="Danh sách bài thực hành Office">
              {practicalTasks.map((t, idx) => {
                const isSelected = idx === activePracticalTab;
                const meta = detectOfficeApp(t);
                const status = getTaskStatus(t, isSelected, submitting);
                return (
                  <button
                    key={t.taskId}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    className={`opr-task-item${isSelected ? ' selected' : ''}${t.uploaded ? ' uploaded' : ''}`}
                    onClick={() => setActivePracticalTab(idx)}
                  >
                    <div
                      className="opr-task-icon"
                      style={{
                        background: meta.accentBg,
                        color: meta.accentColor,
                        borderColor: meta.accentBorder,
                      }}
                    >
                      <OfficeAppIcon meta={meta} size={24} />
                    </div>
                    <div className="opr-task-body">
                      <div className="opr-task-top">
                        <span className="opr-task-app">{meta.appName}</span>
                        <span className="opr-task-score">{Number(t.examScore || 0).toFixed(1)} đ</span>
                      </div>
                      <div className="opr-task-title" title={t.title}>{t.title}</div>
                      <div className={`opr-status-pill tone-${status.tone}`}>
                        <i className={status.icon.startsWith('fa-regular') ? status.icon : `fa-solid ${status.icon}`} />
                        <span>{status.label}</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        {/* Right Column: Active Task Exam Paper & Submission Area */}
        <main className="opr-main">
          {activeTask && activeMeta ? (
            <>
              {/* Task Header & Download Resources Card */}
              <section className="opr-card opr-paper-card">
                <div className="opr-paper-head">
                  <div className="opr-paper-head-left">
                    <div className="opr-paper-badges">
                      <span
                        className="opr-app-chip"
                        style={{
                          background: activeMeta.accentBg,
                          color: activeMeta.accentColor,
                          borderColor: activeMeta.accentBorder,
                        }}
                      >
                        <OfficeAppIcon meta={activeMeta} size={16} />
                        {activeMeta.appName}
                      </span>
                      <span className="opr-index-chip">
                        Bài {activePracticalTab + 1} / {totalTasks}
                      </span>
                    </div>
                    <h2 className="opr-paper-title">{activeTask.title}</h2>
                  </div>

                  <div className="opr-score-box">
                    <span className="opr-score-caption">Điểm tối đa</span>
                    <strong className="opr-score-num">{Number(activeTask.examScore || 0).toFixed(2)} đ</strong>
                  </div>
                </div>

                {/* Download Section */}
                {(activeTask.instructionFileUrl || activeTask.templateFileUrl) && (
                  <div className="opr-downloads">
                    <div className="opr-downloads-label">
                      <i className="fa-solid fa-folder-open" /> Tài liệu &amp; Dữ liệu thực hành
                    </div>
                    <div className="opr-downloads-actions">
                      {activeTask.instructionFileUrl && (
                        <a
                          href={activeTask.instructionFileUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="opr-dl-btn opr-dl-instruction"
                        >
                          <span className="opr-dl-ico">
                            <i className="fa-solid fa-file-pdf" />
                          </span>
                          <span className="opr-dl-text">
                            <strong>Tải đề bài</strong>
                            <small>{activeTask.instructionFileName || 'Tệp đề bài'}</small>
                          </span>
                          <i className="fa-solid fa-arrow-up-right-from-square opr-dl-ext" />
                        </a>
                      )}
                      {activeTask.templateFileUrl && (
                        <a
                          href={activeTask.templateFileUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="opr-dl-btn opr-dl-template"
                        >
                          <span className="opr-dl-ico">
                            <i className="fa-solid fa-download" />
                          </span>
                          <span className="opr-dl-text">
                            <strong>Tải dữ liệu mẫu</strong>
                            <small>{activeTask.templateFileName || 'Tệp dữ liệu thực hành'}</small>
                          </span>
                          <i className="fa-solid fa-arrow-up-right-from-square opr-dl-ext" />
                        </a>
                      )}
                    </div>
                  </div>
                )}

                {/* Structured Exam Instructions (Word: PDF Viewer by default; Excel/PPT: verbatim text) */}
                <div className="opr-instructions">
                  <div className="opr-instructions-head">
                    <h3>
                      <i className={`fa-solid ${isWordWithPdf && wordViewMode === 'pdf' ? 'fa-file-pdf' : 'fa-list-check'}`} />
                      {isWordWithPdf && wordViewMode === 'pdf' ? 'Đề thi Microsoft Word (Xem trực tiếp PDF)' : 'Nội dung & Yêu cầu đề thi'}
                    </h3>
                    {isWordWithPdf ? (
                      <div className="opr-pdf-controls">
                        <div className="opr-view-toggle" role="group" aria-label="Chế độ xem đề Word">
                          <button
                            type="button"
                            className={`opr-view-btn${wordViewMode === 'pdf' ? ' active' : ''}`}
                            onClick={() => {
                              setWordViewMode('pdf');
                              setPdfLoading(true);
                            }}
                          >
                            <i className="fa-solid fa-file-pdf" /> Bản PDF
                          </button>
                          <button
                            type="button"
                            className={`opr-view-btn${wordViewMode === 'text' ? ' active' : ''}`}
                            onClick={() => setWordViewMode('text')}
                          >
                            <i className="fa-solid fa-align-left" /> Văn bản
                          </button>
                        </div>
                        <a
                          href={wordPdfSrc}
                          target="_blank"
                          rel="noreferrer"
                          className="opr-pdf-open-btn"
                          title="Mở PDF trong tab mới"
                        >
                          <i className="fa-solid fa-up-right-from-square" /> Mở rộng
                        </a>
                      </div>
                    ) : (
                      parsedInstruction.sections.length > 0 && (
                        <span className="opr-subcount">{parsedInstruction.sections.length} nhiệm vụ</span>
                      )
                    )}
                  </div>

                  {isWordWithPdf && wordViewMode === 'pdf' ? (
                    <div className="opr-pdf-frame-wrap">
                      {pdfLoading && (
                        <div className="opr-pdf-loading">
                          <i className="fa-solid fa-spinner fa-spin" />
                          <span>Đang tải bản xem trước PDF của đề Word...</span>
                        </div>
                      )}
                      <iframe
                        key={wordPdfSrc}
                        title={`Đề thi PDF — ${activeTask.title}`}
                        src={`${wordPdfSrc}#toolbar=1&navpanes=0&view=FitH`}
                        className="opr-pdf-iframe"
                        onLoad={() => setPdfLoading(false)}
                      />
                    </div>
                  ) : (
                    <>
                      {parsedInstruction.intro &&
                        (parsedInstruction.sections.length === 0 ||
                          (activeMeta.key !== 'EXCEL' && activeMeta.key !== 'POWERPOINT')) && (
                          <div className="opr-instruction-intro">{parsedInstruction.intro}</div>
                        )}

                      {parsedInstruction.sections.length > 0 && (
                        <div className="opr-section-list">
                          {parsedInstruction.sections.map((sec, sIdx) => (
                            <article key={sIdx} className="opr-subtask-card">
                              <div className="opr-subtask-num">{String(sIdx + 1).padStart(2, '0')}</div>
                              <div className="opr-subtask-content">
                                <div className="opr-subtask-heading">{sec.heading}</div>
                                {sec.body && <div className="opr-subtask-body">{sec.body}</div>}
                              </div>
                            </article>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              </section>

              {/* Upload & Submission Card */}
              <section className="opr-card opr-upload-card">
                <div className="opr-upload-head">
                  <div>
                    <h3>
                      <i className="fa-solid fa-cloud-arrow-up" /> Nộp tệp bài làm — {activeMeta.appName}
                    </h3>
                    <p>
                      Định dạng yêu cầu: <code>{activeMeta.shortExt.toUpperCase()}</code> · Tối đa 15MB · Có thể thay thế tệp trước khi bấm Nộp bài.
                    </p>
                  </div>
                  {activeTask.uploaded && (
                    <span className="opr-status-pill tone-uploaded">
                      <i className="fa-solid fa-circle-check" /> Đã tải bài làm
                    </span>
                  )}
                </div>

                <div
                  className={`opr-dropzone${activeTask.uploaded ? ' has-file' : ''}${dragOverTaskId === activeTask.taskId ? ' drag-over' : ''}`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverTaskId(activeTask.taskId);
                  }}
                  onDragLeave={() => setDragOverTaskId(null)}
                  onDrop={(e) => handleDropFile(e, activeTask)}
                >
                  {activeTask.uploaded ? (
                    <div className="opr-file-ready">
                      <div className="opr-file-ready-info">
                        <span
                          className="opr-file-ready-ico"
                          style={{
                            background: activeMeta.accentBg,
                            color: activeMeta.accentColor,
                            borderColor: activeMeta.accentBorder,
                          }}
                        >
                          <OfficeAppIcon meta={activeMeta} size={24} />
                        </span>
                        <div className="opr-file-ready-meta">
                          <div className="opr-file-ready-name">{activeTask.uploadedFileName}</div>
                          <div className="opr-file-ready-sub">
                            <i className="fa-solid fa-circle-check" style={{ color: '#16A34A' }} /> Tệp đã sẵn sàng để chấm điểm tự động
                          </div>
                        </div>
                      </div>

                      <label className="btn btn-outline btn-sm opr-upload-trigger">
                        <i className={`fa-solid ${isUploadingActive ? 'fa-spinner fa-spin' : 'fa-arrows-rotate'}`} />
                        <span>{isUploadingActive ? 'Đang tải lên...' : 'Thay thế tệp khác'}</span>
                        <input
                          type="file"
                          accept={activeMeta.shortExt}
                          style={{ display: 'none' }}
                          disabled={isUploadingActive}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            if (f) handleUploadPractical(activeTask, f);
                          }}
                        />
                      </label>
                    </div>
                  ) : (
                    <div className="opr-dropzone-empty">
                      <div className="opr-dropzone-icon">
                        <i className={`fa-solid ${isUploadingActive ? 'fa-spinner fa-spin' : 'fa-file-arrow-up'}`} />
                      </div>
                      <div className="opr-dropzone-title">
                        Kéo thả tệp bài làm vào đây hoặc chọn từ máy tính
                      </div>
                      <div className="opr-dropzone-sub">
                        Chỉ chấp nhận định dạng <strong>{activeMeta.shortExt.toUpperCase()}</strong> cho phần {activeMeta.appName}
                      </div>
                      <label className="btn btn-primary btn-sm opr-upload-trigger">
                        <i className={`fa-solid ${isUploadingActive ? 'fa-spinner fa-spin' : 'fa-upload'}`} />
                        <span>{isUploadingActive ? 'Đang tải lên...' : 'Chọn tệp bài làm'}</span>
                        <input
                          type="file"
                          accept={activeMeta.shortExt}
                          style={{ display: 'none' }}
                          disabled={isUploadingActive}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            if (f) handleUploadPractical(activeTask, f);
                          }}
                        />
                      </label>
                    </div>
                  )}
                </div>

                {activeFeedback && (
                  <div className={`opr-feedback-banner ${activeFeedback.type === 'error' ? 'error' : 'success'}`}>
                    <i className={`fa-solid ${activeFeedback.type === 'error' ? 'fa-circle-exclamation' : 'fa-circle-check'}`} />
                    <span>{activeFeedback.message}</span>
                  </div>
                )}

                {/* Footer Task Navigation */}
                <div className="opr-main-footer">
                  <button
                    type="button"
                    className="btn btn-outline"
                    disabled={activePracticalTab <= 0}
                    onClick={() => setActivePracticalTab((i) => Math.max(0, i - 1))}
                  >
                    <i className="fa-solid fa-arrow-left" /> Bài trước
                  </button>

                  <div className="opr-main-footer-right">
                    {activePracticalTab < totalTasks - 1 && (
                      <button
                        type="button"
                        className="btn btn-outline"
                        onClick={() => setActivePracticalTab((i) => Math.min(totalTasks - 1, i + 1))}
                      >
                        Bài tiếp theo <i className="fa-solid fa-arrow-right" />
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={submitting}
                      onClick={() => setConfirmOpen(true)}
                    >
                      <i className="fa-solid fa-paper-plane" /> Nộp bài thực hành
                    </button>
                  </div>
                </div>
              </section>
            </>
          ) : (
            <div className="opr-card" style={{ textAlign: 'center', padding: 48, color: '#64748B' }}>
              Không có bài thực hành trong bộ đề.
            </div>
          )}
        </main>
      </div>

      {/* Confirm Submit Modal */}
      {confirmOpen && (
        <div className="opr-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="opr-confirm-title">
          <div className="opr-modal">
            <div className="opr-modal-head">
              <div className="opr-modal-icon">
                <i className="fa-solid fa-paper-plane" />
              </div>
              <div>
                <h3 id="opr-confirm-title">Xác nhận nộp bài thực hành?</h3>
                <p>Sau khi nộp, hệ thống sẽ khóa phiên làm bài và tiến hành chấm điểm tự động.</p>
              </div>
            </div>

            <div className="opr-modal-checklist">
              {practicalTasks.map((t) => {
                const meta = detectOfficeApp(t);
                return (
                  <div key={t.taskId} className="opr-modal-check-row">
                    <div className="opr-modal-check-left">
                      <OfficeAppIcon meta={meta} size={22} />
                      <div>
                        <div className="opr-modal-check-app">{meta.appName}</div>
                        <div className="opr-modal-check-file">
                          {t.uploaded ? t.uploadedFileName : 'Chưa tải lên tệp bài làm'}
                        </div>
                      </div>
                    </div>
                    <span className={`opr-status-pill ${t.uploaded ? 'tone-uploaded' : 'tone-missing'}`}>
                      {t.uploaded ? 'Đã tải' : 'Thiếu file'}
                    </span>
                  </div>
                );
              })}
            </div>

            {uploadedCount < totalTasks && (
              <div className="opr-modal-warning">
                <i className="fa-solid fa-triangle-exclamation" />
                <span>
                  Còn <strong>{totalTasks - uploadedCount}</strong> bài chưa tải tệp bài làm. Các bài thiếu file sẽ được tính <strong>0 điểm</strong>.
                </span>
              </div>
            )}

            <div className="opr-modal-actions">
              <button type="button" className="btn btn-outline" disabled={submitting} onClick={() => setConfirmOpen(false)}>
                Tiếp tục làm bài
              </button>
              <button type="button" className="btn btn-primary" disabled={submitting} onClick={() => doSubmit(false)}>
                <i className={`fa-solid ${submitting ? 'fa-spinner fa-spin' : 'fa-check'}`} />
                <span>{submitting ? 'Đang chấm điểm...' : 'Xác nhận nộp bài'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
