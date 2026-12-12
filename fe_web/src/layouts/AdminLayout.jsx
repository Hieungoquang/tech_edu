import React from 'react';
import { useAuth } from '../context/AuthContext';
import DashboardLayout from '../components/dashboard/DashboardLayout';

const ADMIN_NAV_GROUPS = [
  {
    title: 'Tổng quan',
    items: [
      { label: 'Tổng quan hệ thống', to: '/admin/dashboard', icon: 'fa-gauge-high', exact: true },
    ],
  },
  {
    title: 'Quản lý hệ thống',
    items: [
      {
        label: 'Người dùng & phân quyền',
        to: '/admin/accounts',
        icon: 'fa-users-gear',
        match: (p) => p.startsWith('/admin/accounts') || p.startsWith('/admin/users') || p.startsWith('/admin/staff'),
      },
      { label: 'Danh mục', to: '/admin/categories', icon: 'fa-tags' },
    ],
  },
  {
    title: 'Quản lý đào tạo',
    items: [
      { label: 'Lớp học online', to: '/admin/classrooms', icon: 'fa-video' },
      {
        label: 'Khóa học và bài giảng',
        to: '/admin/courses/moderation',
        icon: 'fa-book-open',
        match: (p) => p.startsWith('/admin/courses'),
      },
      { label: 'Luyện tập thực hành', to: '/certbank/practical-tasks', icon: 'fa-file-word' },
      { label: 'Đánh giá năng lực', to: '/admin/assessments', icon: 'fa-award' },
      { label: 'Ngân hàng câu hỏi', to: '/admin/question-bank', icon: 'fa-layer-group' },
      { label: 'Luyện tập lập trình', to: '/coding-practice/manage', icon: 'fa-code' },
    ],
  },
  {
    title: 'Quản lý nội dung',
    items: [
      { label: 'Thảo luận', to: '/admin/community/moderation', icon: 'fa-comments' },
      { label: 'AI và nguồn tri thức RAG', to: '/admin/documents', icon: 'fa-brain' },
      { label: 'Lộ trình học tập AI', to: '/admin/learning-paths', icon: 'fa-route' },
      { label: 'Quản lý năng lực', to: '/admin/competencies', icon: 'fa-chart-radar' },
      { label: 'Sổ tay lỗi sai AI', to: '/admin/mistakes', icon: 'fa-book-medical' },
    ],
  },
  {
    title: 'Vận hành hệ thống',
    items: [
      { label: 'Báo cáo thống kê', to: '/admin/analytics', icon: 'fa-chart-line' },
      { label: 'Cài đặt hệ thống', to: '/admin/settings', icon: 'fa-gears' },
    ],
  },
];

export default function AdminLayout({ children, title = 'Tổng quan hệ thống' }) {
  const { isAdmin } = useAuth();
  return (
    <DashboardLayout
      title={title}
      roleBadge="Admin"
      roleSubtitle="Quản trị viên"
      navGroups={ADMIN_NAV_GROUPS}
      allowedCheck={isAdmin}
      unauthorizedMessage="Bạn cần quyền Quản trị viên để truy cập trang này!"
    >
      {children}
    </DashboardLayout>
  );
}
