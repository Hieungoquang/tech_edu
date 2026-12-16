import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import InstructorLayout from '../../layouts/InstructorLayout';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';

function formatDateTime(val) {
  if (!val) return '--';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val).replace('T', ' ').substring(0, 16);
  return d.toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' });
}

export default function InstructorGradingPage() {
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [loading, setLoading] = useState(true);
  const [submissions, setSubmissions] = useState([]);
  const [pendingCount, setPendingCount] = useState(0);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [selectedSub, setSelectedSub] = useState(null);
  const [score, setScore] = useState('');
  const [feedback, setFeedback] = useState('');
  const [saving, setSaving] = useState(false);

  const openGradeModal = useCallback((sub) => {
    setSelectedSub(sub);
    setScore(sub.score !== null && sub.score !== undefined ? String(sub.score) : '');
    setFeedback(sub.feedback || '');
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/web/instructor/grading');
      const list = res.data?.submissions || [];
      setSubmissions(list);
      setPendingCount(res.data?.pendingCount ?? 0);

      const targetId = searchParams.get('submissionId');
      if (targetId) {
        const found = list.find((s) => String(s.id) === String(targetId));
        if (found) {
          openGradeModal(found);
        }
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tải danh sách bài nộp.');
    } finally {
      setLoading(false);
    }
  }, [toast, searchParams, openGradeModal]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const closeGradeModal = () => {
    setSelectedSub(null);
    if (searchParams.get('submissionId')) {
      searchParams.delete('submissionId');
      setSearchParams(searchParams, { replace: true });
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return submissions.filter((s) => {
      const graded = String(s.status || '').toUpperCase() === 'GRADED';
      if (statusFilter === 'PENDING' && graded) return false;
      if (statusFilter === 'GRADED' && !graded) return false;
      if (q) {
        const hay = `${s.userFullName || ''} ${s.userName || ''} ${s.assignmentTitle || ''} ${s.classroomTitle || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [submissions, search, statusFilter]);

  const gradedCount = submissions.length - pendingCount;

  const handleSubmitGrade = async (e) => {
    e.preventDefault();
    if (!selectedSub) return;
    const numScore = Number(score);
    if (score === '' || Number.isNaN(numScore) || numScore < 0 || numScore > 100) {
      toast.warning('Vui lòng nhập điểm hợp lệ từ 0 đến 100.');
      return;
    }
    setSaving(true);
    try {
      const res = await api.post(`/api/web/instructor/grading/${selectedSub.id}`, {
        score: numScore,
        feedback: feedback.trim(),
      });
      toast.success(res.data?.message || 'Đã lưu điểm và gửi thông báo cho học viên!');
      const updated = res.data?.submission;
      if (updated) {
        setSubmissions((prev) => {
          const next = prev.map((item) => (item.id === updated.id ? updated : item));
          setPendingCount(next.filter((x) => String(x.status || '').toUpperCase() !== 'GRADED').length);
          return next;
        });
      } else {
        await loadData();
      }
      closeGradeModal();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể lưu điểm.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <InstructorLayout title="Chấm điểm & Nhận xét">
      <div className="page-title-wrap">
        <div>
          <h1>Chấm điểm &amp; Nhận xét Bài nộp</h1>
          <p>Xem bài nộp thực hành từ lớp học trực tuyến, chấm điểm trên thang 100 và gửi nhận xét cho học viên.</p>
        </div>
        <button type="button" className="btn btn-sm btn-outline" onClick={loadData}>
          <i className="fa-solid fa-rotate" /> Làm mới
        </button>
      </div>

      {/* Stats */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon blue"><i className="fa-solid fa-file-arrow-up" /></div>
          <div className="stat-info">
            <h3>{loading ? '...' : submissions.length}</h3>
            <span>Tổng bài nộp</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon amber"><i className="fa-solid fa-hourglass-half" /></div>
          <div className="stat-info">
            <h3>{loading ? '...' : pendingCount}</h3>
            <span>Bài chờ chấm điểm</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon emerald"><i className="fa-solid fa-circle-check" /></div>
          <div className="stat-info">
            <h3>{loading ? '...' : Math.max(0, gradedCount)}</h3>
            <span>Đã hoàn tất chấm điểm</span>
          </div>
        </div>
      </div>

      {/* Filter */}
      <div className="filter-bar">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tìm theo học viên, bài tập, lớp học..."
          style={{ width: 300 }}
        />
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="ALL">Tất cả trạng thái ({submissions.length})</option>
          <option value="PENDING">Chờ chấm điểm ({pendingCount})</option>
          <option value="GRADED">Đã chấm điểm ({Math.max(0, gradedCount)})</option>
        </select>
      </div>

      {/* Table */}
      <div className="admin-card">
        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Học viên</th>
                <th>Bài tập</th>
                <th>Lớp học</th>
                <th>Tệp / Liên kết</th>
                <th>Thời gian nộp</th>
                <th>Điểm / Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} style={{ textAlign: 'center', padding: 32, color: 'var(--muted)' }}>Đang tải...</td></tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: 32, color: 'var(--muted)' }}>
                    Không có bài nộp nào phù hợp bộ lọc.
                  </td>
                </tr>
              ) : (
                filtered.map((sub) => {
                  const name = sub.userFullName || sub.userName || 'Học viên';
                  const graded = String(sub.status || '').toUpperCase() === 'GRADED';
                  return (
                    <tr key={sub.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <div className="avatar-sm" style={{ width: 30, height: 30, fontSize: '0.78rem' }}>
                            {name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <b style={{ fontSize: '0.9rem' }}>{name}</b>
                            {sub.userName && sub.userName !== name && (
                              <div style={{ fontSize: '0.74rem', color: 'var(--muted)' }}>@{sub.userName}</div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td>
                        <b>{sub.assignmentTitle}</b>
                        {sub.note && (
                          <div style={{ fontSize: '0.76rem', color: 'var(--muted)', maxWidth: 240, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            Ghi chú: {sub.note}
                          </div>
                        )}
                      </td>
                      <td>{sub.classroomTitle}</td>
                      <td>
                        {sub.submissionUrl ? (
                          <a
                            href={sub.submissionUrl}
                            target="_blank"
                            rel="noreferrer"
                            style={{ color: '#4a9dec', fontWeight: 600, fontSize: '0.84rem', textDecoration: 'none' }}
                          >
                            <i className="fa-solid fa-paperclip" style={{ marginRight: 4 }} />
                            {sub.fileName || 'Xem bài nộp'}
                          </a>
                        ) : (
                          <span style={{ color: 'var(--muted)', fontSize: '0.82rem' }}>Không có tệp</span>
                        )}
                      </td>
                      <td style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>{formatDateTime(sub.submittedAt)}</td>
                      <td>
                        {graded ? (
                          <div>
                            <span className="badge-status active">Đạt {sub.score}/100</span>
                            {sub.gradedBy && (
                              <div style={{ fontSize: '0.72rem', color: 'var(--muted)', marginTop: 2 }}>
                                GV: {sub.gradedBy}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="badge-status pending">Chờ chấm điểm</span>
                        )}
                      </td>
                      <td>
                        <button
                          type="button"
                          className={`btn btn-sm ${graded ? 'btn-outline' : 'btn-primary'}`}
                          onClick={() => openGradeModal(sub)}
                        >
                          <i className={`fa-solid ${graded ? 'fa-pen-to-square' : 'fa-pen-ruler'}`} />
                          {graded ? 'Sửa điểm' : 'Chấm bài'}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Grading Modal */}
      {selectedSub && (
        <div className="admin-modal open" style={{ display: 'flex' }} onClick={closeGradeModal}>
          <div className="admin-modal-dialog" style={{ maxWidth: 620, width: '95%' }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-card-header">
              <h3>
                <i className="fa-solid fa-pen-ruler" style={{ color: 'var(--primary)', marginRight: 8 }} />
                Chấm điểm bài nộp #{selectedSub.id}
              </h3>
              <button type="button" className="btn-action" onClick={closeGradeModal}>
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <form onSubmit={handleSubmitGrade}>
              <div className="admin-card-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ background: '#f8fafc', border: '1px solid var(--line)', borderRadius: 10, padding: 14, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, fontSize: '0.86rem' }}>
                  <div><span style={{ color: 'var(--muted)' }}>Học viên:</span> <b>{selectedSub.userFullName || selectedSub.userName}</b></div>
                  <div><span style={{ color: 'var(--muted)' }}>Lớp học:</span> <b>{selectedSub.classroomTitle}</b></div>
                  <div><span style={{ color: 'var(--muted)' }}>Bài tập:</span> <b>{selectedSub.assignmentTitle}</b></div>
                  <div><span style={{ color: 'var(--muted)' }}>Nộp lúc:</span> <b>{formatDateTime(selectedSub.submittedAt)}</b></div>
                  {selectedSub.submissionUrl && (
                    <div style={{ gridColumn: '1 / -1', marginTop: 4 }}>
                      <span style={{ color: 'var(--muted)' }}>Bài nộp: </span>
                      <a href={selectedSub.submissionUrl} target="_blank" rel="noreferrer" style={{ color: '#4a9dec', fontWeight: 600 }}>
                        <i className="fa-solid fa-arrow-up-right-from-square" style={{ marginRight: 4 }} />
                        {selectedSub.fileName || selectedSub.submissionUrl}
                      </a>
                    </div>
                  )}
                  {selectedSub.note && (
                    <div style={{ gridColumn: '1 / -1', marginTop: 4, paddingTop: 8, borderTop: '1px dashed var(--line)' }}>
                      <span style={{ color: 'var(--muted)' }}>Ghi chú của học viên:</span>
                      <div style={{ marginTop: 4, color: 'var(--ink)', whiteSpace: 'pre-wrap' }}>{selectedSub.note}</div>
                    </div>
                  )}
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>
                    Điểm số (0 - 100) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.5"
                    required
                    value={score}
                    onChange={(e) => setScore(e.target.value)}
                    placeholder="VD: 85"
                    style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--line)', boxSizing: 'border-box', fontSize: '1rem', fontWeight: 700 }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>
                    Nhận xét của Giảng viên
                  </label>
                  <textarea
                    rows={4}
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                    placeholder="Nhập nhận xét chi tiết, ưu điểm và điểm cần cải thiện cho học viên..."
                    style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--line)', boxSizing: 'border-box' }}
                  />
                </div>

                {selectedSub.gradedAt && (
                  <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                    Lần chấm gần nhất bởi <b>{selectedSub.gradedBy || 'Giảng viên'}</b> lúc {formatDateTime(selectedSub.gradedAt)}
                  </div>
                )}
              </div>
              <div style={{ padding: '14px 22px', background: '#f0f7ff', borderTop: '1px solid var(--line)', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-sm btn-outline" onClick={closeGradeModal}>Đóng</button>
                <button type="submit" className="btn btn-sm btn-primary" disabled={saving}>
                  <i className="fa-solid fa-paper-plane" /> {saving ? 'Đang lưu...' : 'Lưu điểm & Thông báo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </InstructorLayout>
  );
}
