import React, { useEffect, useState, useCallback, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Line, Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import api from '../../api/client';
import MainLayout from '../../layouts/MainLayout';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import './AssessmentStyles.css';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Title, Tooltip, Legend, Filler);

function getSubjectBadgeStyle(subjectCode, subjectName, title) {
  const hay = `${subjectCode || ''} ${subjectName || ''} ${title || ''}`.toLowerCase();
  if (hay.includes('word')) {
    return { letter: 'W', bg: '#eff6ff', color: '#2563eb' };
  }
  if (hay.includes('excel')) {
    return { letter: 'X', bg: '#ecfdf5', color: '#16a34a' };
  }
  if (hay.includes('powerpoint') || hay.includes('ppt')) {
    return { letter: 'P', bg: '#f0f7ff', color: '#1d6fb8' };
  }
  return { letter: 'IT', bg: '#f5f3ff', color: '#7c3aed' };
}

function formatShortScore(val) {
  const n = Number(val || 0);
  if (Number.isInteger(n)) return String(n);
  return Number(n.toFixed(1)).toString();
}

export default function AssessmentHubPage({ defaultTab = 'ALL' }) {
  const { user, isInstructor } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const listRef = useRef(null);

  const initialMainTab =
    defaultTab === 'HISTORY' || location.pathname.includes('/history')
      ? 'HISTORY'
      : defaultTab === 'ANALYTICS' || location.pathname.includes('/analytics')
        ? 'ANALYTICS'
        : 'ASSESSMENTS';

  const [mainTab, setMainTab] = useState(initialMainTab); // ASSESSMENTS | HISTORY | ANALYTICS
  const [statusTab, setStatusTab] = useState('ALL'); // ALL | NOT_STARTED | IN_PROGRESS | COMPLETED
  const [levelTab, setLevelTab] = useState('ALL'); // ALL | BASIC | ADVANCED
  const [hasPassedBasic, setHasPassedBasic] = useState(false);
  const [loading, setLoading] = useState(true);
  const [meta, setMeta] = useState({ subjects: [] });
  const [kpis, setKpis] = useState({});
  const [statusCounts, setStatusCounts] = useState({ all: 0, notStarted: 0, inProgress: 0, completed: 0 });
  const [assessments, setAssessments] = useState([]);
  const [historyData, setHistoryData] = useState(null);

  const [subjectId, setSubjectId] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [keyword, setKeyword] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = { tab: statusTab };
      if (subjectId) params.subjectId = subjectId;
      if (difficulty) params.difficulty = difficulty;
      if (keyword.trim()) params.keyword = keyword.trim();

      const reqs = [
        api.get('/api/assessments/student/overview', { params }),
        api.get('/api/assessments/meta'),
      ];
      if (user && (mainTab === 'HISTORY' || mainTab === 'ANALYTICS')) {
        reqs.push(api.get('/api/assessments/student/history'));
      }

      const results = await Promise.all(reqs);
      if (results[0].data?.success) {
        setHasPassedBasic(Boolean(results[0].data.hasPassedBasic));
        setKpis(results[0].data.kpis || {});
        setStatusCounts(
          results[0].data.statusCounts || {
            all: (results[0].data.assessments || []).length,
            notStarted: 0,
            inProgress: 0,
            completed: 0,
          }
        );
        setAssessments(results[0].data.assessments || []);
      }
      if (results[1].data?.success) setMeta(results[1].data);
      if (results[2]?.data?.success) setHistoryData(results[2].data);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải dữ liệu đánh giá năng lực.');
    } finally {
      setLoading(false);
    }
  }, [mainTab, statusTab, subjectId, difficulty, keyword, user, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleExploreClick = () => {
    setMainTab('ASSESSMENTS');
    setTimeout(() => {
      listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const resetFilters = () => {
    setKeyword('');
    setSubjectId('');
    setDifficulty('');
    setStatusTab('ALL');
  };

  const trendChart = {
    labels: (historyData?.scoreTrend || []).map((t, i) => t.label || `Lần ${i + 1}`),
    datasets: [
      {
        label: 'Điểm đánh giá (Thang 10)',
        data: (historyData?.scoreTrend || []).map((t) => t.score),
        borderColor: '#e67e22',
        backgroundColor: 'rgba(230, 126, 34, 0.14)',
        fill: true,
        tension: 0.35,
      },
    ],
  };

  const topicChart = {
    labels: (historyData?.topicAverages || []).map((t) => t.topic),
    datasets: [
      {
        label: 'Điểm TB theo chủ đề',
        data: (historyData?.topicAverages || []).map((t) => t.avgScore),
        backgroundColor: 'rgba(37, 99, 235, 0.78)',
        borderRadius: 8,
      },
    ],
  };

  return (
    <MainLayout>
      <div className="ca-hub-wrap">
        {/* 1. Top Header */}
        <div className="ca-top-header">
          <div>
            <h1>Đánh giá năng lực</h1>
            <p>Khám phá năng lực và cải thiện kiến thức mỗi ngày.</p>
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            {isInstructor && (
              <Link to="/instructor/assessments" className="ca-history-btn" style={{ color: '#e67e22', borderColor: '#bae0fd', background: '#f0f7ff' }}>
                <i className="fa-solid fa-sliders" /> Quản lý bài đánh giá
              </Link>
            )}
            <button
              type="button"
              className="ca-history-btn"
              onClick={() => setMainTab('HISTORY')}
            >
              <i className="fa-solid fa-clock-rotate-left" /> Lịch sử đánh giá
            </button>
          </div>
        </div>

        {/* 2. Smart Assessment Hero Banner */}
        <div className="ca-smart-banner">
          <div style={{ flex: 1 }}>
            <div className="ca-smart-tag">
              <i className="fa-solid fa-wand-magic-sparkles" /> ĐÁNH GIÁ THÔNG MINH
            </div>
            <h2>Đánh giá năng lực Ứng dụng CNTT</h2>
            <p>
              Hệ thống mô phỏng và hỗ trợ ôn tập chứng chỉ Ứng dụng CNTT cơ bản &amp; nâng cao với phần thi Lý thuyết trắc nghiệm và Thực hành Office tự động.
            </p>
            <button type="button" className="ca-btn-orange" onClick={handleExploreClick}>
              Khám phá bài đánh giá
            </button>
          </div>

          {/* Clipboard Checklist Illustration */}
          <div style={{ flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg width="142" height="132" viewBox="0 0 142 132" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <circle cx="72" cy="68" r="54" fill="#FDE2C4" />
              <g transform="rotate(-7 70 64)">
                <rect x="36" y="18" width="66" height="86" rx="10" fill="#FFFFFF" stroke="#F3D1B0" strokeWidth="1.5" />
                <rect x="53" y="12" width="32" height="12" rx="5" fill="#E67E22" />
                {/* Row 1 */}
                <path d="M47 41L50.5 44.5L56.5 38.5" stroke="#E67E22" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                <rect x="63" y="39" width="28" height="5" rx="2.5" fill="#E5E7EB" />
                {/* Row 2 */}
                <path d="M47 59L50.5 62.5L56.5 56.5" stroke="#E67E22" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                <rect x="63" y="57" width="28" height="5" rx="2.5" fill="#E5E7EB" />
                {/* Row 3 */}
                <path d="M47 77L50.5 80.5L56.5 74.5" stroke="#E67E22" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                <rect x="63" y="75" width="24" height="5" rx="2.5" fill="#E5E7EB" />
              </g>
              <circle cx="107" cy="96" r="18" fill="#E67E22" stroke="#FFF3E3" strokeWidth="3" />
              <path d="M99.5 96L104.5 101L115 90.5" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
        </div>

        {/* 3. 4 KPI Stat Cards */}
        <div className="ca-stat-row">
          <div className="ca-stat-box">
            <span className="ca-stat-icon" style={{ background: '#ecfdf5', color: '#16a34a' }}>
              <i className="fa-regular fa-circle-check" />
            </span>
            <span className="ca-stat-title">Đã hoàn thành</span>
            <span className="ca-stat-num">{kpis.completedCount ?? 0}</span>
            <span className="ca-stat-sub">Bài đánh giá</span>
          </div>

          <div className="ca-stat-box">
            <span className="ca-stat-icon" style={{ background: '#eff6ff', color: '#2563eb' }}>
              <i className="fa-solid fa-arrow-trend-up" />
            </span>
            <span className="ca-stat-title">Điểm trung bình</span>
            <span className="ca-stat-num">{formatShortScore(kpis.averageScore)}</span>
            <span className="ca-stat-sub">Trên thang điểm 10</span>
          </div>

          <div className="ca-stat-box">
            <span className="ca-stat-icon" style={{ background: '#fef9c3', color: '#ca8a04' }}>
              <i className="fa-solid fa-trophy" />
            </span>
            <span className="ca-stat-title">Điểm cao nhất</span>
            <span className="ca-stat-num">{formatShortScore(kpis.highestScore)}</span>
            <span className="ca-stat-sub">Trên thang điểm 10</span>
          </div>

          <div className="ca-stat-box">
            <span className="ca-stat-icon" style={{ background: '#ccfbf1', color: '#0d9488' }}>
              <i className="fa-solid fa-bullseye" />
            </span>
            <span className="ca-stat-title">Tỷ lệ đạt</span>
            <span className="ca-stat-num">{Math.round(Number(kpis.passRate || 0))}%</span>
            <span className="ca-stat-sub">
              {kpis.passedAttempts ?? 0}/{kpis.totalAttempts ?? 0} bài đánh giá
            </span>
          </div>
        </div>

        {/* 4. 3 Underline Main Tabs */}
        <div className="ca-underline-tabs" ref={listRef}>
          <button
            type="button"
            className={`ca-underline-tab ${mainTab === 'ASSESSMENTS' ? 'active' : ''}`}
            onClick={() => setMainTab('ASSESSMENTS')}
          >
            Bài đánh giá
          </button>
          <button
            type="button"
            className={`ca-underline-tab ${mainTab === 'HISTORY' ? 'active' : ''}`}
            onClick={() => setMainTab('HISTORY')}
          >
            Lịch sử làm bài
          </button>
          <button
            type="button"
            className={`ca-underline-tab ${mainTab === 'ANALYTICS' ? 'active' : ''}`}
            onClick={() => setMainTab('ANALYTICS')}
          >
            Phân tích năng lực
          </button>
        </div>

        {/* TAB 1: Bài đánh giá */}
        {mainTab === 'ASSESSMENTS' && (
          <>
            {/* 2 Level Selection Cards: Tin học cơ bản & Tin học nâng cao */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 14, marginBottom: 18 }}>
              <button
                type="button"
                onClick={() => setLevelTab((v) => (v === 'BASIC' ? 'ALL' : 'BASIC'))}
                style={{
                  textAlign: 'left',
                  padding: '16px 18px',
                  borderRadius: 14,
                  border: levelTab === 'BASIC' ? '2px solid #2b84d8' : '1px solid #e5e7eb',
                  background: levelTab === 'BASIC' ? '#f0f7ff' : '#ffffff',
                  cursor: 'pointer',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <span style={{ fontWeight: 800, fontSize: 16, color: '#111827' }}>
                    <i className="fa-solid fa-layer-group" style={{ color: '#2b84d8', marginRight: 8 }} />
                    Tin học cơ bản
                  </span>
                  <span className="ca-badge ca-badge-orange">6 nhóm kiến thức</span>
                </div>
                <div style={{ fontSize: 13, color: '#4b5563', lineHeight: 1.5 }}>
                  CNTT cơ bản · Sử dụng máy tính · Word, Excel, PowerPoint cơ bản · Internet cơ bản.
                </div>
              </button>

              <button
                type="button"
                onClick={() => setLevelTab((v) => (v === 'ADVANCED' ? 'ALL' : 'ADVANCED'))}
                style={{
                  textAlign: 'left',
                  padding: '16px 18px',
                  borderRadius: 14,
                  border: levelTab === 'ADVANCED' ? '2px solid #2563eb' : '1px solid #e5e7eb',
                  background: levelTab === 'ADVANCED' ? '#eff6ff' : '#ffffff',
                  cursor: 'pointer',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <span style={{ fontWeight: 800, fontSize: 16, color: '#111827' }}>
                    <i className="fa-solid fa-award" style={{ color: '#2563eb', marginRight: 8 }} />
                    Tin học nâng cao
                  </span>
                  <span className={`ca-badge ${hasPassedBasic ? 'ca-badge-green' : 'ca-badge-slate'}`}>
                    {hasPassedBasic ? '✓ Đã đạt Cơ bản' : '3 mô đun nâng cao'}
                  </span>
                </div>
                <div style={{ fontSize: 13, color: '#4b5563', lineHeight: 1.5 }}>
                  Xử lý văn bản nâng cao · Sử dụng bảng tính nâng cao · Sử dụng trình chiếu nâng cao.
                </div>
              </button>
            </div>

            {/* Search & Filter Row */}
            <div className="ca-filter-bar">
              <div className="ca-search-input-wrap">
                <i className="fa-solid fa-magnifying-glass" />
                <input
                  type="text"
                  className="ca-search-input"
                  placeholder="Tìm kiếm bài đánh giá..."
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                />
              </div>

              <select
                className="ca-select"
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
              >
                <option value="">Chủ đề</option>
                {(meta.subjects || []).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>

              <select
                className="ca-select"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
              >
                <option value="">Độ khó</option>
                <option value="EASY">Cơ bản</option>
                <option value="MEDIUM">Trung bình</option>
                <option value="HARD">Nâng cao</option>
              </select>

              <button
                type="button"
                className="ca-filter-icon-btn"
                title="Đặt lại bộ lọc"
                onClick={resetFilters}
              >
                <i className="fa-solid fa-filter" />
              </button>
            </div>

            {/* Status Count Pills */}
            <div className="ca-pill-row">
              {[
                { key: 'ALL', label: `Tất cả (${statusCounts.all ?? 0})` },
                { key: 'NOT_STARTED', label: `Chưa thực hiện (${statusCounts.notStarted ?? 0})` },
                { key: 'IN_PROGRESS', label: `Đang thực hiện (${statusCounts.inProgress ?? 0})` },
                { key: 'COMPLETED', label: `Đã hoàn thành (${statusCounts.completed ?? 0})` },
              ].map((p) => (
                <button
                  key={p.key}
                  type="button"
                  className={`ca-status-pill ${statusTab === p.key ? 'active' : ''}`}
                  onClick={() => setStatusTab(p.key)}
                >
                  {p.label}
                </button>
              ))}
            </div>

            {/* Section Header */}
            {(() => {
              const visibleAssessments = assessments.filter((a) =>
                levelTab === 'ALL' ? true : (a.assessmentLevel || 'BASIC') === levelTab
              );
              return (
                <>
                  <div className="ca-section-head">
                    <h3>
                      {levelTab === 'BASIC' ? 'Bộ đề Tin học cơ bản' : levelTab === 'ADVANCED' ? 'Bộ đề Tin học nâng cao' : 'Bài đánh giá dành cho bạn'}
                    </h3>
                    <span>{visibleAssessments.length} bài đánh giá</span>
                  </div>

                  {/* 2-Column Clean Assessment Cards */}
                  {loading ? (
                    <div className="ca-two-col-grid">
                      {[1, 2, 3, 4].map((i) => (
                        <div key={i} className="ca-skeleton" style={{ height: 240 }} />
                      ))}
                    </div>
                  ) : visibleAssessments.length === 0 ? (
                    <div className="ca-panel" style={{ textAlign: 'center', padding: 48, color: '#6b7280' }}>
                      <i className="fa-regular fa-clipboard" style={{ fontSize: 38, color: '#d1d5db', marginBottom: 10 }} />
                      <h4 style={{ margin: '0 0 6px', color: '#111827' }}>Không tìm thấy bài đánh giá phù hợp</h4>
                      <p style={{ margin: 0, fontSize: 13.5 }}>Hãy thử chọn cấp độ khác hoặc đặt lại bộ lọc tìm kiếm.</p>
                    </div>
                  ) : (
                    <div className="ca-two-col-grid">
                      {visibleAssessments.map((a) => {
                        const badge = getSubjectBadgeStyle(a.subjectCode, a.subjectName, a.title);
                        const isInProgress = Boolean(a.inProgressAttemptId);
                        const isCompleted = !isInProgress && Boolean(a.latestResult);
                        const isAdv = a.assessmentLevel === 'ADVANCED';
                        const lockedByBasic = isAdv && a.requireBasicPassed && !hasPassedBasic;

                        return (
                          <div key={a.id} className="ca-clean-card">
                            {/* Top Row: Level + Difficulty */}
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                              <span
                                className="ca-subj-avatar"
                                style={{ background: isAdv ? '#eff6ff' : '#f0f7ff', color: isAdv ? '#2563eb' : '#1d6fb8', width: 'auto', padding: '0 10px', fontSize: 12 }}
                              >
                                {isAdv ? 'Nâng cao' : 'Cơ bản'}
                              </span>
                              <span style={{ fontSize: '0.83rem', color: '#6b7280', fontWeight: 500 }}>
                                {a.difficultyLabel || 'Trung bình'}
                              </span>
                            </div>

                            {/* Title & Description */}
                            <h4 style={{ margin: '0 0 6px', fontSize: '1.06rem', fontWeight: 700, color: '#111827' }}>
                              {a.title}
                            </h4>
                            <p style={{ margin: '0 0 14px', fontSize: '0.88rem', color: '#6b7280', lineHeight: 1.5, flex: 1 }}>
                              {a.description || 'Bộ đề mô phỏng chuẩn Đánh giá năng lực gồm Lý thuyết & Thực hành Office.'}
                            </p>

                            {/* Metadata Row */}
                            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', fontSize: '0.82rem', color: '#6b7280', paddingBottom: 14, borderBottom: '1px solid #f3f4f6' }}>
                              <span>
                                <i className="fa-regular fa-file-lines" style={{ marginRight: 5 }} />
                                {a.questionCount} câu LT
                              </span>
                              <span>
                                <i className="fa-regular fa-clock" style={{ marginRight: 5 }} />
                                LT: {a.theoryDurationMinutes || a.durationMinutes}p
                              </span>
                              {(a.practicalCount > 0 || a.examFormat !== 'THEORY_ONLY') && (
                                <span>
                                  <i className="fa-solid fa-laptop-code" style={{ marginRight: 5 }} />
                                  TH: {a.practicalDurationMinutes || a.durationMinutes}p
                                </span>
                              )}
                            </div>

                            {/* Status Line */}
                            <div style={{ margin: '12px 0 12px', fontSize: '0.83rem', fontWeight: 600 }}>
                              {lockedByBasic ? (
                                <span style={{ color: '#dc2626' }}>
                                  <i className="fa-solid fa-lock" style={{ marginRight: 5 }} />
                                  Yêu cầu đạt Tin học cơ bản trước
                                </span>
                              ) : isInProgress ? (
                                <span style={{ color: '#165996' }}>Đang thực hiện</span>
                              ) : isCompleted ? (
                                <span style={{ color: '#15803d' }}>
                                  Đã hoàn thành · {formatShortScore(a.latestResult.score)}/10
                                </span>
                              ) : (
                                <span style={{ color: '#6b7280', fontWeight: 500 }}>Chưa thực hiện</span>
                              )}
                            </div>

                      {/* CTA Button */}
                      {isInProgress ? (
                        <button
                          type="button"
                          className="ca-btn-orange"
                          style={{ width: '100%' }}
                          onClick={() => navigate(`/assessments/room/${a.inProgressAttemptId}`)}
                        >
                          Tiếp tục làm bài
                        </button>
                      ) : isCompleted ? (
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button
                            type="button"
                            className="ca-btn-orange-outline"
                            style={{ flex: 1 }}
                            onClick={() => navigate(`/assessments/result/${a.latestResult.attemptId}`)}
                          >
                            Xem kết quả
                          </button>
                          <button
                            type="button"
                            className="ca-history-btn"
                            title="Làm lại bài đánh giá"
                            onClick={() => navigate(`/assessments/${a.id}`)}
                          >
                            <i className="fa-solid fa-rotate-right" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="ca-btn-orange"
                          style={{ width: '100%' }}
                          onClick={() => navigate(`/assessments/${a.id}`)}
                        >
                          Bắt đầu làm bài
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
                </>
              );
            })()}
          </>
        )}

        {/* TAB 2: Lịch sử làm bài */}
        {mainTab === 'HISTORY' && (
          <div className="ca-panel">
            <h3 style={{ margin: '0 0 14px', fontSize: '1.05rem' }}>Lịch sử đánh giá</h3>
            {!user ? (
              <div style={{ textAlign: 'center', padding: 36 }}>
                Vui lòng <Link to="/auth/login" style={{ color: '#e67e22', fontWeight: 700 }}>đăng nhập</Link> để xem lịch sử làm bài của bạn.
              </div>
            ) : loading ? (
              <div className="ca-skeleton" style={{ height: 180 }} />
            ) : !(historyData?.history || []).length ? (
              <div style={{ textAlign: 'center', padding: 36, color: '#6b7280' }}>
                Bạn chưa hoàn thành bài đánh giá nào.
              </div>
            ) : (
              <div className="ca-table-wrap">
                <table className="ca-table">
                  <thead>
                    <tr>
                      <th>Bài đánh giá</th>
                      <th>Chủ đề</th>
                      <th>Điểm (Thang 10)</th>
                      <th>Số câu đúng</th>
                      <th>Thời gian</th>
                      <th>Kết quả</th>
                      <th>Ngày nộp</th>
                      <th style={{ textAlign: 'right' }}>Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {historyData.history.map((h) => (
                      <tr key={h.attemptId}>
                        <td style={{ fontWeight: 700 }}>{h.examTitle}</td>
                        <td><span className="ca-badge ca-badge-orange">{h.subjectName}</span></td>
                        <td><strong>{Number(h.score).toFixed(2)}</strong> / 10</td>
                        <td>{h.correctCount}/{h.questionCount}</td>
                        <td>{h.durationText}</td>
                        <td>
                          <span className={`ca-badge ${h.passed ? 'ca-badge-green' : 'ca-badge-red'}`}>
                            {h.passed ? 'Đạt' : 'Chưa đạt'}
                          </span>
                        </td>
                        <td style={{ fontSize: 12.5, color: '#6b7280' }}>
                          {h.submittedAt ? new Date(h.submittedAt).toLocaleString('vi-VN') : '-'}
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <Link to={`/assessments/result/${h.attemptId}`} className="ca-btn-orange-outline" style={{ padding: '6px 12px', fontSize: 12.5 }}>
                            Xem kết quả
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: Phân tích năng lực */}
        {mainTab === 'ANALYTICS' && (
          <>
            {!user ? (
              <div className="ca-panel" style={{ textAlign: 'center', padding: 36 }}>
                Vui lòng <Link to="/auth/login" style={{ color: '#e67e22', fontWeight: 700 }}>đăng nhập</Link> để xem phân tích năng lực cá nhân.
              </div>
            ) : loading ? (
              <div className="ca-skeleton" style={{ height: 240 }} />
            ) : (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 18, marginBottom: 20 }}>
                  <div className="ca-panel" style={{ marginBottom: 0 }}>
                    <h3 style={{ margin: '0 0 12px', fontSize: '1rem' }}>Biểu đồ thay đổi điểm số theo thời gian</h3>
                    {(historyData?.scoreTrend || []).length === 0 ? (
                      <div style={{ padding: 28, textAlign: 'center', color: '#6b7280' }}>Chưa có dữ liệu điểm số.</div>
                    ) : (
                      <div style={{ height: 240 }}>
                        <Line data={trendChart} options={{ responsive: true, maintainAspectRatio: false, scales: { y: { min: 0, max: 10 } } }} />
                      </div>
                    )}
                  </div>
                  <div className="ca-panel" style={{ marginBottom: 0 }}>
                    <h3 style={{ margin: '0 0 12px', fontSize: '1rem' }}>Điểm trung bình theo chủ đề</h3>
                    {(historyData?.topicAverages || []).length === 0 ? (
                      <div style={{ padding: 28, textAlign: 'center', color: '#6b7280' }}>Chưa có dữ liệu chủ đề.</div>
                    ) : (
                      <div style={{ height: 240 }}>
                        <Bar data={topicChart} options={{ responsive: true, maintainAspectRatio: false, scales: { y: { min: 0, max: 10 } } }} />
                      </div>
                    )}
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 18, marginBottom: 20 }}>
                  <div className="ca-panel" style={{ marginBottom: 0 }}>
                    <h4 style={{ margin: '0 0 10px', color: '#15803d' }}>
                      <i className="fa-solid fa-circle-check" /> Chủ đề đã nắm vững (≥ 7.0/10)
                    </h4>
                    {(historyData?.masteredTopics || []).length === 0 ? (
                      <p style={{ color: '#6b7280', margin: 0 }}>Hoàn thành thêm bài đánh giá để xác định chủ đề thế mạnh.</p>
                    ) : (
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        {historyData.masteredTopics.map((t) => <span key={t} className="ca-badge ca-badge-green">{t}</span>)}
                      </div>
                    )}
                  </div>
                  <div className="ca-panel" style={{ marginBottom: 0 }}>
                    <h4 style={{ margin: '0 0 10px', color: '#b91c1c' }}>
                      <i className="fa-solid fa-triangle-exclamation" /> Chủ đề cần cải thiện (&lt; 7.0/10)
                    </h4>
                    {(historyData?.weakTopics || []).length === 0 ? (
                      <p style={{ color: '#6b7280', margin: 0 }}>Chưa phát hiện chủ đề yếu.</p>
                    ) : (
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        {historyData.weakTopics.map((t) => <span key={t} className="ca-badge ca-badge-red">{t}</span>)}
                      </div>
                    )}
                  </div>
                </div>

                {(historyData?.aiRecommendations || []).length > 0 && (
                  <div className="ca-panel">
                    <h3 style={{ margin: '0 0 12px', fontSize: '1.05rem' }}>
                      <i className="fa-solid fa-wand-magic-sparkles" style={{ color: '#e67e22' }} /> Đề xuất ôn tập từ AI phân tích năng lực
                    </h3>
                    {historyData.aiRecommendations.map((ai) => (
                      <div key={ai.id} style={{ padding: 14, border: '1px solid #bae0fd', borderRadius: 12, background: '#f0f7ff', marginBottom: 10 }}>
                        <p style={{ margin: '0 0 8px', fontWeight: 600, color: '#111827' }}>{ai.overallFeedback}</p>
                        {(ai.recommendedLessons || []).length > 0 && (
                          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                            {ai.recommendedLessons.map((l) => (
                              <Link key={l.lessonId} to={l.url} className="ca-badge ca-badge-blue" style={{ textDecoration: 'none' }}>
                                <i className="fa-solid fa-book-open" /> {l.title}
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </>
        )}
      </div>
    </MainLayout>
  );
}
