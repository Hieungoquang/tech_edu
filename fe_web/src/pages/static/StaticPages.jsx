import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import MainLayout from '../../layouts/MainLayout';
import { useToast } from '../../context/ToastContext';
import api from '../../api/client';

export function AboutPage() {
  return (
    <MainLayout>
      <section className="section" style={{ paddingTop: 24 }}>
        <div className="container">
          <div className="article-card">
            <h2>Về dự án</h2>
            <p>
              TechEdu là hệ thống học và luyện thi Kỹ năng sử dụng Công nghệ thông tin cơ bản và nâng cao. Nền tảng kết hợp học liệu số, ngân hàng câu hỏi, thi thử mô phỏng, flashcard thích ứng và AI Trợ giảng.
            </p>
            <h2>Mục tiêu</h2>
            <ul>
              <li>Giúp học viên học đúng nội dung trọng tâm theo chuẩn kỹ năng CNTT.</li>
              <li>Rút ngắn thời gian ôn tập bằng phân tích vùng kiến thức yếu.</li>
              <li>Tạo môi trường luyện thi gần với trải nghiệm thi thật.</li>
              <li>Hỗ trợ giải thích kiến thức nhanh, dễ hiểu bằng AI.</li>
            </ul>
            <h2>Đội ngũ phát triển</h2>
            <p>
              Dự án được xây dựng phục vụ mục tiêu nghiên cứu và bảo vệ đồ án tốt nghiệp, với định hướng có thể mở rộng thành một nền tảng học tập thực tế.
            </p>
          </div>
        </div>
      </section>
    </MainLayout>
  );
}

export function ContactPage() {
  const toast = useToast();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setStatusMsg(null);
    try {
      const res = await api.post('/api/web/contact', { name, email, message });
      const msg = res.data?.message || 'Gửi liên hệ thành công!';
      setStatusMsg({ type: 'success', text: msg });
      toast.success(msg);
      setName('');
      setEmail('');
      setMessage('');
    } catch (err) {
      const errMsg = err.response?.data?.error || 'Không thể gửi liên hệ. Vui lòng thử lại.';
      setStatusMsg({ type: 'error', text: errMsg });
      toast.error(errMsg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <MainLayout>
      <section className="section" style={{ paddingTop: 24 }}>
        <div className="container">
          <div className="analytics">
            <div className="card">
              <h2>Gửi thông tin</h2>
              {statusMsg && (
                <div
                  style={{
                    background: statusMsg.type === 'success' ? '#f0fdf4' : '#fef2f2',
                    border: `1px solid ${statusMsg.type === 'success' ? '#bbf7d0' : '#fecaca'}`,
                    color: statusMsg.type === 'success' ? '#15803d' : '#b91c1c',
                    padding: '10px 14px',
                    borderRadius: 8,
                    marginBottom: 14,
                    fontSize: 13.5,
                    fontWeight: 600,
                  }}
                >
                  {statusMsg.text}
                </div>
              )}
              <form onSubmit={handleSubmit}>
                <div className="form-grid">
                  <input
                    className="input"
                    name="name"
                    placeholder="Họ và tên"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                  <input
                    className="input"
                    name="email"
                    type="email"
                    placeholder="Email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                <textarea
                  className="textarea"
                  name="message"
                  placeholder="Nội dung cần hỗ trợ..."
                  style={{ marginTop: 14 }}
                  rows={5}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  required
                />
                <button className="btn btn-primary" type="submit" style={{ marginTop: 14 }} disabled={submitting}>
                  {submitting ? 'Đang gửi...' : 'Gửi liên hệ'}
                </button>
              </form>
              <p style={{ color: '#527a9a', marginTop: 14 }}>
                Email kỹ thuật: support@itcertifyhub.vn
              </p>
            </div>
            <div className="map-placeholder">
              <i className="fa-solid fa-location-dot" style={{ color: '#dc2626', marginRight: 6 }} />
              Bản đồ giả lập khu vực hỗ trợ
            </div>
          </div>
        </div>
      </section>
    </MainLayout>
  );
}

const FAQ_ITEMS = [
  {
    q: 'Làm sao bắt đầu một bài thi thử?',
    a: 'Vào Thi thử → chọn đề → đọc thông tin đề → chọn “Vào phòng thi”. Đồng hồ sẽ bắt đầu sau khi bạn bắt đầu bài.',
  },
  {
    q: 'Khi hết giờ hệ thống có tự nộp bài không?',
    a: 'Thiết kế đề xuất là tự động nộp khi bộ đếm về 00:00 và hiển thị màn hình kết quả.',
  },
  {
    q: 'AI Trợ giảng có thể giải thích đáp án sai không?',
    a: 'Có. Trong chế độ luyện tập, AI có thể giải thích vì sao đáp án đúng và các phương án còn lại không phù hợp.',
  },
  {
    q: 'Flashcard được tạo như thế nào?',
    a: 'Hệ thống tổng hợp các chủ đề bạn thường trả lời sai hoặc có tỷ lệ thành thạo thấp để tạo bộ thẻ ưu tiên.',
  },
  {
    q: 'Điểm thi thử có phải kết quả chứng chỉ chính thức?',
    a: 'Không. Điểm thi thử chỉ giúp bạn ước lượng mức độ sẵn sàng và xác định nội dung cần ôn tập.',
  },
];

export function FaqPage() {
  const [openIndices, setOpenIndices] = useState([0]);

  const toggleFaq = (idx) => {
    setOpenIndices((prev) => (prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]));
  };

  return (
    <MainLayout>
      <section className="section" style={{ paddingTop: 24 }}>
        <div className="container">
          {FAQ_ITEMS.map((item, idx) => (
            <div key={idx} className={`faq${openIndices.includes(idx) ? ' open' : ''}`}>
              <button type="button" onClick={() => toggleFaq(idx)}>
                {item.q}
              </button>
              <p>{item.a}</p>
            </div>
          ))}
        </div>
      </section>
    </MainLayout>
  );
}

