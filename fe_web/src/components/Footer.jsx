import React from 'react';
import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer
      className="site-footer"
      style={{
        marginTop: 'auto',
        width: '100%',
        background: '#f0f7ff',
        color: '#1e4e68',
        paddingTop: 48,
        borderTop: '1px solid #7dd3fc',
      }}
    >
      <div className="container">
        <div
          className="footer-grid"
          style={{
            display: 'grid',
            gridTemplateColumns: '1.5fr repeat(3, 1fr)',
            gap: 40,
            paddingBottom: 36,
            alignItems: 'start',
          }}
        >
          <div className="footer-about">
            <Link to="/" className="brand footer-brand" style={{ display: 'inline-flex', alignItems: 'center', gap: 10, marginBottom: 14, textDecoration: 'none' }}>
              <span className="brand-mark">
                <img src="/images/logo.svg" alt="TechEdu Logo" />
              </span>
              <span className="brand-copy">
                <strong style={{ color: '#0c4a6e', fontSize: 20, fontWeight: 800, display: 'block', lineHeight: 1.15 }}>
                  Tech<span>Edu</span>
                </strong>
                <small style={{ color: '#0284c7', fontSize: 11.5, fontWeight: 800, letterSpacing: 0.6, display: 'block' }}>
                  LEARNING HUB
                </small>
              </span>
            </Link>
            <p style={{ maxWidth: 340, fontSize: 14, color: '#1e4e68', lineHeight: 1.65, margin: 0 }}>
              Nền tảng học tập CNTT &amp; Tin học văn phòng toàn diện tích hợp Trợ lý AI Tutor, luyện thi chứng chỉ, bài tập lập trình và lớp học trực tuyến.
            </p>
            <div className="footer-social" style={{ display: 'flex', gap: 10, marginTop: 16 }}>
              <a href="https://facebook.com" target="_blank" rel="noreferrer" className="footer-social-link" style={{ width: 36, height: 36, borderRadius: '50%', border: '1px solid #dbeafe', background: 'rgba(255,255,255,0.7)', color: '#0369a1', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none' }}>
                <i className="fa-brands fa-facebook-f" />
              </a>
              <a href="https://youtube.com" target="_blank" rel="noreferrer" className="footer-social-link" style={{ width: 36, height: 36, borderRadius: '50%', border: '1px solid #dbeafe', background: 'rgba(255,255,255,0.7)', color: '#0369a1', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none' }}>
                <i className="fa-brands fa-youtube" />
              </a>
              <a href="https://github.com" target="_blank" rel="noreferrer" className="footer-social-link" style={{ width: 36, height: 36, borderRadius: '50%', border: '1px solid #dbeafe', background: 'rgba(255,255,255,0.7)', color: '#0369a1', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none' }}>
                <i className="fa-brands fa-github" />
              </a>
            </div>
          </div>

          <div>
            <h4 style={{ color: '#0c4a6e', margin: '0 0 14px', fontSize: 15, fontWeight: 700 }}>Học tập &amp; Luyện thi</h4>
            <Link to="/courses" style={{ display: 'block', fontSize: 14, color: '#0369a1', margin: '9px 0', textDecoration: 'none' }}>Khóa học CNTT</Link>
            <Link to="/practice" style={{ display: 'block', fontSize: 14, color: '#0369a1', margin: '9px 0', textDecoration: 'none' }}>Luyện tập Trắc nghiệm</Link>
            <Link to="/challenges" style={{ display: 'block', fontSize: 14, color: '#0369a1', margin: '9px 0', textDecoration: 'none' }}>Luyện tập Code</Link>
            <Link to="/practice/typing" style={{ display: 'block', fontSize: 14, color: '#0369a1', margin: '9px 0', textDecoration: 'none' }}>Luyện gõ 10 ngón</Link>
            <Link to="/flashcards" style={{ display: 'block', fontSize: 14, color: '#0369a1', margin: '9px 0', textDecoration: 'none' }}>Flashcards ghi nhớ</Link>
          </div>

          <div>
            <h4 style={{ color: '#0c4a6e', margin: '0 0 14px', fontSize: 15, fontWeight: 700 }}>Thông tin</h4>
            <Link to="/about" style={{ display: 'block', fontSize: 14, color: '#0369a1', margin: '9px 0', textDecoration: 'none' }}>Giới thiệu TechEdu</Link>
            <Link to="/faq" style={{ display: 'block', fontSize: 14, color: '#0369a1', margin: '9px 0', textDecoration: 'none' }}>Câu hỏi thường gặp</Link>
            <Link to="/contact" style={{ display: 'block', fontSize: 14, color: '#0369a1', margin: '9px 0', textDecoration: 'none' }}>Liên hệ hỗ trợ</Link>
            <Link to="/terms" style={{ display: 'block', fontSize: 14, color: '#0369a1', margin: '9px 0', textDecoration: 'none' }}>Điều khoản sử dụng</Link>
            <Link to="/privacy" style={{ display: 'block', fontSize: 14, color: '#0369a1', margin: '9px 0', textDecoration: 'none' }}>Chính sách bảo mật</Link>
          </div>

          <div>
            <h4 style={{ color: '#0c4a6e', margin: '0 0 14px', fontSize: 15, fontWeight: 700 }}>Hỗ trợ học viên</h4>
            <div style={{ fontSize: 13.5, color: '#1e4e68', margin: '8px 0', display: 'flex', alignItems: 'center', gap: 8 }}>
              <i className="fa-solid fa-envelope" style={{ color: '#0284c7' }} /> support@techedu.vn
            </div>
            <div style={{ fontSize: 13.5, color: '#1e4e68', margin: '8px 0', display: 'flex', alignItems: 'center', gap: 8 }}>
              <i className="fa-solid fa-phone" style={{ color: '#0284c7' }} /> 1900 6868
            </div>
            <div style={{ fontSize: 13.5, color: '#1e4e68', margin: '8px 0', display: 'flex', alignItems: 'center', gap: 8 }}>
              <i className="fa-solid fa-location-dot" style={{ color: '#0284c7' }} /> Thủ Dầu Một, Bình Dương
            </div>
          </div>
        </div>

        <div
          className="footer-bottom"
          style={{
            borderTop: '1px solid #7dd3fc',
            padding: '18px 0',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            fontSize: 13,
            color: '#0369a1',
          }}
        >
          <span>&copy; {new Date().getFullYear()} TechEdu Learning Hub. All rights reserved.</span>
          <span>Đồ án Tốt nghiệp — Hệ thống học tập CNTT tích hợp AI</span>
        </div>
      </div>
    </footer>
  );
}
