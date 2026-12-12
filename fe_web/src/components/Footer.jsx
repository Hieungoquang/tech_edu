import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Footer() {
  const { user } = useAuth();

  if (user) {
    return (
      <footer
        className="site-footer site-footer-compact"
        style={{
          marginTop: 'auto',
          width: '100%',
          background: '#ffffff',
          color: '#64748b',
          borderTop: '1px solid #e2e8f0',
          padding: '16px 0',
        }}
      >
        <div
          className="container"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
            fontSize: 13,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <strong style={{ color: '#0f172a', fontWeight: 700 }}>
              Tech<span style={{ color: '#f97316' }}>Edu</span>
            </strong>
            <span>&copy; {new Date().getFullYear()} TechEdu Learning Hub</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
            <Link to="/courses" style={{ color: '#475569', textDecoration: 'none', fontWeight: 500 }}>Khóa học</Link>
            <Link to="/learning-path" style={{ color: '#475569', textDecoration: 'none', fontWeight: 500 }}>Lộ trình</Link>
            <Link to="/assessments" style={{ color: '#475569', textDecoration: 'none', fontWeight: 500 }}>Đánh giá năng lực</Link>
            <Link to="/community" style={{ color: '#475569', textDecoration: 'none', fontWeight: 500 }}>Thảo luận</Link>
            <span style={{ color: '#94a3b8' }}>support@techedu.vn</span>
          </div>
        </div>
      </footer>
    );
  }

  return (
    <footer
      className="site-footer"
      style={{
        marginTop: 'auto',
        width: '100%',
        background: '#fff7ed',
        color: '#1e4e68',
        paddingTop: 48,
        borderTop: '1px solid #fed7aa',
      }}
    >
      <div className="container">
        <div
          className="footer-grid"
          style={{
            display: 'grid',
            gridTemplateColumns: '1.6fr 1fr 1fr',
            gap: 40,
            paddingBottom: 32,
            alignItems: 'start',
          }}
        >
          <div className="footer-about">
            <Link to="/" className="brand footer-brand" style={{ display: 'inline-flex', alignItems: 'center', gap: 10, marginBottom: 14, textDecoration: 'none' }}>
              <span className="brand-mark">
                <img src="/images/logo.svg" alt="TechEdu Logo" />
              </span>
              <span className="brand-copy">
                <strong style={{ color: '#111111', fontSize: 20, fontWeight: 800, display: 'block', lineHeight: 1.15 }}>
                  Tech<span>Edu</span>
                </strong>
                <small style={{ color: '#fb923c', fontSize: 11.5, fontWeight: 800, letterSpacing: 0.6, display: 'block' }}>
                  LEARNING HUB
                </small>
              </span>
            </Link>
            <p style={{ maxWidth: 360, fontSize: 14, color: '#1e4e68', lineHeight: 1.65, margin: 0 }}>
              Nền tảng học tập CNTT &amp; Tin học văn phòng tích hợp Trợ lý AI Tutor, luyện thi chứng chỉ, bài tập lập trình và lớp học trực tuyến.
            </p>
          </div>

          <div>
            <h4 style={{ color: '#111111', margin: '0 0 14px', fontSize: 15, fontWeight: 700 }}>Chức năng chính</h4>
            <Link to="/courses" style={{ display: 'block', fontSize: 14, color: '#f97316', margin: '9px 0', textDecoration: 'none' }}>Khóa học</Link>
            <Link to="/practice" style={{ display: 'block', fontSize: 14, color: '#f97316', margin: '9px 0', textDecoration: 'none' }}>Luyện tập kiến thức</Link>
            <Link to="/assessments" style={{ display: 'block', fontSize: 14, color: '#f97316', margin: '9px 0', textDecoration: 'none' }}>Đánh giá năng lực</Link>
            <Link to="/classrooms" style={{ display: 'block', fontSize: 14, color: '#f97316', margin: '9px 0', textDecoration: 'none' }}>Lớp học trực tuyến</Link>
            <Link to="/community" style={{ display: 'block', fontSize: 14, color: '#f97316', margin: '9px 0', textDecoration: 'none' }}>Diễn đàn thảo luận</Link>
          </div>

          <div>
            <h4 style={{ color: '#111111', margin: '0 0 14px', fontSize: 15, fontWeight: 700 }}>Liên hệ</h4>
            <div style={{ fontSize: 13.5, color: '#1e4e68', margin: '8px 0', display: 'flex', alignItems: 'center', gap: 8 }}>
              <i className="fa-solid fa-envelope" style={{ color: '#fb923c' }} /> support@techedu.vn
            </div>
            <div style={{ fontSize: 13.5, color: '#1e4e68', margin: '8px 0', display: 'flex', alignItems: 'center', gap: 8 }}>
              <i className="fa-solid fa-location-dot" style={{ color: '#fb923c' }} /> Thủ Dầu Một, Bình Dương
            </div>
          </div>
        </div>

        <div
          className="footer-bottom"
          style={{
            borderTop: '1px solid #fed7aa',
            padding: '18px 0',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            fontSize: 13,
            color: '#f97316',
          }}
        >
          <span>&copy; {new Date().getFullYear()} TechEdu Learning Hub. All rights reserved.</span>
          <span>Đồ án Tốt nghiệp — Hệ thống học tập CNTT tích hợp AI</span>
        </div>
      </div>
    </footer>
  );
}
