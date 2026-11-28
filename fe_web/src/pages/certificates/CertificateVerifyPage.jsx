import React, { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../../api/client';

function formatDateTime(iso) {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    return d.toLocaleString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return String(iso);
  }
}

export default function CertificateVerifyPage() {
  const { code } = useParams();
  const navigate = useNavigate();

  const [searchInput, setSearchInput] = useState(code || '');
  const [verified, setVerified] = useState(null);
  const [cert, setCert] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [loading, setLoading] = useState(Boolean(code));

  useEffect(() => {
    const cssId = 'techedu-certificate-css';
    if (!document.getElementById(cssId)) {
      const link = document.createElement('link');
      link.id = cssId;
      link.rel = 'stylesheet';
      link.href = '/css/certificate.css';
      document.head.appendChild(link);
    }
  }, []);

  const verifyCode = useCallback(async (targetCode) => {
    const cleaned = (targetCode || '').trim();
    if (!cleaned) {
      setVerified(null);
      setCert(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await api.get(`/api/web/certificates/verify/${encodeURIComponent(cleaned)}`);
      if (res.data?.verified) {
        setVerified(true);
        setCert(res.data.certificate);
        setErrorMessage('');
      } else {
        setVerified(false);
        setCert(null);
        setErrorMessage(
          res.data?.errorMessage ||
            'Chứng chỉ không tồn tại hoặc mã số xác thực không hợp lệ trên hệ thống TechEdu.'
        );
      }
    } catch {
      setVerified(false);
      setCert(null);
      setErrorMessage('Không thể kết nối máy chủ xác thực. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setSearchInput(code || '');
    verifyCode(code);
  }, [code, verifyCode]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const cleaned = searchInput.trim();
    if (!cleaned) return;
    navigate(`/certificates/verify/${encodeURIComponent(cleaned)}`);
  };

  return (
    <div style={{ background: '#f0f7ff', color: '#0c4a6e', minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Minimal Header */}
      <header style={{ background: '#ffffff', borderBottom: '1px solid #dbeafe', padding: '14px 24px' }}>
        <div style={{ maxWidth: 1080, margin: '0 auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none', color: '#0369a1', fontWeight: 800, fontSize: 18 }}>
            <div style={{ width: 38, height: 38, borderRadius: 10, background: 'linear-gradient(135deg, #38bdf8, #0ea5e9)', color: '#fff', display: 'grid', placeItems: 'center', fontSize: 15, fontWeight: 800 }}>
              TE
            </div>
            <span>
              TechEdu <span style={{ fontWeight: 500, fontSize: 14, color: '#527a9a' }}>| Cổng Xác Thực Chứng Chỉ Số</span>
            </span>
          </Link>
          <Link to="/courses" style={{ fontSize: 13.5, color: '#0ea5e9', fontWeight: 600, textDecoration: 'none' }}>
            Khám phá khóa học <i className="fa-solid fa-arrow-right" style={{ marginLeft: 4 }} />
          </Link>
        </div>
      </header>

      {/* Main */}
      <main style={{ flex: 1, padding: '40px 16px' }}>
        <div className="verify-container">
          {/* Search Bar */}
          <div style={{ background: '#ffffff', padding: 20, borderRadius: 16, border: '1px solid #dbeafe', marginBottom: 28, boxShadow: '0 4px 12px rgba(0,0,0,0.03)' }}>
            <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: 10, margin: 0 }}>
              <div style={{ position: 'relative', flex: 1 }}>
                <i className="fa-solid fa-magnifying-glass" style={{ position: 'absolute', left: 14, top: 13, color: '#527a9a' }} />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Tìm mã chứng chỉ..."
                  style={{ width: '100%', padding: '10px 14px 10px 40px', border: '1px solid #cbd5e1', borderRadius: 10, fontSize: 14, outline: 'none', boxSizing: 'border-box' }}
                />
              </div>
              <button
                type="submit"
                style={{ padding: '10px 22px', background: '#e0f2fe', color: '#0c4a6e', border: '1px solid #bae6fd', borderRadius: 10, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}
              >
                <i className="fa-solid fa-shield-halved" /> Kiểm tra
              </button>
            </form>
          </div>

          {loading ? (
            <div style={{ textAlign: 'center', padding: 50, color: '#527a9a' }}>
              <i className="fa-solid fa-spinner fa-spin" style={{ fontSize: 28, color: '#0ea5e9' }} />
              <p>Đang đối chiếu dữ liệu chứng chỉ...</p>
            </div>
          ) : verified === true && cert ? (
            <div className="verify-badge-card">
              <div className="verify-header-success">
                <div className="verify-icon-circle">
                  <i className="fa-solid fa-check" />
                </div>
                <h2 className="verify-title">CHỨNG CHỈ HỢP LỆ & ĐƯỢC XÁC THỰC</h2>
                <p className="verify-subtitle">
                  Chứng chỉ này được cấp chính thức bởi Hội đồng Khảo thí TechEdu và đã được lưu trữ toàn vẹn trên hệ thống.
                </p>
              </div>

              <div className="verify-table-wrap">
                <div className="verify-info-grid">
                  <div className="verify-info-item">
                    <div className="verify-info-label">Mã số chứng chỉ</div>
                    <div className="verify-info-value" style={{ fontFamily: 'monospace', color: '#0284c7', fontSize: 17 }}>
                      {cert.certificateCode}
                    </div>
                  </div>
                  <div className="verify-info-item">
                    <div className="verify-info-label">Trạng thái bảo chứng</div>
                    <div className="verify-info-value" style={{ color: '#0284c7', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <i className="fa-solid fa-circle-check" /> Đang có hiệu lực (Active)
                    </div>
                  </div>
                  <div className="verify-info-item">
                    <div className="verify-info-label">Học viên được cấp</div>
                    <div className="verify-info-value" style={{ fontSize: 18, color: '#0c4a6e' }}>
                      {cert.studentName}
                    </div>
                  </div>
                  <div className="verify-info-item">
                    <div className="verify-info-label">Khóa học hoàn thành</div>
                    <div className="verify-info-value" style={{ color: '#0369a1' }}>
                      {cert.courseTitle}
                    </div>
                  </div>
                  <div className="verify-info-item">
                    <div className="verify-info-label">Chuyên đề & Trình độ</div>
                    <div className="verify-info-value">
                      {cert.courseCategory} ({cert.courseLevel})
                    </div>
                  </div>
                  <div className="verify-info-item">
                    <div className="verify-info-label">Xếp loại tốt nghiệp</div>
                    <div className="verify-info-value" style={{ color: '#d97706' }}>
                      <i className="fa-solid fa-star" /> {cert.grade}
                    </div>
                  </div>
                  <div className="verify-info-item">
                    <div className="verify-info-label">Ngày cấp chứng chỉ</div>
                    <div className="verify-info-value">{formatDateTime(cert.issueDate)}</div>
                  </div>
                  <div className="verify-info-item">
                    <div className="verify-info-label">Đơn vị cấp chứng chỉ</div>
                    <div className="verify-info-value">{cert.issuerName}</div>
                  </div>
                </div>

                <div style={{ marginTop: 28, paddingTop: 20, borderTop: '1px solid #dbeafe', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    {cert.qrCodeBase64 && (
                      <img src={cert.qrCodeBase64} alt="QR" style={{ width: 54, height: 54, border: '1px solid #dbeafe', borderRadius: 8, padding: 2 }} />
                    )}
                    <span style={{ fontSize: 13, color: '#527a9a' }}>
                      Dữ liệu được mã hóa và xác thực đối chiếu với cơ sở dữ liệu số TechEdu.
                    </span>
                  </div>
                  <Link
                    to={`/certificates/view/${cert.certificateCode}`}
                    className="btn btn-primary"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '10px 20px', textDecoration: 'none', borderRadius: 10, fontWeight: 600 }}
                  >
                    <i className="fa-solid fa-file-invoice" /> Xem chứng chỉ số gốc
                  </Link>
                </div>
              </div>
            </div>
          ) : verified === false ? (
            <div className="verify-badge-card">
              <div className="verify-header-fail">
                <div className="verify-icon-circle">
                  <i className="fa-solid fa-triangle-exclamation" />
                </div>
                <h2 className="verify-title">CHỨNG CHỈ KHÔNG HỢP LỆ</h2>
                <p className="verify-subtitle">Không tìm thấy bản ghi chứng chỉ nào khớp với mã số xác thực đã cung cấp.</p>
              </div>
              <div style={{ padding: '36px 24px', textAlign: 'center' }}>
                <p style={{ color: '#527a9a', fontSize: 15, maxWidth: 500, margin: '0 auto 24px', lineHeight: 1.6 }}>
                  {errorMessage} (Mã tra cứu: <b style={{ color: '#ef4444', fontFamily: 'monospace' }}>{code}</b>)
                </p>
                <Link to="/courses" className="btn btn-outline" style={{ textDecoration: 'none' }}>
                  Quay lại trang đào tạo
                </Link>
              </div>
            </div>
          ) : (
            <div style={{ background: '#fff', padding: '44px 24px', borderRadius: 16, border: '1px dashed #cbd5e1', textAlign: 'center' }}>
              <i className="fa-solid fa-qrcode" style={{ fontSize: 42, color: '#0ea5e9', marginBottom: 12 }} />
              <h3 style={{ margin: '0 0 8px', color: '#0c4a6e' }}>Nhập mã chứng chỉ để xác thực</h3>
              <p style={{ color: '#527a9a', margin: 0 }}>Nhập mã định danh (ví dụ: OL-CERT-2026-XXXXXX) vào ô tìm kiếm phía trên.</p>
            </div>
          )}
        </div>
      </main>

      <footer style={{ background: '#ffffff', borderTop: '1px solid #dbeafe', padding: 20, textAlign: 'center', fontSize: 13, color: '#527a9a' }}>
        © 2026 TechEdu - Hệ thống Đào tạo & Khảo thí Tin học Văn phòng Chuẩn Quốc Tế. Mọi quyền được bảo lưu.
      </footer>
    </div>
  );
}
