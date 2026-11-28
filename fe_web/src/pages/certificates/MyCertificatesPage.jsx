import React, { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import MainLayout from '../../layouts/MainLayout';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';

function formatDate(iso) {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    return d.toLocaleDateString('vi-VN');
  } catch {
    return String(iso);
  }
}

export default function MyCertificatesPage() {
  const toast = useToast();
  const navigate = useNavigate();

  const [certificates, setCertificates] = useState([]);
  const [courseProgressList, setCourseProgressList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('earned'); // earned | progress
  const [claimingId, setClaimingId] = useState(null);

  useEffect(() => {
    const id = 'techedu-certificate-css';
    if (!document.getElementById(id)) {
      const link = document.createElement('link');
      link.id = id;
      link.rel = 'stylesheet';
      link.href = '/css/certificate.css';
      document.head.appendChild(link);
    }
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/web/certificates');
      setCertificates(res.data?.certificates || []);
      setCourseProgressList(res.data?.courseProgressList || []);
    } catch (err) {
      if (err.response?.status !== 401) {
        toast.error(err.response?.data?.error || 'Không thể tải danh sách chứng chỉ.');
      }
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleClaim = async (courseId) => {
    setClaimingId(courseId);
    try {
      const res = await api.post(`/api/web/certificates/claim/${courseId}`);
      const cert = res.data?.certificate;
      toast.success(res.data?.message || 'Cấp chứng chỉ thành công!');
      if (cert?.certificateCode) {
        navigate(`/certificates/view/${cert.certificateCode}`);
      } else {
        loadData();
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể cấp chứng chỉ.');
    } finally {
      setClaimingId(null);
    }
  };

  return (
    <MainLayout>
      <div style={{ background: '#f0f7ff', minHeight: 'calc(100vh - 140px)', padding: '30px 16px' }}>
        <div className="container" style={{ maxWidth: 1140, margin: '0 auto' }}>
          {/* Hero Banner */}
          <div className="my-cert-header">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 20 }}>
              <div>
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    background: 'rgba(255,255,255,0.75)',
                    color: '#0284c7',
                    border: '1px solid #dbeafe',
                    padding: '4px 14px',
                    borderRadius: 20,
                    fontSize: 13,
                    fontWeight: 700,
                    marginBottom: 12,
                  }}
                >
                  <i className="fa-solid fa-shield-halved" /> Xác thực điện tử qua mã QR chuẩn ISO
                </div>
                <h1 style={{ fontSize: 28, fontWeight: 800, margin: '0 0 8px', color: '#0c4a6e' }}>
                  Chứng chỉ số & Hồ sơ Năng lực
                </h1>
                <p style={{ margin: 0, fontSize: 15, color: '#0369a1', maxWidth: 620, lineHeight: 1.5 }}>
                  Tất cả chứng chỉ hoàn thành khóa học được cấp định danh duy nhất, tích hợp mã QR xác thực bảo chứng giúp học viên bổ sung vào CV và hồ sơ xin việc.
                </p>
              </div>

              <div
                style={{
                  background: 'rgba(255,255,255,0.78)',
                  backdropFilter: 'blur(8px)',
                  border: '1px solid #dbeafe',
                  borderRadius: 16,
                  padding: '18px 26px',
                  textAlign: 'center',
                  color: '#0c4a6e',
                }}
              >
                <div style={{ fontSize: 36, fontWeight: 900, lineHeight: 1, color: '#0c4a6e' }}>{certificates.length}</div>
                <div style={{ fontSize: 13, fontWeight: 700, color: '#0369a1', marginTop: 4, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  Chứng chỉ đã đạt
                </div>
              </div>
            </div>
          </div>

          {/* Tabs */}
          <div style={{ display: 'flex', gap: 12, borderBottom: '2px solid #dbeafe', marginBottom: 24 }}>
            <button
              type="button"
              onClick={() => setActiveTab('earned')}
              style={{
                padding: '12px 20px',
                fontSize: 15,
                fontWeight: 700,
                color: activeTab === 'earned' ? '#0ea5e9' : '#527a9a',
                background: 'none',
                border: 'none',
                borderBottom: activeTab === 'earned' ? '3px solid #0ea5e9' : '3px solid transparent',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                marginBottom: -2,
              }}
            >
              <i className="fa-solid fa-award" style={{ color: '#eab308' }} /> Chứng chỉ đã cấp ({certificates.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('progress')}
              style={{
                padding: '12px 20px',
                fontSize: 15,
                fontWeight: 700,
                color: activeTab === 'progress' ? '#0ea5e9' : '#527a9a',
                background: 'none',
                border: 'none',
                borderBottom: activeTab === 'progress' ? '3px solid #0ea5e9' : '3px solid transparent',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                marginBottom: -2,
              }}
            >
              <i className="fa-solid fa-list-check" style={{ color: '#0284c7' }} /> Tiến độ các khóa học ({courseProgressList.length})
            </button>
          </div>

          {loading ? (
            <div style={{ textAlign: 'center', padding: 60, color: '#527a9a' }}>
              <i className="fa-solid fa-spinner fa-spin" style={{ fontSize: 28, color: '#0ea5e9' }} />
              <p>Đang tải chứng chỉ...</p>
            </div>
          ) : activeTab === 'earned' ? (
            certificates.length > 0 ? (
              <div className="cert-card-grid">
                {certificates.map((c) => (
                  <div key={c.id || c.certificateCode} className="my-cert-card">
                    <div className="my-cert-card-header">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                        <span
                          style={{
                            background: 'rgba(255,255,255,0.8)',
                            color: '#0284c7',
                            border: '1px solid #dbeafe',
                            padding: '3px 10px',
                            borderRadius: 12,
                            fontSize: 12,
                            fontWeight: 700,
                          }}
                        >
                          {c.courseCategory || 'CNTT'}
                        </span>
                        <span style={{ fontSize: 12, color: '#0369a1', fontWeight: 600 }}>{formatDate(c.issueDate)}</span>
                      </div>
                      <h3 style={{ margin: '12px 0 0', fontSize: 17, fontWeight: 800, lineHeight: 1.4, color: '#0c4a6e' }}>
                        {c.courseTitle}
                      </h3>
                    </div>

                    <div className="my-cert-card-body">
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 16 }}>
                          <div
                            style={{
                              width: 64,
                              height: 64,
                              border: '1px solid #dbeafe',
                              borderRadius: 8,
                              padding: 2,
                              background: '#fff',
                              flexShrink: 0,
                            }}
                          >
                            {c.qrCodeBase64 && (
                              <img src={c.qrCodeBase64} alt="QR" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                            )}
                          </div>
                          <div>
                            <div style={{ fontSize: 12, color: '#527a9a' }}>Mã chứng chỉ:</div>
                            <div style={{ fontFamily: 'monospace', fontSize: 13.5, fontWeight: 700, color: '#0284c7' }}>
                              {c.certificateCode}
                            </div>
                            <div style={{ marginTop: 4, display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, fontWeight: 700, color: '#d97706' }}>
                              <i className="fa-solid fa-star" /> {c.grade}
                            </div>
                          </div>
                        </div>

                        <div style={{ fontSize: 13, color: '#2b5b7c', marginBottom: 16, background: '#f0f7ff', padding: '10px 12px', borderRadius: 8, border: '1px solid #dbeafe' }}>
                          <i className="fa-solid fa-circle-check" style={{ color: '#0284c7', marginRight: 4 }} />
                          Đã hoàn thành 100% nội dung & chuẩn đầu ra.
                        </div>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                        <Link
                          to={`/certificates/view/${c.certificateCode}`}
                          className="btn btn-sm btn-primary"
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 6,
                            textDecoration: 'none',
                            padding: '9px 12px',
                            fontWeight: 600,
                            borderRadius: 8,
                            background: '#e0f2fe',
                            color: '#0c4a6e',
                            border: '1px solid #dbeafe',
                          }}
                        >
                          <i className="fa-solid fa-print" /> Xem & In
                        </Link>
                        <Link
                          to={`/certificates/verify/${c.certificateCode}`}
                          className="btn btn-sm btn-outline"
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 6,
                            textDecoration: 'none',
                            padding: '9px 12px',
                            fontWeight: 600,
                            borderRadius: 8,
                            border: '1px solid #cbd5e1',
                            color: '#1e4e68',
                          }}
                        >
                          <i className="fa-solid fa-shield-halved" style={{ color: '#0ea5e9' }} /> Xác thực
                        </Link>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ background: '#fff', borderRadius: 16, border: '1px dashed #cbd5e1', padding: '50px 20px', textAlign: 'center' }}>
                <div style={{ width: 72, height: 72, borderRadius: '50%', background: '#f0f7ff', color: '#0ea5e9', display: 'grid', placeItems: 'center', fontSize: 32, margin: '0 auto 16px' }}>
                  <i className="fa-solid fa-award" />
                </div>
                <h3 style={{ fontSize: 19, fontWeight: 700, color: '#0c4a6e', margin: '0 0 8px' }}>Bạn chưa có chứng chỉ nào</h3>
                <p style={{ fontSize: 14.5, color: '#527a9a', maxWidth: 480, margin: '0 auto 20px', lineHeight: 1.5 }}>
                  Hãy hoàn thành 100% các bài học trong một khóa học để mở khóa Chứng chỉ số kèm mã QR định danh cá nhân!
                </p>
                <button type="button" onClick={() => setActiveTab('progress')} className="btn btn-primary">
                  <i className="fa-solid fa-list-check" style={{ marginRight: 6 }} /> Xem các khóa học đang theo học
                </button>
              </div>
            )
          ) : courseProgressList.length > 0 ? (
            <div>
              {courseProgressList.map((item) => (
                <div key={item.course?.id} className="cert-progress-box">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
                    <div style={{ flex: 1, minWidth: 280 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                        <span style={{ background: '#e0f2fe', color: '#0369a1', padding: '2px 8px', borderRadius: 8, fontSize: 11.5, fontWeight: 700 }}>
                          {item.course?.category}
                        </span>
                        <span style={{ fontSize: 12, color: '#527a9a' }}>Cấp độ: {item.course?.level}</span>
                      </div>
                      <h4 style={{ margin: '0 0 8px', fontSize: 17, fontWeight: 700, color: '#0c4a6e' }}>
                        {item.course?.title}
                      </h4>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <div style={{ flex: 1, height: 8, background: '#dbeafe', borderRadius: 4, overflow: 'hidden' }}>
                          <div
                            style={{
                              width: `${item.percentage || 0}%`,
                              height: '100%',
                              background: 'linear-gradient(90deg, #38bdf8, #0ea5e9)',
                              borderRadius: 4,
                            }}
                          />
                        </div>
                        <span style={{ fontSize: 13, fontWeight: 700, color: '#0369a1', minWidth: 42 }}>
                          {item.percentage || 0}%
                        </span>
                      </div>
                      <div style={{ fontSize: 12, color: '#527a9a', marginTop: 6 }}>
                        Đã học <b>{item.completedLessons || 0}</b> / {item.totalLessons || 0} bài học
                      </div>
                    </div>

                    <div style={{ textAlign: 'right' }}>
                      {item.hasCertificate && item.certificate ? (
                        <Link
                          to={`/certificates/view/${item.certificate.certificateCode}`}
                          className="btn btn-outline"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                            padding: '9px 18px',
                            borderRadius: 10,
                            border: '1.5px solid #0ea5e9',
                            color: '#0ea5e9',
                            fontWeight: 700,
                            textDecoration: 'none',
                          }}
                        >
                          <i className="fa-solid fa-award" /> Đã cấp - Xem chứng chỉ
                        </Link>
                      ) : item.eligible ? (
                        <button
                          type="button"
                          disabled={claimingId === item.course?.id}
                          onClick={() => handleClaim(item.course?.id)}
                          className="btn btn-primary"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '10px 20px', borderRadius: 10, fontWeight: 700 }}
                        >
                          <i className="fa-solid fa-certificate" />{' '}
                          {claimingId === item.course?.id ? 'Đang cấp...' : 'Nhận Chứng Chỉ Ngay'}
                        </button>
                      ) : (
                        <Link
                          to={`/courses/lesson?courseId=${item.course?.id}`}
                          className="btn btn-secondary"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                            padding: '9px 16px',
                            borderRadius: 10,
                            background: '#dbeafe',
                            color: '#1e4e68',
                            fontWeight: 600,
                            textDecoration: 'none',
                          }}
                        >
                          <i className="fa-solid fa-play" /> Tiếp tục học
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ background: '#fff', borderRadius: 16, border: '1px dashed #cbd5e1', padding: '40px 20px', textAlign: 'center' }}>
              <p style={{ color: '#527a9a', fontSize: 15, margin: '0 0 16px' }}>Bạn chưa tham gia khóa học nào.</p>
              <Link to="/courses" className="btn btn-primary" style={{ textDecoration: 'none' }}>
                Khám phá danh sách khóa học
              </Link>
            </div>
          )}
        </div>
      </div>
    </MainLayout>
  );
}