export function PrivacyPage() {
  return (
    <MainLayout>
      <section className="section" style={{ paddingTop: 24 }}>
        <div className="container">
          <article className="article-card">
            <h2>1. Thông tin được thu thập</h2>
            <p>
              Hệ thống có thể lưu thông tin tài khoản, tiến độ học tập, kết quả luyện tập và lịch sử tương tác cần thiết để cá nhân hóa trải nghiệm học.
            </p>
            <h2>2. Mục đích sử dụng</h2>
            <p>
              Dữ liệu được sử dụng để cung cấp chức năng hệ thống, thống kê tiến độ, gợi ý ôn tập và cải thiện chất lượng học tập.
            </p>
            <h2>3. Bảo vệ dữ liệu</h2>
            <p>
              Hệ thống áp dụng phân quyền truy cập, xác thực người dùng và các biện pháp kỹ thuật phù hợp nhằm hạn chế truy cập trái phép.
            </p>
            <h2>4. AI Trợ giảng</h2>
            <p>
              Nội dung trao đổi với AI chỉ nên phục vụ học tập; người dùng không nên nhập thông tin cá nhân nhạy cảm vào khung chat.
            </p>
          </article>
        </div>
      </section>
    </MainLayout>
  );
}

export function TermsPage() {
  return (
    <MainLayout>
      <section className="section" style={{ paddingTop: 24 }}>
        <div className="container">
          <article className="article-card">
            <h2>1. Tài khoản</h2>
            <p>
              Người học chịu trách nhiệm bảo mật thông tin đăng nhập và sử dụng tài khoản đúng mục đích học tập.
            </p>
            <h2>2. Nội dung học tập</h2>
            <p>
              Không sao chép, phát tán hoặc khai thác nội dung trái phép. Kết quả thi thử chỉ mang tính hỗ trợ đánh giá và không thay thế chứng chỉ chính thức.
            </p>
            <h2>3. AI Trợ giảng</h2>
            <p>
              Câu trả lời của AI có tính hỗ trợ. Với nội dung quan trọng, người học cần đối chiếu giáo trình và hướng dẫn chính thức.
            </p>
            <h2>4. Hành vi cộng đồng</h2>
            <p>
              Không đăng nội dung xúc phạm, spam hoặc thông tin vi phạm quyền của người khác trong khu vực thảo luận.
            </p>
          </article>
        </div>
      </section>
    </MainLayout>
  );
}

