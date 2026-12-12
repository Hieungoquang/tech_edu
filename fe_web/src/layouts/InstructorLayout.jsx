import React from 'react';
import { useAuth } from '../context/AuthContext';
import DashboardLayout from '../components/dashboard/DashboardLayout';

const INSTRUCTOR_NAV_GROUPS = [
  {
    title: 'Tổng quan',
    items: [
      { label: 'Tổng quan giảng dạy', to: '/instructor/dashboard', icon: 'fa-chart-pie', exact: true },
    ],
  },
  {
    title: 'Giảng dạy',
    items: [
      { label: 'Lớp học online', to: '/instructor/classrooms', icon: 'fa-video' },
      {
        label: 'Khóa học của tôi',
        to: '/instructor/courses',
        icon: 'fa-book-open',
        match: (p) => p.startsWith('/instructor/courses'),
      },
      { label: 'Luyện tập thực hành', to: '/certbank/practical-tasks', icon: 'fa-file-word' },
      {
        label: 'Đánh giá năng lực',
        to: '/instructor/assessments',
        icon: 'fa-award',
        match: (p) => p.startsWith('/instructor/assessments') || p.startsWith('/instructor/mock-exams'),
      },
      { label: 'Ngân hàng câu hỏi', to: '/certbank/questions', icon: 'fa-layer-group' },
      { label: 'Bài tập lập trình', to: '/coding-practice/manage', icon: 'fa-code' },
    ],
  },
  {
    title: 'Quản lý học tập',
    items: [
      { label: 'Lộ trình học tập', to: '/instructor/learning-paths', icon: 'fa-route' },
      { label: 'Năng lực học viên', to: '/instructor/competencies', icon: 'fa-chart-pie' },
      { label: 'Phân tích lỗi sai', to: '/instructor/mistakes', icon: 'fa-book-medical' },
      { label: 'Học viên', to: '/instructor/students', icon: 'fa-users' },
      { label: 'Bài nộp và chấm điểm', to: '/instructor/grading', icon: 'fa-pen-ruler' },
      { label: 'Thông báo lớp học', to: '/instructor/announcements', icon: 'fa-bullhorn' },
    ],
  },
  {
    title: 'Cộng đồng và AI',
    items: [
      { label: 'Thảo luận', to: '/community', icon: 'fa-comments', exact: true },
      { label: 'Bài viết của tôi', to: '/community?tab=my', icon: 'fa-pen-to-square', match: (p, full) => full.includes('tab=my') },
      { label: 'Hỏi đáp & Trợ lý AI', to: '/instructor/qna', icon: 'fa-robot' },
    ],
  },
];

export default function InstructorLayout({ children, title = 'Tổng quan giảng dạy' }) {
  const { isInstructor } = useAuth();
  return (
    <DashboardLayout
      title={title}
      roleBadge="Giảng viên"
      roleSubtitle="Giảng viên"
      navGroups={INSTRUCTOR_NAV_GROUPS}
      allowedCheck={isInstructor}
      unauthorizedMessage="Bạn cần quyền Giảng viên để truy cập trang này!"
    >
      {children}
    </DashboardLayout>
  );
}
