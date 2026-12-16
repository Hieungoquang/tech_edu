import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../api/client';
import MainLayout from '../../layouts/MainLayout';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { EmptyState, ErrorState, LoadingSkeleton, StatusBadge } from '../../components/dashboard/DashboardUI';
import '../../components/dashboard/dashboard.css';

const SKILL_META = {
  WORD: {
    icon: 'fa-file-word',
    color: '#2563EB',
    bg: '#EFF6FF',
    border: '#BFDBFE',
    short: 'Word',
  },
  EXCEL: {
    icon: 'fa-file-excel',
    color: '#16A34A',
    bg: '#ECFDF5',
    border: '#BBF7D0',
    short: 'Excel',
  },
  POWERPOINT: {
    icon: 'fa-file-powerpoint',
    color: '#1D6FB8',
    bg: '#F0F7FF',
    border: '#BAE0FD',
    short: 'PowerPoint',
  },
  TYPING: {
    icon: 'fa-keyboard',
    color: '#7C3AED',
    bg: '#F5F3FF',
    border: '#DDD6FE',
    short: 'Gõ phím',
  },
};

function SkillIcon({ skillKey, size = 26 }) {
  if (skillKey === 'WORD') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <rect x="9" y="3" width="20" height="26" rx="2.5" fill="#41A5EE" />
        <path d="M9 9.5H29V16H9V9.5Z" fill="#2B7CD3" />
        <path d="M9 16H29V22.5H9V16Z" fill="#185ABD" />
        <path d="M9 22.5H29V26.5C29 27.88 27.88 29 26.5 29H11.5C10.12 29 9 27.88 9 26.5V22.5Z" fill="#103F91" />
        <rect x="2" y="7" width="16" height="18" rx="2.5" fill="#185ABD" />
        <path d="M5.6 11.5H7.45L9.05 18.2L10.8 11.5H12.45L14.2 18.2L15.8 11.5H17.55L15.05 20.5H13.3L11.6 14.1L9.9 20.5H8.15L5.6 11.5Z" fill="#FFFFFF" />
      </svg>
    );
  }
  if (skillKey === 'EXCEL') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <rect x="9" y="3" width="20" height="26" rx="2.5" fill="#33C481" />
        <path d="M19 3H26.5C27.88 3 29 4.12 29 5.5V9.5H19V3Z" fill="#21A366" />
        <path d="M9 9.5H19V16H9V9.5Z" fill="#21A366" />
        <path d="M19 9.5H29V16H19V9.5Z" fill="#107C41" />
        <path d="M9 16H19V22.5H9V16Z" fill="#185C37" />
        <path d="M19 16H29V22.5H19V16Z" fill="#107C41" />
        <path d="M9 22.5H29V26.5C29 27.88 27.88 29 26.5 29H11.5C10.12 29 9 27.88 9 26.5V22.5Z" fill="#185C37" />
        <rect x="2" y="7" width="16" height="18" rx="2.5" fill="#107C41" />
        <path d="M6.2 11.5H8.35L10.05 14.65L11.8 11.5H13.85L11.15 16L13.95 20.5H11.8L10.0 17.25L8.2 20.5H6.1L8.9 16L6.2 11.5Z" fill="#FFFFFF" />
      </svg>
    );
  }
  if (skillKey === 'POWERPOINT') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <circle cx="19" cy="16" r="11" fill="#ED6C47" />
        <path d="M19 5C25.075 5 30 9.925 30 16H19V5Z" fill="#FF8F6B" />
        <path d="M19 16H30C30 22.075 25.075 27 19 27C12.925 27 8 22.075 8 16H19Z" fill="#D35230" />
        <rect x="2" y="7" width="16" height="18" rx="2.5" fill="#C43E1C" />
        <path d="M6.6 11.5H10.45C12.45 11.5 13.75 12.65 13.75 14.45C13.75 16.3 12.4 17.45 10.35 17.45H8.45V20.5H6.6V11.5ZM8.45 13.05V15.9H10.1C11.2 15.9 11.85 15.35 11.85 14.45C11.85 13.55 11.2 13.05 10.1 13.05H8.45Z" fill="#FFFFFF" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <rect x="2" y="7" width="28" height="18" rx="3.5" fill="#7C3AED" />
      <rect x="4" y="9" width="24" height="14" rx="2" fill="#EDE9FE" />
      <rect x="6" y="11" width="3" height="2.4" rx="0.6" fill="#7C3AED" />
      <rect x="10.2" y="11" width="3" height="2.4" rx="0.6" fill="#7C3AED" />
      <rect x="14.4" y="11" width="3" height="2.4" rx="0.6" fill="#7C3AED" />
      <rect x="18.6" y="11" width="3" height="2.4" rx="0.6" fill="#7C3AED" />
      <rect x="22.8" y="11" width="3.2" height="2.4" rx="0.6" fill="#7C3AED" />
      <rect x="6" y="14.6" width="4" height="2.4" rx="0.6" fill="#7C3AED" />
      <rect x="11.2" y="14.6" width="3" height="2.4" rx="0.6" fill="#7C3AED" />
      <rect x="15.4" y="14.6" width="3" height="2.4" rx="0.6" fill="#7C3AED" />
      <rect x="19.6" y="14.6" width="6.4" height="2.4" rx="0.6" fill="#7C3AED" />
      <rect x="6" y="18.2" width="3.2" height="2.4" rx="0.6" fill="#7C3AED" />
      <rect x="10.4" y="18.2" width="11.2" height="2.4" rx="0.6" fill="#7C3AED" />
      <rect x="22.8" y="18.2" width="3.2" height="2.4" rx="0.6" fill="#7C3AED" />
    </svg>
  );
}