export function NotFoundPage() {
  const navigate = useNavigate();

  return (
    <MainLayout>
      <div
        style={{
          minHeight: 'calc(100vh - 160px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '60px 20px',
          background: 'radial-gradient(circle at 50% 20%, rgba(56, 189, 248, 0.08) 0%, transparent 60%), #f5faff',
        }}
      >
        <div
          style={{
            maxWidth: 680,
            width: '100%',
            background: '#ffffff',
            borderRadius: 24,
            border: '1px solid rgba(226, 232, 240, 0.8)',
            boxShadow: '0 20px 40px -15px rgba(0, 0, 0, 0.06)',
            padding: '48px 36px',
            textAlign: 'center',
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              height: 4,
              background: 'linear-gradient(90deg, #7cc4fa, #4a9dec, #4a9dec)',
            }}
          />

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              background: '#f0f7ff',
              color: '#4a9dec',
              border: '1px solid #e5e7eb',
              padding: '6px 14px',
              borderRadius: 999,
              fontSize: '0.85rem',
              fontWeight: 700,
              marginBottom: 20,
              letterSpacing: '0.5px',
              textTransform: 'uppercase',
            }}
          >
            <i className="fa-solid fa-triangle-exclamation" /> Lỗi 404 • Page Not Found
          </div>

          <div
            style={{
              fontSize: '5.5rem',
              fontWeight: 900,
              lineHeight: 1,
              marginBottom: 16,
              color: '#4a9dec',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
            }}
          >
            <span>4</span>
            <i className="fa-solid fa-compass" style={{ fontSize: '4.5rem', color: '#7cc4fa' }} />
            <span>4</span>
          </div>

          <h1 style={{ fontSize: '1.65rem', fontWeight: 800, color: '#111111', marginBottom: 12 }}>
            Rất tiếc! Không tìm thấy trang này
          </h1>
          <p style={{ fontSize: '1rem', color: '#527a9a', lineHeight: 1.65, maxWidth: 520, margin: '0 auto 32px' }}>
            Đường dẫn bạn yêu cầu không tồn tại, đã bị đổi tên hoặc tạm thời không thể truy cập. Hãy thử điều hướng về các mục bên dưới.
          </p>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 14, flexWrap: 'wrap', marginBottom: 36 }}>
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="btn btn-outline"
              style={{ padding: '10px 20px', fontSize: '0.92rem' }}
            >
              <i className="fa-solid fa-arrow-left" /> Quay lại trang trước
            </button>
            <Link to="/" className="btn btn-primary" style={{ padding: '10px 22px', fontSize: '0.92rem' }}>
              <i className="fa-solid fa-house" /> Về Trang chủ
            </Link>
          </div>

          <div
            style={{
              borderTop: '1px dashed #e5e7eb',
              paddingTop: 24,
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
              gap: 12,
              textAlign: 'left',
            }}
          >
            <Link
              to="/courses"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '12px 14px',
                background: '#f0f7ff',
                border: '1px solid #edf6ff',
                borderRadius: 10,
                textDecoration: 'none',
                color: '#1e4e68',
              }}
            >
              <i className="fa-solid fa-graduation-cap" style={{ fontSize: '1.1rem', color: '#4a9dec' }} />
              <div>
                <b style={{ display: 'block', fontSize: '0.85rem' }}>Khóa học</b>
                <span style={{ display: 'block', fontSize: '0.72rem', color: '#527a9a' }}>Thư viện bài giảng</span>
              </div>
            </Link>

            <Link
              to="/practice"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '12px 14px',
                background: '#f0f7ff',
                border: '1px solid #edf6ff',
                borderRadius: 10,
                textDecoration: 'none',
                color: '#1e4e68',
              }}
            >
              <i className="fa-solid fa-code" style={{ fontSize: '1.1rem', color: '#4a9dec' }} />
              <div>
                <b style={{ display: 'block', fontSize: '0.85rem' }}>Luyện tập Code</b>
                <span style={{ display: 'block', fontSize: '0.72rem', color: '#527a9a' }}>Trắc nghiệm &amp; Challenge</span>
              </div>
            </Link>

            <Link
              to="/community"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '12px 14px',
                background: '#f0f7ff',
                border: '1px solid #edf6ff',
                borderRadius: 10,
                textDecoration: 'none',
                color: '#1e4e68',
              }}
            >
              <i className="fa-solid fa-comments" style={{ fontSize: '1.1rem', color: '#4a9dec' }} />
              <div>
                <b style={{ display: 'block', fontSize: '0.85rem' }}>Cộng đồng</b>
                <span style={{ display: 'block', fontSize: '0.72rem', color: '#527a9a' }}>Hỏi đáp &amp; Thảo luận</span>
              </div>
            </Link>
          </div>
        </div>
      </div>
    </MainLayout>
  );
}
