import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import MainLayout from '../../layouts/MainLayout';
import InstructorLayout from '../../layouts/InstructorLayout';
import AdminLayout from '../../layouts/AdminLayout';
import CreateClassroomModal from '../../components/CreateClassroomModal';
import { useAuth } from '../../context/AuthContext';

export default function ClassroomCreatePage({ layout }) {
  const { isAdmin, isInstructor } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const effectiveLayout =
    layout ||
    (location.pathname.startsWith('/admin')
      ? 'admin'
      : location.pathname.startsWith('/instructor')
        ? 'instructor'
        : isAdmin
          ? 'admin'
          : isInstructor
            ? 'instructor'
            : 'main');

  const backUrl =
    effectiveLayout === 'admin'
      ? '/admin/classrooms'
      : effectiveLayout === 'instructor'
        ? '/instructor/classrooms'
        : '/classrooms';

  const content = (
    <div style={{ maxWidth: 780, margin: '0 auto', padding: effectiveLayout === 'main' ? '28px 16px 56px' : '6px 0 32px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: '#527a9a' }}>
          <Link to={backUrl} style={{ color: '#527a9a', textDecoration: 'none' }}>Lớp học trực tuyến</Link>
          <span style={{ margin: '0 6px' }}>/</span>
          <span style={{ color: '#fb923c' }}>Thêm lớp học trực tuyến</span>
        </div>
        <Link to={backUrl} className="btn btn-outline btn-sm">
          <i className="fa-solid fa-arrow-left" /> Quay lại danh sách
        </Link>
      </div>

      <CreateClassroomModal
        mode="page"
        isOpen
        onClose={() => navigate(backUrl)}
        onCreated={(cls) => navigate(cls?.id ? `/classrooms/${cls.id}` : backUrl)}
      />
    </div>
  );

  if (effectiveLayout === 'admin') {
    return <AdminLayout title="Thêm Lớp học Trực tuyến">{content}</AdminLayout>;
  }
  if (effectiveLayout === 'instructor') {
    return <InstructorLayout title="Thêm Lớp học Trực tuyến">{content}</InstructorLayout>;
  }
  return <MainLayout>{content}</MainLayout>;
}
