import React, { useEffect, useState, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../../api/client';
import MainLayout from '../../layouts/MainLayout';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

const EXAM_FILTERS = [
  { key: 'all', label: 'Tất cả đề thi' },
  { key: 'Tin học cơ bản', label: 'Tin học cơ bản' },
  { key: 'Tin học nâng cao', label: 'Tin học nâng cao' },
  { key: 'Word', label: 'MS Word' },
  { key: 'Excel', label: 'MS Excel' },
  { key: 'PowerPoint', label: 'MS PowerPoint' },
];

export default function PracticePage() {
  const { isInstructor } = useAuth();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = (() => {
    const t = searchParams.get('tab');
    if (t === 'challenges' || t === 'code') return 'challenges';
    if (t === 'typing') return 'typing';
    return 'mockExams';
  })();

  const [activeTab, setActiveTab] = useState(initialTab);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({
    mockExams: [],
    certExams: [],
    certSubjects: [],
    challenges: [],
    courses: [],
    totalQuestions: 0,
    solvedCount: 0,
    totalCount: 0,
    userStats: {},
  });

  // Exam filters
  const [examFilter, setExamFilter] = useState('all');
  const [examSearch, setExamSearch] = useState('');

  // Challenge filters
  const [challengeSearch, setChallengeSearch] = useState('');
  const [selectedCourseId, setSelectedCourseId] = useState(searchParams.get('courseId') || '');
  const [selectedDifficulty, setSelectedDifficulty] = useState(searchParams.get('difficulty') || '');

  useEffect(() => {
    let mounted = true;
    const fetchHub = async () => {
      setLoading(true);
      try {
        const params = {};
        if (selectedCourseId) params.courseId = selectedCourseId;
        if (selectedDifficulty) params.difficulty = selectedDifficulty;
        const res = await api.get('/api/web/practice', { params });
        if (mounted && res.data?.success) {
          setData(res.data);
        }
      } catch (err) {
        toast.error(err.response?.data?.error || 'Không thể tải dữ liệu luyện tập.');
      } finally {
        if (mounted) setLoading(false);
      }
    };
    fetchHub();
    return () => { mounted = false; };
  }, [selectedCourseId, selectedDifficulty]);

  const switchTab = (tab) => {
    setActiveTab(tab);
    const next = new URLSearchParams(searchParams);
    next.set('tab', tab);
    setSearchParams(next, { replace: true });
  };

  const filteredCertExams = useMemo(() => {
    const q = examSearch.trim().toLowerCase();
    const flt = examFilter.toLowerCase();
    return (data.certExams || []).filter((ce) => {
      const title = (ce.title || '').toLowerCase();
      const cat = (ce.certificate || '').toLowerCase();
      const subj = (ce.subject?.name || '').toLowerCase();
      const matchCat = examFilter === 'all' || cat.includes(flt) || subj.includes(flt) || title.includes(flt);
      const matchSearch = !q || title.includes(q) || cat.includes(q) || subj.includes(q);
      return matchCat && matchSearch;
    });
  }, [data.certExams, examFilter, examSearch]);

  const filteredMockExams = useMemo(() => {
    const q = examSearch.trim().toLowerCase();
    const flt = examFilter.toLowerCase();
    return (data.mockExams || []).filter((e) => {
      const title = (e.title || '').toLowerCase();
      const cat = (e.category || '').toLowerCase();
      const matchCat = examFilter === 'all' || cat.includes(flt) || title.includes(flt);
      const matchSearch = !q || title.includes(q) || cat.includes(q);
      return matchCat && matchSearch;
    });
  }, [data.mockExams, examFilter, examSearch]);

  const filteredChallenges = useMemo(() => {
    const q = challengeSearch.trim().toLowerCase();
    return (data.challenges || []).filter((c) => {
      if (!q) return true;
      return (
        (c.title || '').toLowerCase().includes(q) ||
        (c.tags || '').toLowerCase().includes(q) ||
        (c.courseTitle || '').toLowerCase().includes(q)
      );
    });
  }, [data.challenges, challengeSearch]);

  return (
    <MainLayout>
      <main className="section" style={{ paddingTop: 24, minHeight: '80vh' }}>
        <div className="container">
          {/* Top Tabs & Quick Actions */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14, marginBottom: 22 }}>
            <div style={{ display: 'flex', gap: 10, borderBottom: '2px solid var(--line, #dbeafe)', paddingBottom: 12, overflowX: 'auto' }}>
              <button
                type="button"
                onClick={() => switchTab('mockExams')}
                style={{
                  background: activeTab === 'mockExams' ? '#f0f7ff' : '#fff',
                  border: `1px solid ${activeTab === 'mockExams' ? '#0284c7' : '#dbeafe'}`,
                  padding: '11px 20px',
                  fontSize: 14.5,
                  fontWeight: 700,
                  color: activeTab === 'mockExams' ? '#0c4a6e' : '#2b5b7c',
                  borderRadius: 10,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  whiteSpace: 'nowrap',
                }}
              >
                <i className="fa-solid fa-graduation-cap" />
                <span>1. Đề Mô Phỏng (Đề thi thử)</span>
              </button>

              <button
                type="button"
                onClick={() => switchTab('challenges')}
                style={{
                  background: activeTab === 'challenges' ? '#f0f7ff' : '#fff',
                  border: `1px solid ${activeTab === 'challenges' ? '#0284c7' : '#dbeafe'}`,
                  padding: '11px 20px',
                  fontSize: 14.5,
                  fontWeight: 700,
                  color: activeTab === 'challenges' ? '#0c4a6e' : '#2b5b7c',
                  borderRadius: 10,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  whiteSpace: 'nowrap',
                }}
              >
                <i className="fa-solid fa-code" />
                <span>2. Luyện Code</span>
                <span className="badge" style={{ background: '#dbeafe', color: '#1e40af', fontSize: 11.5, padding: '2px 7px', borderRadius: 12 }}>
                  {(data.challenges || []).length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => switchTab('typing')}
                style={{
                  background: activeTab === 'typing' ? '#f0f7ff' : '#fff',
                  border: `1px solid ${activeTab === 'typing' ? '#0284c7' : '#dbeafe'}`,
                  padding: '11px 20px',
                  fontSize: 14.5,
                  fontWeight: 700,
                  color: activeTab === 'typing' ? '#0c4a6e' : '#2b5b7c',
                  borderRadius: 10,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  whiteSpace: 'nowrap',
                }}
              >
                <i className="fa-solid fa-keyboard" />
                <span>3. Luyện Gõ 10 Ngón</span>
              </button>
            </div>

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <Link to="/practice/quiz" className="btn btn-outline" style={{ borderRadius: 10, fontSize: 13.5, padding: '9px 15px', background: '#fff' }}>
                <i className="fa-solid fa-bolt" style={{ color: '#0ea5e9' }} /> Luyện trắc nghiệm ({data.totalQuestions || 0})
              </Link>
              <Link to="/practice/history" className="btn btn-outline" style={{ borderRadius: 10, fontSize: 13.5, padding: '9px 15px', background: '#fff' }}>
                <i className="fa-solid fa-file-circle-check" /> Lịch sử thực hành
              </Link>
              <Link to="/mock-exam/history" className="btn btn-outline" style={{ borderRadius: 10, fontSize: 13.5, padding: '9px 15px', background: '#fff' }}>
                <i className="fa-solid fa-clock-rotate-left" /> Lịch sử thi thử
              </Link>
              {isInstructor && (
                <>
                  <Link to="/practice/create" className="btn btn-outline" style={{ borderRadius: 10, fontSize: 13.5, padding: '9px 15px', background: '#fff' }}>
                    <i className="fa-solid fa-circle-plus" /> Thêm câu hỏi
                  </Link>
                  <Link to="/certbank/exams" className="btn btn-primary" style={{ borderRadius: 10, fontSize: 13.5, padding: '9px 16px', background: '#0ea5e9', borderColor: '#0ea5e9' }}>
                    <i className="fa-solid fa-plus-circle" /> Quản lý đề thi
                  </Link>
                </>
              )}
            </div>
          </div>

          {loading ? (
            <div style={{ textAlign: 'center', padding: 60, color: '#527a9a' }}>
              <i className="fa-solid fa-spinner fa-spin" style={{ fontSize: 28, marginBottom: 10 }} />
              <div>Đang tải dữ liệu luyện tập...</div>
            </div>
          ) : (
            <>
              {/* TAB 1: MOCK EXAMS & CERT EXAMS */}
              {activeTab === 'mockExams' && (
                <div>
                  <div style={{ background: '#fff', border: '1px solid #dbeafe', borderRadius: 14, padding: '14px 18px', marginBottom: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 13, fontWeight: 700, color: '#527a9a', marginRight: 4 }}>
                        <i className="fa-solid fa-filter" /> Phân loại:
                      </span>
                      {EXAM_FILTERS.map((f) => {
                        const isAct = examFilter === f.key;
                        return (
                          <button
                            key={f.key}
                            type="button"
                            onClick={() => setExamFilter(f.key)}
                            style={{
                              borderRadius: 20,
                              padding: '5px 14px',
                              fontSize: 13,
                              fontWeight: isAct ? 700 : 600,
                              background: isAct ? '#0ea5e9' : '#edf6ff',
                              color: isAct ? '#fff' : '#2b5b7c',
                              border: isAct ? 'none' : '1px solid #cbd5e1',
                              cursor: 'pointer',
                            }}
                          >
                            {f.label}
                          </button>
                        );
                      })}
                    </div>

                    <div style={{ minWidth: 240, flex: 1, maxWidth: 320 }}>
                      <input
                        value={examSearch}
                        onChange={(e) => setExamSearch(e.target.value)}
                        placeholder="Tìm kiếm đề thi thử..."
                        style={{ width: '100%', padding: '8px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13, boxSizing: 'border-box' }}
                      />
                    </div>
                  </div>

                  {filteredCertExams.length === 0 && filteredMockExams.length === 0 ? (
                    <div className="empty-placeholder" style={{ padding: '64px 20px', textAlign: 'center', background: '#fff', borderRadius: 14, border: '1px dashed var(--line, #dbeafe)' }}>
                      <div style={{ fontSize: 48, marginBottom: 12, color: '#f59e0b' }}><i className="fa-solid fa-trophy" /></div>
                      <h3 style={{ fontSize: 22, fontWeight: 700, color: 'var(--ink)', margin: '0 0 8px' }}>Chưa có bộ đề thi thử phù hợp</h3>
                      <p style={{ fontSize: 15, color: 'var(--muted)', maxWidth: 500, margin: '0 auto 20px' }}>
                        Các bộ đề thi thử trắc nghiệm &amp; thực hành Office đang được cập nhật.
                      </p>
                    </div>
                  ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: 20, marginTop: 16 }}>
                      {filteredCertExams.map((ce) => (
                        <div
                          key={`cert-${ce.id}`}
                          style={{
                            background: '#fff',
                            border: '1px solid #dbeafe',
                            borderRadius: 14,
                            padding: 22,
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'space-between',
                            boxShadow: '0 2px 6px rgba(0,0,0,0.03)',
                          }}
                        >
                          <div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                              <span className="badge" style={{ background: '#e0f2fe', color: '#0369a1', fontSize: 11.5, padding: '3px 9px', borderRadius: 6, fontWeight: 700 }}>
                                {ce.certificate || 'Tin học chuẩn'}
                              </span>
                              <span
                                style={{
                                  fontSize: 11,
                                  padding: '3px 8px',
                                  borderRadius: 12,
                                  fontWeight: 700,
                                  background: ce.theoryOnly ? '#dbeafe' : ce.practiceOnly ? '#f3e8ff' : '#f0f7ff',
                                  color: ce.theoryOnly ? '#1e40af' : ce.practiceOnly ? '#6b21a8' : '#0369a1',
                                }}
                              >
                                {ce.formatLabel || 'Kết hợp'}
                              </span>
                            </div>

                            <h3 style={{ margin: '0 0 8px', fontSize: 17, fontWeight: 800, color: '#0c4a6e', lineHeight: 1.4 }}>
                              <Link to={`/certbank/simulation/exam/${ce.id}`} style={{ color: 'inherit', textDecoration: 'none' }}>
                                {ce.title}
                              </Link>
                            </h3>
                            <p style={{ margin: '0 0 16px', fontSize: 13.5, color: '#527a9a', lineHeight: 1.5 }}>
                              {ce.description || 'Bộ đề thi thử mô phỏng kiến thức lý thuyết và kỹ năng thực hành.'}
                            </p>
                          </div>

                          <div>
                            <div style={{ background: '#f0f7ff', borderRadius: 10, padding: '10px 12px', marginBottom: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5, color: '#2b5b7c', flexWrap: 'wrap', gap: 6 }}>
                              <span><i className="fa-solid fa-clock" style={{ color: '#0ea5e9' }} /> <b>{ce.durationMinutes} phút</b></span>
                              <span><i className="fa-solid fa-list-check" style={{ color: '#0284c7' }} /> <b>{ce.questionCount} câu TN</b></span>
                              {!ce.theoryOnly && (
                                <span><i className="fa-solid fa-file-word" style={{ color: '#7c3aed' }} /> <b>{ce.taskCount} bài TH</b></span>
                              )}
                              <span><i className="fa-solid fa-bullseye" style={{ color: '#d97706' }} /> Đạt: <b>{ce.passScore}đ</b></span>
                            </div>

                            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                              <Link to={`/certbank/simulation/exam/${ce.id}`} className="btn btn-outline" style={{ borderRadius: 8, padding: '8px 12px', fontSize: 13, whiteSpace: 'nowrap' }}>
                                <i className="fa-solid fa-circle-info" /> Quy chế
                              </Link>
                              <Link to={`/certbank/simulation/exam/${ce.id}/start`} className="btn btn-primary" style={{ flex: 1, justifyContent: 'center', borderRadius: 8, padding: '8px 14px', fontSize: 13.5, background: '#0ea5e9', borderColor: '#0ea5e9' }}>
                                Vào phòng thi <i className="fa-solid fa-arrow-right" />
                              </Link>
                            </div>
                          </div>
                        </div>
                      ))}

                      {filteredMockExams.map((exam) => (
                        <div
                          key={`mock-${exam.id}`}
                          style={{
                            background: '#fff',
                            border: '1px solid #dbeafe',
                            borderRadius: 14,
                            padding: 22,
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'space-between',
                            boxShadow: '0 2px 6px rgba(0,0,0,0.03)',
                          }}
                        >
                          <div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                              <span className="badge" style={{ background: '#f0f7ff', color: '#0369a1', fontSize: 11.5, padding: '3px 9px', borderRadius: 6, fontWeight: 700 }}>
                                {exam.category || 'Microsoft Word'}
                              </span>
                              <span className="badge" style={{ background: '#edf6ff', color: '#2b5b7c', fontSize: 11, padding: '3px 8px', borderRadius: 12, fontWeight: 700 }}>
                                {exam.type && exam.type !== 'Đề thi tải lên' ? exam.type : 'Trắc nghiệm'}
                              </span>
                            </div>

                            <h3 style={{ margin: '0 0 8px', fontSize: 17, fontWeight: 800, color: '#0c4a6e', lineHeight: 1.4 }}>
                              <Link to={`/mock-exam/info/${exam.id}`} style={{ color: 'inherit', textDecoration: 'none' }}>
                                {exam.title}
                              </Link>
                            </h3>
                            <p style={{ margin: '0 0 16px', fontSize: 13.5, color: '#527a9a', lineHeight: 1.5 }}>
                              {exam.description && !exam.description.startsWith('Tải lên từ tập tin:')
                                ? exam.description
                                : 'Đề thi trắc nghiệm tổng hợp kiến thức có tính giờ và chấm điểm tự động.'}
                            </p>
                          </div>

                          <div>
                            <div style={{ background: '#f0f7ff', borderRadius: 10, padding: '10px 12px', marginBottom: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5, color: '#2b5b7c' }}>
                              <span><i className="fa-solid fa-clock" style={{ color: '#0ea5e9' }} /> <b>{exam.durationMinutes || 60} phút</b></span>
                              <span><i className="fa-solid fa-circle-question" style={{ color: '#0284c7' }} /> <b>{exam.totalQuestions || 0} câu</b></span>
                              <span><i className="fa-solid fa-bullseye" style={{ color: '#d97706' }} /> Đạt: <b>{exam.passMark || 70}%</b></span>
                            </div>

                            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                              <Link to={`/mock-exam/info/${exam.id}`} className="btn btn-outline" style={{ borderRadius: 8, padding: '8px 12px', fontSize: 13, whiteSpace: 'nowrap' }}>
                                <i className="fa-solid fa-circle-info" /> Quy chế
                              </Link>
                              <Link to={`/mock-exam/${exam.id}/room`} className="btn btn-primary" style={{ flex: 1, justifyContent: 'center', borderRadius: 8, padding: '8px 14px', fontSize: 13.5 }}>
                                Vào phòng thi <i className="fa-solid fa-arrow-right" />
                              </Link>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: CODING CHALLENGES */}
              {activeTab === 'challenges' && (
                <div>
                  <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 20, background: '#fff', padding: 14, borderRadius: 12, border: '1px solid #dbeafe' }}>
                    <input
                      value={challengeSearch}
                      onChange={(e) => setChallengeSearch(e.target.value)}
                      placeholder="Tìm thử thách lập trình..."
                      style={{ flex: 1, minWidth: 200, padding: '8px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13.5 }}
                    />

                    <select
                      className="select"
                      value={selectedCourseId}
                      onChange={(e) => setSelectedCourseId(e.target.value)}
                      style={{ minWidth: 180 }}
                    >
                      <option value="">Tất cả khóa học</option>
                      {(data.courses || []).map((crs) => (
                        <option key={crs.id} value={crs.id}>{crs.title}</option>
                      ))}
                    </select>

                    <select
                      className="select"
                      value={selectedDifficulty}
                      onChange={(e) => setSelectedDifficulty(e.target.value)}
                      style={{ minWidth: 140 }}
                    >
                      <option value="">Tất cả độ khó</option>
                      <option value="EASY">Dễ</option>
                      <option value="MEDIUM">Trung bình</option>
                      <option value="HARD">Khó</option>
                    </select>

                    <div style={{ display: 'flex', alignItems: 'center', fontSize: 13, color: '#0369a1', fontWeight: 700, padding: '0 8px' }}>
                      Đã giải: {data.solvedCount || 0} / {data.totalCount || 0}
                    </div>
                  </div>

                  {filteredChallenges.length === 0 ? (
                    <div className="empty-placeholder" style={{ padding: '64px 20px', textAlign: 'center', background: '#fff', borderRadius: 14, border: '1px dashed var(--line, #dbeafe)' }}>
                      <div style={{ fontSize: 48, marginBottom: 12, color: '#0284c7' }}><i className="fa-solid fa-laptop-code" /></div>
                      <h3 style={{ fontSize: 22, fontWeight: 700, color: 'var(--ink)', margin: '0 0 8px' }}>Không có thử thách lập trình nào</h3>
                      <p style={{ fontSize: 15, color: 'var(--muted)', maxWidth: 500, margin: '0 auto' }}>
                        Các bài tập thuật toán và lập trình sẽ sớm được cập nhật tại đây.
                      </p>
                    </div>
                  ) : (
                    filteredChallenges.map((c) => (
                      <div
                        key={c.id}
                        style={{
                          background: '#fff',
                          border: '1px solid #dbeafe',
                          borderRadius: 12,
                          padding: '16px 20px',
                          marginBottom: 12,
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 16,
                          flexWrap: 'wrap',
                        }}
                      >
                        <div style={{ flex: 1, minWidth: 260 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                            <span
                              className="badge"
                              style={{
                                fontSize: 11,
                                background: c.difficulty === 'EASY' ? '#e0f2fe' : c.difficulty === 'MEDIUM' ? '#fef3c7' : '#fee2e2',
                                color: c.difficulty === 'EASY' ? '#0369a1' : c.difficulty === 'MEDIUM' ? '#b45309' : '#b91c1c',
                                padding: '2px 8px',
                                borderRadius: 6,
                                fontWeight: 700,
                              }}
                            >
                              {c.difficulty === 'EASY' ? 'Dễ' : c.difficulty === 'MEDIUM' ? 'Trung bình' : 'Khó'}
                            </span>
                            {c.courseTitle && (
                              <span style={{ fontSize: 12, color: '#0284c7', fontWeight: 600 }}>{c.courseTitle}</span>
                            )}
                            {c.solved && (
                              <span style={{ fontSize: 12, color: '#0ea5e9', fontWeight: 700 }}>
                                <i className="fa-solid fa-circle-check" /> Đã giải
                              </span>
                            )}
                          </div>
                          <h4 style={{ margin: '0 0 4px', fontSize: 16, fontWeight: 700, color: '#0c4a6e' }}>
                            <Link to={`/challenges/${c.id}`} style={{ color: 'inherit', textDecoration: 'none' }}>
                              {c.title}
                            </Link>
                          </h4>
                          <div style={{ fontSize: 12.5, color: '#527a9a', display: 'flex', gap: 14, alignItems: 'center' }}>
                            <span><i className="fa-solid fa-coins" style={{ color: '#f59e0b' }} /> <strong>{c.points}</strong> điểm</span>
                            <span><i className="fa-solid fa-users" /> {c.stats?.submissionCount || 0} lượt nộp</span>
                            <span><i className="fa-solid fa-check-double" style={{ color: '#0ea5e9' }} /> AC: {c.stats?.acRate || 0}%</span>
                          </div>
                        </div>

                        <Link to={`/challenges/${c.id}`} className="btn btn-sm btn-primary" style={{ whiteSpace: 'nowrap', borderRadius: 8, padding: '8px 16px' }}>
                          {c.solved ? (
                            <>Làm lại <i className="fa-solid fa-rotate-right" style={{ fontSize: 11 }} /></>
                          ) : (
                            <>Giải bài <i className="fa-solid fa-arrow-right" style={{ fontSize: 11 }} /></>
                          )}
                        </Link>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* TAB 3: TYPING HUB */}
              {activeTab === 'typing' && (
                <div
                  style={{
                    background: '#f0f7ff',
                    border: '1px solid #dbeafe',
                    borderRadius: 20,
                    padding: '36px 32px',
                    color: '#0c4a6e',
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                    gap: 28,
                    alignItems: 'center',
                    boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)',
                  }}
                >
                  <div>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: 'rgba(255,255,255,0.75)', color: '#0284c7', border: '1px solid #dbeafe', padding: '5px 14px', borderRadius: 20, fontSize: 12.5, fontWeight: 700, marginBottom: 14 }}>
                      <i className="fa-solid fa-keyboard" /> CÔNG CỤ LUYỆN TẬP TIN HỌC VĂN PHÒNG
                    </div>
                    <h2 style={{ margin: '0 0 10px', fontSize: 26, fontWeight: 800, color: '#0c4a6e' }}>
                      Thử thách Luyện Gõ 10 Ngón &amp; Soạn Thảo Chuẩn Thể Thức
                    </h2>
                    <p style={{ margin: '0 0 24px', fontSize: 15, color: '#0369a1', lineHeight: 1.6 }}>
                      Rèn luyện tốc độ gõ phím (WPM), độ chính xác và chuẩn hóa thể thức văn bản hành chính theo Nghị định 30/2020/NĐ-CP. Có bảng xếp hạng vinh danh Top học viên hàng tuần.
                    </p>
                    {data.userStats?.bestTypingWpm > 0 && (
                      <div style={{ marginBottom: 18, fontSize: 14, fontWeight: 700, color: '#0c4a6e' }}>
                        Kỷ lục hiện tại của bạn: <span style={{ color: '#0284c7' }}>{data.userStats.bestTypingWpm} WPM</span> ({data.userStats.bestTypingAccuracy}% chính xác)
                      </div>
                    )}
                    <Link
                      to="/practice/typing"
                      className="btn"
                      style={{
                        background: '#ffffff',
                        color: '#0c4a6e',
                        border: '1.5px solid #7dd3fc',
                        fontSize: 15,
                        fontWeight: 800,
                        padding: '12px 28px',
                        borderRadius: 12,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 8,
                        textDecoration: 'none',
                      }}
                    >
                      <i className="fa-solid fa-play" style={{ color: '#0284c7' }} /> BẮT ĐẦU LUYỆN GÕ PHÍM NGAY <i className="fa-solid fa-arrow-right" />
                    </Link>
                  </div>

                  <div style={{ borderRadius: 14, overflow: 'hidden', border: '1px solid #dbeafe', height: 220, background: '#e0f2fe', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <img
                      src="/images/courses/typing.jpg"
                      alt="Luyện gõ phím 10 ngón"
                      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                      onError={(e) => { e.currentTarget.style.display = 'none'; }}
                    />
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </main>
    </MainLayout>
  );
}
