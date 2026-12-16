import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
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

export default function CertificateViewPage() {
  const { id, code } = useParams();
  const lookup = code || id;
  const toast = useToast();

  const [cert, setCert] = useState(null);
  const [verifyUrl, setVerifyUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const cssId = 'techedu-certificate-css';
    if (!document.getElementById(cssId)) {
      const link = document.createElement('link');
      link.id = cssId;
      link.rel = 'stylesheet';
      link.href = '/css/certificate.css';
      document.head.appendChild(link);
    }
    const fontId = 'techedu-cert-fonts';
    if (!document.getElementById(fontId)) {
      const font = document.createElement('link');
      font.id = fontId;
      font.rel = 'stylesheet';
      font.href =
        'https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700;800;900&family=Playfair+Display:ital,wght@0,600;0,700;0,800;1,600;1,700&display=swap';
      document.head.appendChild(font);
    }
  }, []);

  useEffect(() => {
    if (!lookup) return;
    (async () => {
      setLoading(true);
      try {
        const res = await api.get(`/api/web/certificates/${encodeURIComponent(lookup)}`);
        setCert(res.data?.certificate || null);
        setVerifyUrl(
          res.data?.verifyUrl ||
            `${window.location.origin}/certificates/verify/${res.data?.certificate?.certificateCode || lookup}`
        );
      } catch (err) {
        toast.error(err.response?.data?.error || 'Không tìm thấy chứng chỉ.');
        setCert(null);
      } finally {
        setLoading(false);
      }
    })();
  }, [lookup, toast]);

  const handleCopyVerifyUrl = () => {
    const url = verifyUrl || `${window.location.origin}/certificates/verify/${cert?.certificateCode}`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(url).then(() => {
        setCopied(true);
        toast.success('Đã sao chép đường dẫn xác thực!');
        setTimeout(() => setCopied(false), 2500);
      });
    } else {
      toast.info(`Đường dẫn xác thực: ${url}`);
    }
  };

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#f0f7ff', color: '#111111' }}>
        <div style={{ textAlign: 'center' }}>
          <i className="fa-solid fa-spinner fa-spin" style={{ fontSize: 30, color: '#4a9dec' }} />
          <p>Đang tải chứng chỉ số...</p>
        </div>
      </div>
    );
  }

  if (!cert) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#f0f7ff', padding: 20 }}>
        <div style={{ background: '#fff', padding: 36, borderRadius: 16, textAlign: 'center', maxWidth: 460, border: '1px solid #e5e7eb' }}>
          <h2 style={{ color: '#111111', marginTop: 0 }}>Không tìm thấy chứng chỉ</h2>
          <p style={{ color: '#527a9a' }}>Mã chứng chỉ "{lookup}" không tồn tại trên hệ thống.</p>
          <Link to="/certificates" className="btn btn-primary" style={{ textDecoration: 'none' }}>
            Quay lại Chứng chỉ của tôi
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="cert-page-wrapper">
      {/* Top Action Toolbar (Hidden during print by certificate.css) */}
      <div className="cert-toolbar">
        <div className="cert-toolbar-left">
          <Link to="/certificates" className="btn-cert-action btn-cert-secondary">
            <i className="fa-solid fa-arrow-left" /> Chứng chỉ của tôi
          </Link>
          <span style={{ color: '#527a9a', fontSize: 13 }}>
            Mã số: <b style={{ color: '#7cc4fa', fontFamily: 'monospace' }}>{cert.certificateCode}</b>
          </span>
        </div>

        <div className="cert-toolbar-right">
          <button type="button" onClick={() => window.print()} className="btn-cert-action btn-cert-primary">
            <i className="fa-solid fa-print" /> In / Lưu PDF (A4)
          </button>
          <button type="button" onClick={handleCopyVerifyUrl} className="btn-cert-action btn-cert-secondary">
            <i className={`fa-solid ${copied ? 'fa-check' : 'fa-link'}`} />{' '}
            {copied ? 'Đã sao chép link!' : 'Sao chép link xác thực'}
          </button>
          <Link to={`/certificates/verify/${cert.certificateCode}`} className="btn-cert-action btn-cert-secondary">
            <i className="fa-solid fa-shield-halved" style={{ color: '#4a9dec' }} /> Kiểm tra xác thực QR
          </Link>
        </div>
      </div>

      {/* Printable Certificate Canvas (A4 Landscape) */}
      <div className="cert-canvas-container" id="certificatePrintArea">
        <div className="cert-outer-border">
          <div className="cert-corner cert-corner-tl" />
          <div className="cert-corner cert-corner-tr" />
          <div className="cert-corner cert-corner-bl" />
          <div className="cert-corner cert-corner-br" />

          <div className="cert-inner-border">
            <div className="cert-watermark">
              <i className="fa-solid fa-graduation-cap" />
            </div>

            <div className="cert-content-inner">
              <div className="cert-brand-row">
                <div className="cert-brand-logo">
                  <i className="fa-solid fa-award" />
                </div>
                <div className="cert-brand-text">TECHEDU ACADEMY</div>
              </div>

              <h1 className="cert-main-title-vn" style={{ fontFamily: "'Cinzel', serif" }}>
                CHỨNG NHẬN HOÀN THÀNH
              </h1>
              <div className="cert-main-title-en">CERTIFICATE OF COMPLETION</div>

              <div className="cert-award-to">Chứng nhận trao tặng cho / This is proudly presented to:</div>
              <div className="cert-student-name">{cert.studentName}</div>

              <div className="cert-statement">
                Đã hoàn thành xuất sắc toàn bộ nội dung chương trình đào tạo, bài tập thực hành và đạt chuẩn đầu ra năng lực của khóa học:
              </div>

              <div className="cert-course-name">{cert.courseTitle}</div>

              <div className="cert-meta-badges">
                <div className="cert-meta-badge">
                  <i className="fa-solid fa-folder-open" style={{ color: '#4a9dec' }} />
                  <span>Chuyên đề: {cert.courseCategory}</span>
                </div>
                <div className="cert-meta-badge">
                  <i className="fa-solid fa-layer-group" style={{ color: '#111111' }} />
                  <span>Cấp độ: {cert.courseLevel}</span>
                </div>
                <div className="cert-meta-badge highlight">
                  <i className="fa-solid fa-star" style={{ color: '#d97706' }} />
                  <span>Xếp loại: {cert.grade}</span>
                </div>
                <div className="cert-meta-badge">
                  <i className="fa-solid fa-circle-check" style={{ color: '#4a9dec' }} />
                  <span>
                    Tiến độ: {cert.completedLessonsCount}/{cert.totalLessonsCount} bài học (100%)
                  </span>
                </div>
              </div>

              <div className="cert-footer-grid">
                <div className="cert-sign-col">
                  <div className="cert-sign-role">HỘI ĐỒNG ĐÀO TẠO TECHEDU</div>
                  <div className="cert-sign-date">Ngày cấp: {formatDate(cert.issueDate)}</div>
                  <svg className="cert-signature-img" viewBox="0 0 200 60" xmlns="http://www.w3.org/2000/svg">
                    <path d="M20,40 Q40,10 65,35 T110,25 T155,45 T180,20" fill="none" stroke="#111111" strokeWidth="2.5" strokeLinecap="round" />
                    <path d="M45,30 Q90,50 140,25" fill="none" stroke="#111111" strokeWidth="1.8" strokeLinecap="round" />
                  </svg>
                  <div className="cert-sign-name">{cert.issuerName}</div>
                </div>

                <div className="cert-seal-col">
                  <div className="cert-official-seal">
                    <div className="cert-seal-star" style={{ display: 'flex', justifyContent: 'center', gap: 4 }}>
                      <i className="fa-solid fa-star" />
                      <i className="fa-solid fa-star" />
                      <i className="fa-solid fa-star" />
                    </div>
                    <div className="cert-seal-title">TECHEDU</div>
                    <div className="cert-seal-sub">AUTHENTIC CERTIFIED</div>
                    <div className="cert-seal-star" style={{ display: 'flex', justifyContent: 'center', gap: 4 }}>
                      <i className="fa-solid fa-star" />
                      <i className="fa-solid fa-star" />
                      <i className="fa-solid fa-star" />
                    </div>
                  </div>
                </div>

                <div className="cert-qr-col">
                  <div className="cert-qr-wrap">
                    {cert.qrCodeBase64 && <img className="cert-qr-img" src={cert.qrCodeBase64} alt="QR Code Xác thực" />}
                  </div>
                  <div className="cert-code-text">{cert.certificateCode}</div>
                  <div className="cert-qr-hint">
                    <i className="fa-solid fa-qrcode" style={{ marginRight: 2 }} /> Quét QR để xác thực bằng điện thoại
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