export default function PracticePage() {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [hub, setHub] = useState({
    stats: { totalPracticed: 0, completedCount: 0, averageScore10: 0, bestTypingWpm: 0 },
    skills: [],
    tasks: [],
  });

  // Filters
  const [skillFilter, setSkillFilter] = useState('ALL');
  const [difficultyFilter, setDifficultyFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  // AI Smart Practice Modal
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiForm, setAiForm] = useState({
    topic: 'Microsoft Word',
    knowledge: '',
    difficulty: 'Trung bình',
    duration: '30 phút',
    extraNotes: '',
  });
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiResult, setAiResult] = useState(null);

  const loadHub = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/api/web/practice/hub');
      if (res.data?.success) {
        setHub({
          stats: res.data.stats || { totalPracticed: 0, completedCount: 0, averageScore10: 0, bestTypingWpm: 0 },
          skills: res.data.skills || [],
          tasks: res.data.tasks || [],
        });
      }
    } catch (err) {
      const msg = err.response?.data?.error || 'Không thể tải dữ liệu Trung tâm luyện tập.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHub();
  }, []);

  const filteredTasks = useMemo(() => {
    const kw = search.trim().toLowerCase();
    return (hub.tasks || []).filter((t) => {
      if (skillFilter !== 'ALL' && t.skill !== skillFilter) return false;
      if (difficultyFilter !== 'ALL' && t.difficulty !== difficultyFilter) return false;
      if (statusFilter === 'COMPLETED' && !t.completed) return false;
      if (statusFilter === 'NOT_DONE' && t.completed) return false;
      if (kw) {
        const hay = `${t.title || ''} ${t.description || ''} ${t.subjectName || ''}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });
  }, [hub.tasks, skillFilter, difficultyFilter, statusFilter, search]);

  const handleAiGenerate = async (e) => {
    e.preventDefault();
    if (!aiForm.knowledge.trim()) {
      toast.error('Vui lòng nhập nội dung kiến thức cần thực hành.');
      return;
    }
    setAiGenerating(true);
    setAiResult(null);
    try {
      const res = await api.post('/api/web/practice/ai/generate', aiForm);
      setAiResult(res.data);
      toast.success('AI đã tạo bài thực hành thành công!');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tạo bài thực hành bằng AI.');
    } finally {
      setAiGenerating(false);
    }
  };

  const { stats, skills } = hub;

  return (
    <MainLayout>
      <div style={{ background: '#F3F7FA', minHeight: '82vh', padding: '24px 0 56px', fontFamily: 'var(--td-font)' }}>
        <div className="container" style={{ maxWidth: 1240 }}>
          {/* 1. Page Header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16, marginBottom: 20 }}>
            <div>
              <h1 style={{ margin: '0 0 6px', fontSize: 26, fontWeight: 800, color: '#172B3A' }}>
                Trung tâm luyện tập
              </h1>
              <p style={{ margin: 0, fontSize: 14.5, color: '#475569' }}>
                Rèn luyện và nâng cao kỹ năng Tin học thông qua các bài tập thực hành.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <Link
                to="/practice/wrong-questions"
                className="btn btn-outline btn-sm"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 7,
                  borderColor: (stats.wrongQuestionCount || 0) > 0 ? '#2B84D8' : undefined,
                  color: (stats.wrongQuestionCount || 0) > 0 ? '#165996' : undefined,
                  background: (stats.wrongQuestionCount || 0) > 0 ? '#F0F7FF' : undefined,
                }}
              >
                <i className="fa-solid fa-rotate-left" />
                Ôn tập câu sai
                {(stats.wrongQuestionCount || 0) > 0 && (
                  <span
                    style={{
                      background: '#1D6FB8',
                      color: '#FFFFFF',
                      borderRadius: 99,
                      padding: '1px 7px',
                      fontSize: 11.5,
                      fontWeight: 800,
                    }}
                  >
                    {stats.wrongQuestionCount}
                  </span>
                )}
              </Link>
              <Link to="/practice/history" className="btn btn-outline btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                <i className="fa-solid fa-clock-rotate-left" />
                Lịch sử luyện tập
              </Link>
              {(user?.role === 'INSTRUCTOR' || user?.role === 'ADMIN') && (
                <Link to="/certbank/practical-tasks" className="btn btn-primary btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                  <i className="fa-solid fa-sliders" />
                  Quản lý bài thực hành
                </Link>
              )}
            </div>
          </div>

          {/* 2. AI Smart Practice Banner */}
          <div
            style={{
              background: 'linear-gradient(135deg, #F0F7FF 0%, #FFE4CC 100%)',
              border: '1px solid #BAE0FD',
              borderRadius: 14,
              padding: '18px 24px',
              marginBottom: 22,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 16,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, flex: '1 1 360px' }}>
              <div
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 12,
                  background: '#2B84D8',
                  color: '#FFFFFF',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 22,
                  flexShrink: 0,
                  boxShadow: '0 6px 16px rgba(43, 132, 216, 0.28)',
                }}
              >
                <i className="fa-solid fa-wand-magic-sparkles" />
              </div>
              <div>
                <h2 style={{ margin: '0 0 4px', fontSize: 17.5, fontWeight: 800, color: '#172B3A' }}>
                  Luyện tập thông minh cùng AI
                </h2>
                <p style={{ margin: 0, fontSize: 13.5, color: '#475569', lineHeight: 1.5 }}>
                  Tự động tạo đề thực hành Word, Excel, PowerPoint kèm file PDF, chấm điểm thang 10, nhận xét chi tiết và đề xuất cải thiện.
                </p>
              </div>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setAiResult(null);
                setAiModalOpen(true);
              }}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap', background: '#2B84D8', borderColor: '#2B84D8' }}
            >
              <i className="fa-solid fa-sparkles" />
              Tạo bài tập với AI
            </button>
          </div>

          {loading ? (
            <LoadingSkeleton cards={4} rows={5} />
          ) : error ? (
            <ErrorState message={error} onRetry={loadHub} />
          ) : (
            <>
              {/* 4. 4 Uniform Skill Group Cards */}
              <div style={{ marginBottom: 26 }}>
                <h3 style={{ margin: '0 0 12px', fontSize: 16, fontWeight: 700, color: '#172B3A' }}>
                  Nhóm kỹ năng luyện tập
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 16 }}>
                  {skills.map((sk) => {
                    const meta = SKILL_META[sk.key] || SKILL_META.WORD;
                    const selected = skillFilter === sk.key;
                    const isTyping = sk.key === 'TYPING';
                    const pct = !isTyping && sk.totalTasks > 0
                      ? Math.round((sk.completedTasks * 100) / sk.totalTasks)
                      : 0;
                    return (
                      <button
                        key={sk.key}
                        type="button"
                        onClick={() => {
                          if (isTyping) {
                            navigate('/practice/typing');
                          } else {
                            setSkillFilter((prev) => (prev === sk.key ? 'ALL' : sk.key));
                          }
                        }}
                        style={{
                          textAlign: 'left',
                          background: '#FFFFFF',
                          border: selected ? `2px solid #2B84D8` : '1px solid #E2E8F0',
                          borderRadius: 12,
                          padding: 18,
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'space-between',
                          gap: 12,
                          transition: 'all 0.16s ease',
                          boxShadow: selected ? '0 8px 20px rgba(43, 132, 216,0.14)' : 'none',
                        }}
                      >
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                            <span style={{ width: 44, height: 44, borderRadius: 11, background: meta.bg, border: `1px solid ${meta.border}`, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                              <SkillIcon skillKey={sk.key} size={28} />
                            </span>
                            <span style={{ fontSize: 12, fontWeight: 700, color: selected ? '#2B84D8' : '#64748B' }}>
                              {isTyping ? `${sk.completedTasks} WPM` : `${sk.totalTasks} bài tập`}
                            </span>
                          </div>
                          <div style={{ fontWeight: 700, fontSize: 15, color: '#172B3A', marginBottom: 5 }}>{sk.title}</div>
                          <div style={{ fontSize: 12.5, color: '#64748B', lineHeight: 1.5 }}>{sk.description}</div>
                        </div>

                        {isTyping ? (
                          <div style={{ fontSize: 12.5, fontWeight: 700, color: '#7C3AED', display: 'flex', alignItems: 'center', gap: 6 }}>
                            Mở phòng luyện gõ <i className="fa-solid fa-arrow-right" />
                          </div>
                        ) : (
                          <div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: '#64748B', marginBottom: 5 }}>
                              <span>Hoàn thành: {sk.completedTasks}/{sk.totalTasks}</span>
                              <span>{pct}%</span>
                            </div>
                            <div style={{ height: 6, borderRadius: 999, background: '#E2E8F0', overflow: 'hidden' }}>
                              <div style={{ width: `${pct}%`, height: '100%', background: '#2B84D8', borderRadius: 999 }} />
                            </div>
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 5. Filter & Search Bar */}
              <div className="td-card" style={{ marginBottom: 18, padding: 16 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {[
                      { key: 'ALL', label: 'Tất cả' },
                      { key: 'WORD', label: 'Word' },
                      { key: 'EXCEL', label: 'Excel' },
                      { key: 'POWERPOINT', label: 'PowerPoint' },
                    ].map((tab) => (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => setSkillFilter(tab.key)}
                        style={{
                          padding: '7px 14px',
                          borderRadius: 9,
                          border: skillFilter === tab.key ? '1px solid #2B84D8' : '1px solid #E2E8F0',
                          background: skillFilter === tab.key ? '#F0F7FF' : '#FFFFFF',
                          color: skillFilter === tab.key ? '#1D6FB8' : '#475569',
                          fontWeight: 700,
                          fontSize: 13,
                          cursor: 'pointer',
                        }}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', flex: '1 1 320px', justifyContent: 'flex-end' }}>
                    <select
                      value={difficultyFilter}
                      onChange={(e) => setDifficultyFilter(e.target.value)}
                      style={{ height: 36, padding: '0 10px', borderRadius: 8, border: '1px solid #E2E8F0', background: '#fff', fontSize: 13 }}
                    >
                      <option value="ALL">Mọi mức độ khó</option>
                      <option value="EASY">Cơ bản</option>
                      <option value="MEDIUM">Trung bình</option>
                      <option value="HARD">Nâng cao</option>
                    </select>
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      style={{ height: 36, padding: '0 10px', borderRadius: 8, border: '1px solid #E2E8F0', background: '#fff', fontSize: 13 }}
                    >
                      <option value="ALL">Mọi trạng thái</option>
                      <option value="NOT_DONE">Chưa hoàn thành</option>
                      <option value="COMPLETED">Đã hoàn thành</option>
                    </select>
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Tìm bài thực hành..."
                      style={{ height: 36, padding: '0 12px', borderRadius: 8, border: '1px solid #E2E8F0', minWidth: 200, fontSize: 13 }}
                    />
                  </div>
                </div>
              </div>

              {/* 6. Practical Exercise List */}
              {filteredTasks.length === 0 ? (
                <div className="td-card">
                  <EmptyState
                    icon="fa-folder-open"
                    title="Chưa có bài thực hành phù hợp"
                    description="Hãy thử đổi bộ lọc hoặc nhấn 'Tạo bài tập với AI' để tạo ngay một bài thực hành mới theo nhu cầu của bạn."
                    action={
                      <button type="button" className="btn btn-sm btn-primary" onClick={() => setAiModalOpen(true)}>
                        <i className="fa-solid fa-wand-magic-sparkles" style={{ marginRight: 6 }} />
                        Tạo bài tập với AI
                      </button>
                    }
                  />
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(330px, 1fr))', gap: 16 }}>
                  {filteredTasks.map((task) => {
                    const meta = SKILL_META[task.skill] || SKILL_META.WORD;
                    return (
                      <div key={task.id} className="td-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10 }}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '3px 10px', borderRadius: 999, background: meta.bg, color: meta.color, fontSize: 12, fontWeight: 700 }}>
                              <SkillIcon skillKey={task.skill} size={15} /> {meta.short}
                            </span>
                            <div style={{ display: 'flex', gap: 6 }}>
                              <StatusBadge tone={task.difficulty === 'HARD' ? 'error' : task.difficulty === 'MEDIUM' ? 'warning' : 'info'}>
                                {task.difficultyLabel}
                              </StatusBadge>
                              {task.completed ? (
                                <StatusBadge tone="success" icon="fa-check">Hoàn thành</StatusBadge>
                              ) : (
                                <StatusBadge tone="neutral">Chưa hoàn thành</StatusBadge>
                              )}
                            </div>
                          </div>

                          <h4 style={{ margin: '0 0 6px', fontSize: 15.5, fontWeight: 700, color: '#172B3A', lineHeight: 1.4 }}>
                            {task.title}
                          </h4>
                          <p style={{ margin: 0, fontSize: 13, color: '#475569', lineHeight: 1.5, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                            {task.description || 'Thực hành thao tác trực tiếp trên tệp tài liệu và nhận chấm điểm tự động thang 10.'}
                          </p>
                        </div>

                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12.5, color: '#64748B', padding: '10px 0', borderTop: '1px dashed #E2E8F0', marginBottom: 10 }}>
                            <span><i className="fa-regular fa-clock" style={{ marginRight: 5 }} />{task.estimatedMinutes} phút</span>
                            <span><i className="fa-solid fa-list-check" style={{ marginRight: 5 }} />{task.criteriaCount} tiêu chí</span>
                            {task.bestScore10 !== null && task.bestScore10 !== undefined && (
                              <span style={{ fontWeight: 700, color: '#16A34A' }}>
                                Cao nhất: {Number(task.bestScore10).toFixed(1)}/10
                              </span>
                            )}
                          </div>
                          <Link
                            to={`/practice/tasks/${task.id}`}
                            className={`btn btn-sm ${task.attempted ? 'btn-outline' : 'btn-primary'}`}
                            style={{ width: '100%', justifyContent: 'center', display: 'inline-flex', alignItems: 'center', gap: 6 }}
                          >
                            <i className={`fa-solid ${task.attempted ? 'fa-rotate-right' : 'fa-play'}`} />
                            {task.attempted ? 'Luyện tập lại' : 'Bắt đầu luyện tập'}
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* AI Smart Practice Modal */}
      {aiModalOpen && (
        <div
          style={{ position: 'fixed', inset: 0, zIndex: 9995, background: 'rgba(15, 23, 42, 0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
          onClick={() => setAiModalOpen(false)}
        >
          <div
            style={{ background: '#fff', borderRadius: 16, width: '100%', maxWidth: 640, maxHeight: '90vh', overflow: 'hidden', display: 'flex', flexDirection: 'column', border: '1px solid #E2E8F0' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ padding: '16px 22px', borderBottom: '1px solid #E2E8F0', background: '#F0F7FF', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: '#172B3A' }}>
                  <i className="fa-solid fa-wand-magic-sparkles" style={{ color: '#2B84D8', marginRight: 8 }} />
                  Tạo bài tập thực hành với AI
                </h3>
                <p style={{ margin: '2px 0 0', fontSize: 12.5, color: '#475569' }}>
                  AI sẽ sinh đề thực hành kèm tiêu chí chấm điểm và tệp đề bài PDF.
                </p>
              </div>
              <button type="button" className="td-icon-btn" onClick={() => setAiModalOpen(false)}>
                <i className="fa-solid fa-xmark" />
              </button>
            </div>

            <div style={{ padding: 22, overflowY: 'auto' }}>
              {!aiResult ? (
                <form onSubmit={handleAiGenerate} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                    <div>
                      <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 6 }}>Chủ đề</label>
                      <select
                        value={aiForm.topic}
                        onChange={(e) => setAiForm({ ...aiForm, topic: e.target.value })}
                        style={{ width: '100%', height: 38, borderRadius: 8, border: '1px solid #E2E8F0', padding: '0 10px' }}
                      >
                        <option value="Microsoft Word">Microsoft Word</option>
                        <option value="Microsoft Excel">Microsoft Excel</option>
                        <option value="Microsoft PowerPoint">Microsoft PowerPoint</option>
                      </select>
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 6 }}>Mức độ khó</label>
                      <select
                        value={aiForm.difficulty}
                        onChange={(e) => setAiForm({ ...aiForm, difficulty: e.target.value })}
                        style={{ width: '100%', height: 38, borderRadius: 8, border: '1px solid #E2E8F0', padding: '0 10px' }}
                      >
                        <option value="Cơ bản">Cơ bản</option>
                        <option value="Trung bình">Trung bình</option>
                        <option value="Nâng cao">Nâng cao</option>
                      </select>
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 12 }}>
                    <div>
                      <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 6 }}>Nội dung kiến thức *</label>
                      <input
                        type="text"
                        required
                        placeholder="VD: Hàm VLOOKUP và biểu đồ cột, hoặc Trộn thư Mail Merge..."
                        value={aiForm.knowledge}
                        onChange={(e) => setAiForm({ ...aiForm, knowledge: e.target.value })}
                        style={{ width: '100%', height: 38, borderRadius: 8, border: '1px solid #E2E8F0', padding: '0 12px' }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 6 }}>Thời gian thực hành</label>
                      <select
                        value={aiForm.duration}
                        onChange={(e) => setAiForm({ ...aiForm, duration: e.target.value })}
                        style={{ width: '100%', height: 38, borderRadius: 8, border: '1px solid #E2E8F0', padding: '0 10px' }}
                      >
                        <option value="15 phút">15 phút</option>
                        <option value="30 phút">30 phút</option>
                        <option value="45 phút">45 phút</option>
                        <option value="60 phút">60 phút</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 6 }}>Yêu cầu bổ sung (tùy chọn)</label>
                    <textarea
                      rows={3}
                      placeholder="VD: Tình huống thực tế quản lý doanh thu cửa hàng bán lẻ..."
                      value={aiForm.extraNotes}
                      onChange={(e) => setAiForm({ ...aiForm, extraNotes: e.target.value })}
                      style={{ width: '100%', borderRadius: 8, border: '1px solid #E2E8F0', padding: 10 }}
                    />
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => setAiModalOpen(false)}>Hủy</button>
                    <button type="submit" className="btn btn-primary btn-sm" disabled={aiGenerating}>
                      {aiGenerating ? <><i className="fa-solid fa-spinner fa-spin" style={{ marginRight: 6 }} />Đang tạo đề...</> : 'Tạo bài tập ngay'}
                    </button>
                  </div>
                </form>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div style={{ padding: 14, borderRadius: 10, background: '#ECFDF5', border: '1px solid #BBF7D0', color: '#166534', fontSize: 13.5, fontWeight: 600 }}>
                    <i className="fa-solid fa-circle-check" style={{ marginRight: 6 }} />
                    {aiResult.exerciseTitle}
                  </div>
                  <div style={{ whiteSpace: 'pre-wrap', fontSize: 13.5, color: '#172B3A', lineHeight: 1.6, background: '#F8FAFC', padding: 14, borderRadius: 10, border: '1px solid #E2E8F0', maxHeight: 300, overflowY: 'auto' }}>
                    {aiResult.answer}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                    {aiResult.pdfUrl ? (
                      <a href={aiResult.pdfUrl} target="_blank" rel="noreferrer" className="btn btn-primary btn-sm">
                        <i className="fa-solid fa-file-pdf" style={{ marginRight: 6 }} />
                        Tải đề bài PDF
                      </a>
                    ) : <span />}
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => setAiResult(null)}>Tạo đề khác</button>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => setAiModalOpen(false)}>Đóng</button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </MainLayout>
  );
}
