import React, { useEffect, useState, useCallback } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import api from '../../api/client';
import MainLayout from '../../layouts/MainLayout';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDialog } from '../../context/DialogContext';
import ClassDetailHeader from '../../components/classrooms/ClassDetailHeader';

function fmtDate(dt) {
  if (!dt) return '';
  const d = new Date(dt);
  if (Number.isNaN(d.getTime())) return String(dt);
  return d.toLocaleString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export default function ClassroomDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAdmin, isInstructor } = useAuth();
  const toast = useToast();
  const dialog = useDialog();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [joiningRoom, setJoiningRoom] = useState(false);
  const [hostActionLoading, setHostActionLoading] = useState('');
  const [gateCode, setGateCode] = useState('');
  const [verifyingGate, setVerifyingGate] = useState(false);
  const [activeTab, setActiveTab] = useState('stream'); // stream | assignments | materials | members | schedule

  // Announcement / Stream state
  const [newPostContent, setNewPostContent] = useState('');
  const [notifyStudents, setNotifyStudents] = useState(false);
  const [postingAnn, setPostingAnn] = useState(false);
  const [replyDrafts, setReplyDrafts] = useState({});

  // Material form state
  const [matFormOpen, setMatFormOpen] = useState(false);
  const [matTitle, setMatTitle] = useState('');
  const [matDesc, setMatDesc] = useState('');
  const [matType, setMatType] = useState('PDF');
  const [matUrl, setMatUrl] = useState('');
  const [matDocId, setMatDocId] = useState('');
  const [matFile, setMatFile] = useState(null);
  const [savingMat, setSavingMat] = useState(false);

  // Assignment form state
  const [assignFormOpen, setAssignFormOpen] = useState(false);
  const [assignForm, setAssignForm] = useState({
    title: '',
    description: '',
    assignmentType: 'HOMEWORK',
    dueDate: '',
    maxScore: 10,
    examId: '',
    documentId: '',
    attachmentUrl: '',
  });
  const [assignFile, setAssignFile] = useState(null);
  const [savingAssign, setSavingAssign] = useState(false);

  // Student submit state
  const [submitModalAssign, setSubmitModalAssign] = useState(null);
  const [subUrl, setSubUrl] = useState('');
  const [subNote, setSubNote] = useState('');
  const [subFile, setSubFile] = useState(null);
  const [submittingWork, setSubmittingWork] = useState(false);

  // Staff grading state
  const [gradeInputs, setGradeInputs] = useState({}); // { [subId]: { score, feedback } }
  const [expandedAssignId, setExpandedAssignId] = useState(null);
  const [autoGradingId, setAutoGradingId] = useState(null);
  const [autoGradingAll, setAutoGradingAll] = useState(false);
  const [poiReports, setPoiReports] = useState({}); // { [subId]: { fileType, poiScore100, summary, details, warnings, passed } }

  // Member add & approval state
  const [memberIdentifier, setMemberIdentifier] = useState('');
  const [addingMember, setAddingMember] = useState(false);
  const [requestingJoin, setRequestingJoin] = useState(false);
  const [approvingMemberId, setApprovingMemberId] = useState(null);

  // Feedback state
  const [fbRating, setFbRating] = useState(5);
  const [fbComment, setFbComment] = useState('');
  const [savingFb, setSavingFb] = useState(false);

  // Recording state
  const [recUrl, setRecUrl] = useState('');
  const [recFile, setRecFile] = useState(null);
  const [savingRec, setSavingRec] = useState(false);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/api/web/classrooms/${id}`);
      setData(res.data);
      setRecUrl(res.data?.classroom?.recordingUrl || '');
      if (res.data?.myFeedback) {
        setFbRating(res.data.myFeedback.rating || 5);
        setFbComment(res.data.myFeedback.comment || '');
      }
    } catch (err) {
      if (err.response?.status !== 401) {
        toast.error(err.response?.data?.error || 'Không thể tải chi tiết lớp học.');
        navigate('/classrooms');
      }
    } finally {
      setLoading(false);
    }
  }, [id, navigate, toast]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleVerifyGateCode = async (e) => {
    e.preventDefault();
    const cls = data?.classroom;
    if (!cls || verifyingGate) return;
    if (!gateCode.trim()) {
      toast.warning('Vui lòng nhập mã tham gia lớp học.');
      return;
    }
    setVerifyingGate(true);
    try {
      const res = await api.post('/api/web/classrooms/join', {
        classroomId: cls.id,
        code: gateCode.trim(),
      });
      toast.success(res.data?.message || 'Xác thực thành công! Chào mừng bạn vào lớp học.');
      setGateCode('');
      await loadDetail();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Mã phòng học không chính xác!');
    } finally {
      setVerifyingGate(false);
    }
  };

  const handleJoinRoom = async () => {
    const cls = data?.classroom;
    if (!cls || joiningRoom) return;
    let code = cls.meetingCode || '';
    const canBypassCode = Boolean(isAdmin || cls.canBypassCode || cls.canModify || cls.isAttended);
    const needsCodePrompt = Boolean((cls.hasMeetingCode || cls.meetingCode) && !canBypassCode);
    if (needsCodePrompt) {
      const entered = await dialog.prompt('Nhập mật khẩu / mã phòng học do giảng viên cung cấp:', '', 'Xác thực phòng học riêng tư');
      if (entered === null) return;
      code = entered.trim();
    }
    setJoiningRoom(true);
    try {
      const res = await api.post('/api/web/classrooms/join', { classroomId: cls.id, code });
      toast.success(res.data?.message || 'Đã ghi nhận điểm danh và mở phòng học!');
      if (res.data?.meetingUrl) {
        window.open(res.data.meetingUrl, '_blank', 'noopener,noreferrer');
      }
      loadDetail();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể tham gia phòng học.');
    } finally {
      setJoiningRoom(false);
    }
  };

  const handleHostAction = async (action) => {
    if (hostActionLoading) return;
    if (action === 'end-now') {
      const ok = await dialog.confirm(
        'Xác nhận kết thúc buổi học hiện tại? Bạn vẫn có thể mở lại buổi học LIVE trong menu tùy chọn khi đến lịch tiếp theo.',
        'Kết thúc buổi học'
      );
      if (!ok) return;
    }
    setHostActionLoading(action);
    try {
      const res = await api.post(`/api/web/classrooms/${id}/${action}`, {});
      toast.success(res.data?.message || 'Thao tác thành công!');
      loadDetail();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể thực hiện thao tác.');
    } finally {
      setHostActionLoading('');
    }
  };

  const handleCopyMeetingCode = async (code) => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      toast.success('Đã sao chép mã phòng thành công!');
    } catch {
      toast.error('Không thể sao chép mã phòng.');
    }
  };

  const handleSendCodeEmail = async () => {
    const emails = await dialog.prompt(
      'Nhập địa chỉ email học viên (nhiều email cách nhau bằng dấu phẩy):',
      '',
      'Gửi mã phòng học qua Email'
    );
    if (!emails || !emails.trim()) return;
    try {
      const res = await api.post(`/api/web/classrooms/${id}/invite-email`, { emails: emails.trim() });
      toast.success(res.data?.message || 'Đã gửi mã phòng qua email!');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể gửi email.');
    }
  };

  const handlePostAnnouncement = async (e) => {
    e.preventDefault();
    if (!newPostContent.trim()) return;
    setPostingAnn(true);
    try {
      const res = await api.post(`/api/web/classrooms/${id}/announcements`, {
        content: newPostContent.trim(),
        notifyStudents,
      });
      toast.success(res.data?.message || 'Đã đăng bài viết!');
      setNewPostContent('');
      setNotifyStudents(false);
      loadDetail();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể đăng bài.');
    } finally {
      setPostingAnn(false);
    }
  };

  const handleReplyAnnouncement = async (qId) => {
    const text = (replyDrafts[qId] || '').trim();
    if (!text) return;
    try {
      await api.post(`/api/web/classrooms/${id}/announcements/${qId}/reply`, { reply: text });
      setReplyDrafts((prev) => ({ ...prev, [qId]: '' }));
      toast.success('Đã gửi phản hồi!');
      loadDetail();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi gửi phản hồi.');
    }
  };

  const handleDeleteAnnouncement = async (qId) => {
    const ok = await dialog.confirm('Xóa bài viết / bình luận này?', 'Xác nhận');
    if (!ok) return;
    try {
      await api.delete(`/api/web/classrooms/${id}/announcements/${qId}`);
      toast.success('Đã xóa bình luận!');
      loadDetail();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể xóa bình luận.');
    }
  };

  const handleAddMaterial = async (e) => {
    e.preventDefault();
    setSavingMat(true);
    try {
      const fd = new FormData();
      if (matTitle.trim()) fd.append('title', matTitle.trim());
      if (matDesc.trim()) fd.append('description', matDesc.trim());
      fd.append('fileType', matType);
      if (matFile) fd.append('file', matFile);
      if (matDocId) fd.append('documentId', matDocId);
      if (matUrl.trim()) fd.append('fileUrl', matUrl.trim());

      const res = await api.post(`/api/web/classrooms/${id}/materials`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success(res.data?.message || 'Đã thêm tài liệu!');
      setMatFormOpen(false);
      setMatTitle('');
      setMatDesc('');
      setMatUrl('');
      setMatDocId('');
      setMatFile(null);
      loadDetail();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi thêm tài liệu.');
    } finally {
      setSavingMat(false);
    }
  };

  const handleDeleteMaterial = async (matId) => {
    const ok = await dialog.confirm('Xóa tài liệu này khỏi lớp học?', 'Xác nhận xóa');
    if (!ok) return;
    try {
      await api.delete(`/api/web/classrooms/${id}/materials/${matId}`);
      toast.success('Đã xóa tài liệu!');
      loadDetail();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi xóa tài liệu.');
    }
  };

  const handleAddAssignment = async (e) => {
    e.preventDefault();
    if (!assignForm.title.trim()) return;
    setSavingAssign(true);
    try {
      const fd = new FormData();
      fd.append('title', assignForm.title.trim());
      fd.append('description', assignForm.description || '');
      fd.append('assignmentType', assignForm.assignmentType || 'HOMEWORK');
      if (assignForm.dueDate) fd.append('dueDate', assignForm.dueDate);
      fd.append('maxScore', String(assignForm.maxScore || 10));
      if (assignForm.examId) fd.append('examId', assignForm.examId);
      if (assignForm.documentId) fd.append('documentId', assignForm.documentId);
      if (assignForm.attachmentUrl.trim()) fd.append('attachmentUrl', assignForm.attachmentUrl.trim());
      if (assignFile) fd.append('attachmentFile', assignFile);

      const res = await api.post(`/api/web/classrooms/${id}/assignments`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success(res.data?.message || 'Đã giao bài tập!');
      setAssignFormOpen(false);
      setAssignForm({ title: '', description: '', assignmentType: 'HOMEWORK', dueDate: '', maxScore: 10, examId: '', documentId: '', attachmentUrl: '' });
      setAssignFile(null);
      loadDetail();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi tạo bài tập.');
    } finally {
      setSavingAssign(false);
    }
  };

  const handleDeleteAssignment = async (assignId) => {
    const ok = await dialog.confirm('Xóa bài tập này khỏi lớp học?', 'Xác nhận xóa');
    if (!ok) return;
    try {
      await api.delete(`/api/web/classrooms/${id}/assignments/${assignId}`);
      toast.success('Đã xóa bài tập!');
      loadDetail();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi xóa bài tập.');
    }
  };

  const handleSubmitAssignment = async (e) => {
    e.preventDefault();
    if (!submitModalAssign) return;
    setSubmittingWork(true);
    try {
      const fd = new FormData();
      if (subFile) fd.append('submissionFile', subFile);
      if (subUrl.trim()) fd.append('submissionUrl', subUrl.trim());
      if (subNote.trim()) fd.append('note', subNote.trim());
      const res = await api.post(`/api/web/classrooms/${id}/assignments/${submitModalAssign.id}/submit`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success(res.data?.message || 'Đã nộp bài tập thành công!');
      setSubmitModalAssign(null);
      setSubUrl('');
      setSubNote('');
      setSubFile(null);
      loadDetail();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi nộp bài tập.');
    } finally {
      setSubmittingWork(false);
    }
  };

  const handleGradeSubmission = async (sub) => {
    const input = gradeInputs[sub.id] || { score: sub.score ?? '', feedback: sub.feedback ?? '' };
    if (input.score === '' || input.score === null || input.score === undefined) {
      toast.warning('Vui lòng nhập điểm số!');
      return;
    }
    try {
      const res = await api.post(`/api/web/classrooms/${id}/submissions/${sub.id}/grade`, {
        score: Number(input.score),
        feedback: input.feedback || '',
      });
      toast.success(res.data?.message || 'Đã chấm điểm thủ công!');
      loadDetail();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi chấm điểm.');
    }
  };

  const isOfficeSubmission = (sub) => {
    const raw = (sub?.fileName || sub?.submissionUrl || '').toLowerCase();
    const isLocalUpload = (sub?.submissionUrl || '').startsWith('/uploads/');
    return isLocalUpload && /\.(docx|doc|xlsx|xls|pptx|ppt)$/i.test(raw);
  };

  const handleAutoGradeSubmission = async (sub) => {
    if (autoGradingId === sub.id) return;
    setAutoGradingId(sub.id);
    try {
      const res = await api.post(`/api/web/classrooms/${id}/submissions/${sub.id}/auto-grade`, { save: true, useAi: true });
      const d = res.data || {};
      setPoiReports((prev) => ({
        ...prev,
        [sub.id]: {
          fileType: d.fileType,
          poiScore100: d.poiScore100,
          poiScaledScore: d.poiScaledScore,
          summary: d.summary,
          details: d.details || [],
          warnings: d.warnings || [],
          passed: d.passed,
          aiUsed: Boolean(d.aiUsed),
          aiFallbackReason: d.aiFallbackReason || '',
          aiStrengths: d.aiStrengths || [],
          aiImprovements: d.aiImprovements || [],
        },
      }));
      setGradeInputs((prev) => ({
        ...prev,
        [sub.id]: {
          score: d.score ?? '',
          feedback: d.feedback ?? '',
        },
      }));
      toast.success(d.message || 'Đã chấm tự động bằng Apache POI + AI!');
      loadDetail();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể chấm tự động bằng Apache POI + AI.');
    } finally {
      setAutoGradingId(null);
    }
  };

  const handleAutoGradeAll = async (subs) => {
    const targets = (subs || []).filter(isOfficeSubmission);
    if (targets.length === 0) {
      toast.warning('Không có bài nộp Office (.docx, .xlsx, .pptx) nào để chấm tự động.');
      return;
    }
    setAutoGradingAll(true);
    let okCount = 0;
    try {
      for (const s of targets) {
        try {
          const res = await api.post(`/api/web/classrooms/${id}/submissions/${s.id}/auto-grade`, { save: true, useAi: true });
          const d = res.data || {};
          okCount += 1;
          setPoiReports((prev) => ({
            ...prev,
            [s.id]: {
              fileType: d.fileType,
              poiScore100: d.poiScore100,
              poiScaledScore: d.poiScaledScore,
              summary: d.summary,
              details: d.details || [],
              warnings: d.warnings || [],
              passed: d.passed,
              aiUsed: Boolean(d.aiUsed),
              aiFallbackReason: d.aiFallbackReason || '',
              aiStrengths: d.aiStrengths || [],
              aiImprovements: d.aiImprovements || [],
            },
          }));
          setGradeInputs((prev) => ({
            ...prev,
            [s.id]: { score: d.score ?? '', feedback: d.feedback ?? '' },
          }));
        } catch {
          /* continue next submission */
        }
      }
      toast.success(`Đã chấm tự động (POI + AI) thành công ${okCount}/${targets.length} bài nộp!`);
      loadDetail();
    } finally {
      setAutoGradingAll(false);
    }
  };

  const handleAddMember = async (e) => {
    e.preventDefault();
    if (!memberIdentifier.trim()) return;
    setAddingMember(true);
    try {
      const res = await api.post(`/api/web/classrooms/${id}/members`, { identifier: memberIdentifier.trim() });
      toast.success(res.data?.message || 'Đã thêm học viên!');
      setMemberIdentifier('');
      loadDetail();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể thêm học viên.');
    } finally {
      setAddingMember(false);
    }
  };

  const handleRemoveMember = async (member) => {
    const ok = await dialog.confirm(`Xóa học viên "${member.userFullName}" khỏi danh sách lớp?`, 'Xác nhận');
    if (!ok) return;
    try {
      await api.delete(`/api/web/classrooms/${id}/members/${member.id}`);
      toast.success('Đã xóa học viên khỏi lớp!');
      loadDetail();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi xóa học viên.');
    }
  };

  const handleSubmitFeedback = async (e) => {
    e.preventDefault();
    setSavingFb(true);
    try {
      const res = await api.post(`/api/web/classrooms/${id}/feedback`, { rating: fbRating, comment: fbComment });
      toast.success(res.data?.message || 'Cảm ơn đánh giá của bạn!');
      loadDetail();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi gửi đánh giá.');
    } finally {
      setSavingFb(false);
    }
  };

  const handleSaveRecording = async (e) => {
    e.preventDefault();
    setSavingRec(true);
    try {
      const fd = new FormData();
      if (recUrl.trim()) fd.append('recordingUrl', recUrl.trim());
      if (recFile) fd.append('recordingFile', recFile);
      const res = await api.post(`/api/web/classrooms/${id}/recording`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success(res.data?.message || 'Đã cập nhật bản ghi buổi học!');
      setRecFile(null);
      loadDetail();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi cập nhật bản ghi.');
    } finally {
      setSavingRec(false);
    }
  };

  const handleRequestJoin = async () => {
    setRequestingJoin(true);
    try {
      const res = await api.post(`/api/web/classrooms/${id}/request-join`);
      toast.success(res.data?.message || 'Đã gửi yêu cầu tham gia lớp học!');
      loadDetail();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể gửi yêu cầu tham gia.');
    } finally {
      setRequestingJoin(false);
    }
  };

  const handleApproveMember = async (member) => {
    setApprovingMemberId(member.id);
    try {
      const res = await api.post(`/api/web/classrooms/${id}/members/${member.id}/approve`);
      toast.success(res.data?.message || 'Đã duyệt học viên vào lớp học!');
      loadDetail();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể duyệt học viên.');
    } finally {
      setApprovingMemberId(null);
    }
  };

  if (loading || !data) {
    return (
      <MainLayout>
        <div style={{ padding: 72, textAlign: 'center', color: '#64748b' }}>
          <i className="fa-solid fa-spinner fa-spin" style={{ fontSize: 28, color: '#4a9dec', marginBottom: 10 }} />
          <div>Đang tải không gian lớp học...</div>
        </div>
      </MainLayout>
    );
  }

  const { classroom: cls, requireApproval = false, requireCode = false, pendingRequest = false, isStaff: apiIsStaff, canModify: apiCanModify, announcements = [], materials = [], assignments = [], members = [], pendingMembers = [], feedbacks = [], mockExams = [], managedDocuments = [], linkedCourse, courseLessons = [] } = data;
  const isStaff = Boolean((isAdmin || isInstructor) && apiIsStaff);
  const canModify = Boolean((isAdmin || isInstructor) && apiCanModify);

  if ((requireApproval || requireCode) && !isAdmin && !canModify) {
    return (
      <MainLayout>
        <div style={{ background: '#f8fafc', minHeight: '85vh', padding: '40px 16px 64px' }}>
          <div style={{ maxWidth: 480, margin: '0 auto' }}>
            <Link
              to="/classrooms"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                fontSize: 13.5,
                fontWeight: 600,
                color: '#64748b',
                textDecoration: 'none',
                marginBottom: 14,
              }}
            >
              <i className="fa-solid fa-arrow-left" /> Quay lại danh sách lớp học
            </Link>

            <div
              style={{
                background: '#ffffff',
                border: '1px solid #e5e7eb',
                borderRadius: 16,
                padding: 28,
                boxShadow: '0 8px 24px rgba(15, 23, 42, 0.05)',
              }}
            >
              <div style={{ textAlign: 'center', marginBottom: 20 }}>
                <div
                  style={{
                    width: 54,
                    height: 54,
                    borderRadius: 14,
                    background: '#f0f7ff',
                    border: '1px solid #bae0fd',
                    color: '#2b84d8',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 22,
                    marginBottom: 12,
                  }}
                >
                  <i className="fa-solid fa-lock" />
                </div>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#1d6fb8', textTransform: 'uppercase', letterSpacing: 0.6 }}>
                  Lớp học riêng tư
                </div>
                <h1 style={{ margin: '6px 0 8px', fontSize: 22, fontWeight: 700, color: '#111827', lineHeight: 1.3 }}>
                  {cls.title}
                </h1>
                <p style={{ margin: 0, fontSize: 13.5, color: '#64748b', lineHeight: 1.5 }}>
                  GV: <strong>{cls.instructorName}</strong>
                  {cls.scheduleText ? ` · ${cls.scheduleText}` : ''}
                </p>
              </div>

              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: 12,
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  fontSize: 13.5,
                  color: '#475569',
                  lineHeight: 1.55,
                  textAlign: 'center',
                  marginBottom: 18,
                }}
              >
                Lớp học này đang ở chế độ riêng tư. Bạn cần gửi yêu cầu tham gia và chờ giảng viên duyệt trước khi vào lớp.
              </div>

              {pendingRequest ? (
                <div
                  style={{
                    padding: '12px 14px',
                    borderRadius: 10,
                    background: '#fffbeb',
                    border: '1px solid #fde68a',
                    color: '#b45309',
                    fontSize: 13.5,
                    fontWeight: 600,
                    lineHeight: 1.5,
                    textAlign: 'center',
                  }}
                >
                  <i className="fa-solid fa-clock" style={{ marginRight: 6 }} />
                  Đã gửi yêu cầu tham gia · Đang chờ giảng viên duyệt. Bạn sẽ nhận được thông báo ngay khi được duyệt vào lớp.
                </div>
              ) : (
                <button
                  type="button"
                  disabled={requestingJoin}
                  onClick={handleRequestJoin}
                  style={{
                    width: '100%',
                    height: 44,
                    borderRadius: 10,
                    border: 'none',
                    background: '#2b84d8',
                    color: '#ffffff',
                    fontSize: 14.5,
                    fontWeight: 700,
                    cursor: requestingJoin ? 'not-allowed' : 'pointer',
                    opacity: requestingJoin ? 0.7 : 1,
                  }}
                >
                  <i className={`fa-solid ${requestingJoin ? 'fa-spinner fa-spin' : 'fa-user-plus'}`} style={{ marginRight: 8 }} />
                  {requestingJoin ? 'Đang gửi yêu cầu...' : 'Yêu cầu tham gia lớp học'}
                </button>
              )}
            </div>
          </div>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div style={{ background: '#f8fafc', minHeight: '85vh', padding: '24px 0 56px' }}>
        <div className="container" style={{ maxWidth: 1200, margin: '0 auto', padding: '0 16px' }}>
          {/* Redesigned Minimalist Class Detail Header */}
          <ClassDetailHeader
            classroom={cls}
            membersCount={members.length}
            linkedCourse={linkedCourse}
            canModify={Boolean(canModify)}
            isAdmin={Boolean(isAdmin)}
            startTimeFormatted={fmtDate(cls.startTime)}
            joining={joiningRoom}
            hostActionLoading={hostActionLoading}
            onJoinRoom={handleJoinRoom}
            onHostAction={handleHostAction}
            onOpenMembersTab={() => setActiveTab('members')}
            onCopyCode={handleCopyMeetingCode}
            onSendCodeEmail={handleSendCodeEmail}
          />

          {/* 5 Navigation Tabs */}
          <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 14, padding: '8px 12px', marginBottom: 22, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {[
              { key: 'stream', label: 'Bảng tin / Thông báo', icon: 'fa-solid fa-bullhorn', count: announcements.length },
              { key: 'assignments', label: 'Bài tập & Chấm điểm', icon: 'fa-solid fa-clipboard-list', count: assignments.length },
              { key: 'materials', label: 'Tài liệu', icon: 'fa-solid fa-folder-open', count: materials.length },
              { key: 'members', label: isStaff && pendingMembers.length > 0 ? `Thành viên (${pendingMembers.length} chờ duyệt)` : 'Thành viên', icon: 'fa-solid fa-users', count: members.length },
              { key: 'schedule', label: 'Lịch học / Meet', icon: 'fa-solid fa-calendar-days' },
            ].map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setActiveTab(t.key)}
                style={{
                  padding: '9px 16px',
                  borderRadius: 10,
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: 13.5,
                  fontWeight: 700,
                  background: activeTab === t.key ? '#4a9dec' : 'transparent',
                  color: activeTab === t.key ? '#fff' : '#334155',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 7,
                }}
              >
                <i className={t.icon} />
                <span>{t.label}</span>
                {t.count !== undefined && (
                  <span style={{ fontSize: 11, padding: '1px 7px', borderRadius: 999, background: activeTab === t.key ? 'rgba(255,255,255,0.22)' : '#e0effe', color: activeTab === t.key ? '#fff' : '#2b84d8' }}>
                    {t.count}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* TAB 1: STREAM / ANNOUNCEMENTS */}
          {activeTab === 'stream' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 320px', gap: 20, alignItems: 'start' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {/* Post box */}
                <form onSubmit={handlePostAnnouncement} style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 16, padding: 18 }}>
                  <h3 style={{ margin: '0 0 10px', fontSize: 15.5, fontWeight: 800, color: '#111111' }}>
                    <i className="fa-solid fa-pen-to-square" style={{ color: '#4a9dec', marginRight: 6 }} />
                    {isStaff ? 'Đăng thông báo hoặc thảo luận tới lớp' : 'Đặt câu hỏi / Thảo luận trong lớp'}
                  </h3>
                  <textarea
                    rows={3}
                    required
                    value={newPostContent}
                    onChange={(e) => setNewPostContent(e.target.value)}
                    placeholder={isStaff ? 'Nhập thông báo hoặc thảo luận...' : 'Nhập câu hỏi thảo luận...'}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: 10, border: '1px solid #cbd5e1', fontSize: 14, boxSizing: 'border-box', fontFamily: 'inherit', marginBottom: 10 }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                    {isStaff ? (
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600, color: '#334155', cursor: 'pointer' }}>
                        <input type="checkbox" checked={notifyStudents} onChange={(e) => setNotifyStudents(e.target.checked)} />
                        Gửi thông báo khẩn đến toàn bộ học viên
                      </label>
                    ) : <span />}
                    <button type="submit" className="btn btn-primary btn-sm" disabled={postingAnn}>
                      <i className="fa-solid fa-paper-plane" /> {postingAnn ? 'Đang đăng...' : 'Đăng lên bảng tin'}
                    </button>
                  </div>
                </form>

                {/* Announcements List */}
                {announcements.length === 0 ? (
                  <div style={{ background: '#fff', border: '1px dashed #cbd5e1', borderRadius: 16, padding: 40, textAlign: 'center', color: '#64748b' }}>
                    Chưa có thông báo hoặc câu hỏi nào trong lớp học này.
                  </div>
                ) : (
                  announcements.map((item) => (
                    <div key={item.id} style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 16, padding: 18 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <div style={{ width: 36, height: 36, borderRadius: '50%', background: '#e0effe', color: '#2b84d8', fontWeight: 800, display: 'grid', placeItems: 'center' }}>
                            {(item.userFullName || 'U').charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div style={{ fontWeight: 700, color: '#111111', fontSize: 14 }}>
                              {item.userFullName}
                              {(item.userRole === 'ADMIN' || item.userRole === 'INSTRUCTOR') && (
                                <span style={{ marginLeft: 6, fontSize: 11, background: '#e5e7eb', color: '#1d4ed8', padding: '1px 7px', borderRadius: 999 }}>
                                  {item.userRole === 'ADMIN' ? 'Quản trị viên' : 'Giảng viên'}
                                </span>
                              )}
                            </div>
                            <div style={{ fontSize: 12, color: '#64748b' }}>{fmtDate(item.createdAt)}</div>
                          </div>
                        </div>
                        {(isStaff || user?.id === item.userId) && (
                          <button type="button" onClick={() => handleDeleteAnnouncement(item.id)} style={{ background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer', fontSize: 13 }} title="Xóa">
                            <i className="fa-solid fa-trash" />
                          </button>
                        )}
                      </div>
                      <p style={{ margin: '0 0 12px', fontSize: 14.5, color: '#1e293b', lineHeight: 1.6, whiteSpace: 'pre-line' }}>
                        {item.content}
                      </p>

                      {/* Replies */}
                      {item.replies && item.replies.length > 0 && (
                        <div style={{ borderLeft: '3px solid #bae0fd', paddingLeft: 14, marginBottom: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                          {item.replies.map((rep) => (
                            <div key={rep.id} style={{ background: '#f8fafc', borderRadius: 10, padding: '8px 12px' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 3 }}>
                                <strong style={{ color: '#111111' }}>
                                  {rep.userFullName}
                                  {(rep.userRole === 'ADMIN' || rep.userRole === 'INSTRUCTOR') && (
                                    <span style={{ marginLeft: 5, fontSize: 10.5, background: '#e5e7eb', color: '#1d4ed8', padding: '1px 6px', borderRadius: 999 }}>GV</span>
                                  )}
                                </strong>
                                <span style={{ color: '#64748b', fontSize: 11.5 }}>{fmtDate(rep.createdAt)}</span>
                              </div>
                              <div style={{ fontSize: 13.5, color: '#334155', whiteSpace: 'pre-line' }}>{rep.content}</div>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Reply input */}
                      <div style={{ display: 'flex', gap: 8 }}>
                        <input
                          type="text"
                          value={replyDrafts[item.id] || ''}
                          onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))}
                          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleReplyAnnouncement(item.id); } }}
                          placeholder="Viết phản hồi..."
                          style={{ flex: 1, padding: '8px 12px', borderRadius: 999, border: '1px solid #cbd5e1', fontSize: 13 }}
                        />
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => handleReplyAnnouncement(item.id)}>
                          Gửi
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Right Sidebar: Description + Feedback */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 16, padding: 18 }}>
                  <h4 style={{ margin: '0 0 8px', color: '#111111', fontSize: 15 }}>Giới thiệu buổi học</h4>
                  <p style={{ margin: 0, fontSize: 13.5, color: '#475569', lineHeight: 1.6, whiteSpace: 'pre-line' }}>
                    {cls.description || 'Chưa có mô tả chi tiết cho buổi học này.'}
                  </p>
                </div>

                {/* Rating & Feedback */}
                <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 16, padding: 18 }}>
                  <h4 style={{ margin: '0 0 10px', color: '#111111', fontSize: 15 }}>
                    <i className="fa-solid fa-star" style={{ color: '#f59e0b', marginRight: 6 }} /> Đánh giá buổi học
                  </h4>
                  <form onSubmit={handleSubmitFeedback} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setFbRating(star)}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 18, color: star <= fbRating ? '#f59e0b' : '#cbd5e1' }}
                        >
                          <i className="fa-solid fa-star" />
                        </button>
                      ))}
                    </div>
                    <textarea
                      rows={2}
                      value={fbComment}
                      onChange={(e) => setFbComment(e.target.value)}
                      placeholder="Chia sẻ cảm nhận về buổi học..."
                      style={{ width: '100%', padding: '8px 10px', borderRadius: 10, border: '1px solid #cbd5e1', fontSize: 13, boxSizing: 'border-box' }}
                    />
                    <button type="submit" className="btn btn-primary btn-sm" disabled={savingFb}>
                      {savingFb ? 'Đang gửi...' : 'Gửi đánh giá'}
                    </button>
                  </form>
                  {feedbacks.length > 0 && (
                    <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid #f1f5f9', display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {feedbacks.slice(0, 4).map((fb) => (
                        <div key={fb.id} style={{ fontSize: 12.5, background: '#f8fafc', padding: 8, borderRadius: 8 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, color: '#111111' }}>
                            <span>{fb.userFullName}</span>
                            <span style={{ color: '#f59e0b', display: 'inline-flex', gap: 2 }}>
                              {Array.from({ length: fb.rating || 5 }).map((_, i) => (
                                <i key={i} className="fa-solid fa-star" style={{ fontSize: 11 }} />
                              ))}
                            </span>
                          </div>
                          {fb.comment && <div style={{ color: '#475569', marginTop: 3 }}>{fb.comment}</div>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: ASSIGNMENTS & GRADING */}
          {activeTab === 'assignments' && (
            <div>
              {isStaff && (
                <div style={{ marginBottom: 16 }}>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => setAssignFormOpen((v) => !v)}>
                    <i className="fa-solid fa-plus" /> {assignFormOpen ? 'Đóng biểu mẫu' : 'Giao bài tập mới'}
                  </button>
                  {assignFormOpen && (
                    <form onSubmit={handleAddAssignment} style={{ marginTop: 12, background: '#fff', border: '1px solid #bae0fd', borderRadius: 16, padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
                      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: 12 }}>
                        <div>
                          <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 4 }}>Tiêu đề bài tập *</label>
                          <input type="text" required value={assignForm.title} onChange={(e) => setAssignForm({ ...assignForm, title: e.target.value })} style={{ width: '100%', padding: '9px 12px', borderRadius: 10, border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
                        </div>
                        <div>
                          <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 4 }}>Phân loại</label>
                          <select value={assignForm.assignmentType} onChange={(e) => setAssignForm({ ...assignForm, assignmentType: e.target.value })} style={{ width: '100%', padding: '9px 12px', borderRadius: 10, border: '1px solid #cbd5e1' }}>
                            <option value="HOMEWORK">Bài tập về nhà</option>
                            <option value="PRACTICE">Thực hành tại lớp</option>
                            <option value="QUIZ">Trắc nghiệm ôn tập</option>
                          </select>
                        </div>
                        <div>
                          <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 4 }}>Điểm tối đa</label>
                          <input type="number" step="0.5" min={1} value={assignForm.maxScore} onChange={(e) => setAssignForm({ ...assignForm, maxScore: e.target.value })} style={{ width: '100%', padding: '9px 12px', borderRadius: 10, border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
                        </div>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
                        <div>
                          <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 4 }}>Hạn nộp</label>
                          <input type="datetime-local" value={assignForm.dueDate} onChange={(e) => setAssignForm({ ...assignForm, dueDate: e.target.value })} style={{ width: '100%', padding: '9px 12px', borderRadius: 10, border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
                        </div>
                        <div>
                          <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 4 }}>Gắn đề thi thử (tùy chọn)</label>
                          <select value={assignForm.examId} onChange={(e) => setAssignForm({ ...assignForm, examId: e.target.value })} style={{ width: '100%', padding: '9px 12px', borderRadius: 10, border: '1px solid #cbd5e1' }}>
                            <option value="">-- Không --</option>
                            {mockExams.map((ex) => <option key={ex.id} value={ex.id}>{ex.title}</option>)}
                          </select>
                        </div>
                        <div>
                          <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 4 }}>Tệp đề bài</label>
                          <input type="file" onChange={(e) => setAssignFile(e.target.files?.[0] || null)} style={{ width: '100%', fontSize: 13 }} />
                        </div>
                      </div>
                      <div>
                        <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 4 }}>Mô tả / Yêu cầu</label>
                        <textarea rows={3} value={assignForm.description} onChange={(e) => setAssignForm({ ...assignForm, description: e.target.value })} style={{ width: '100%', padding: '9px 12px', borderRadius: 10, border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => setAssignFormOpen(false)}>Hủy</button>
                        <button type="submit" className="btn btn-primary btn-sm" disabled={savingAssign}>{savingAssign ? 'Đang lưu...' : 'Giao bài tập'}</button>
                      </div>
                    </form>
                  )}
                </div>
              )}

              {assignments.length === 0 ? (
                <div style={{ background: '#fff', border: '1px dashed #cbd5e1', borderRadius: 16, padding: 44, textAlign: 'center', color: '#64748b' }}>
                  Chưa có bài tập nào được giao trong lớp học này.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {assignments.map((assign) => {
                    const mySub = assign.mySubmission;
                    const subs = assign.submissions || [];
                    const isExpanded = expandedAssignId === assign.id;
                    return (
                      <div key={assign.id} style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 16, padding: 20 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                          <div>
                            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
                              <span style={{ fontSize: 11.5, fontWeight: 700, background: '#e0effe', color: '#2b84d8', padding: '2px 8px', borderRadius: 6 }}>{assign.assignmentType}</span>
                              <span style={{ fontSize: 11.5, fontWeight: 700, background: '#f1f5f9', color: '#334155', padding: '2px 8px', borderRadius: 6 }}>Tối đa {assign.maxScore} điểm</span>
                              {assign.dueDate && (
                                <span style={{ fontSize: 11.5, fontWeight: 700, background: assign.isOverdue ? '#fee2e2' : '#fffbeb', color: assign.isOverdue ? '#b91c1c' : '#b45309', padding: '2px 8px', borderRadius: 6 }}>
                                  Hạn: {fmtDate(assign.dueDate)}
                                </span>
                              )}
                            </div>
                            <h3 style={{ margin: '0 0 6px', fontSize: 17, fontWeight: 800, color: '#111111' }}>{assign.title}</h3>
                            {assign.description && <p style={{ margin: '0 0 10px', fontSize: 14, color: '#475569', whiteSpace: 'pre-line' }}>{assign.description}</p>}
                            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                              {assign.attachmentUrl && (
                                <a href={assign.attachmentUrl} target="_blank" rel="noreferrer" className="btn btn-outline btn-sm" style={{ fontSize: 12.5 }}>
                                  <i className="fa-solid fa-paperclip" /> {assign.attachmentName || 'Tải đề bài'}
                                </a>
                              )}
                              {assign.examId && (
                                <Link to={`/exam/${assign.examId}`} className="btn btn-outline btn-sm" style={{ fontSize: 12.5 }}>
                                  <i className="fa-solid fa-file-signature" /> Làm bài trắc nghiệm
                                </Link>
                              )}
                            </div>
                          </div>

                          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                            {!isStaff && (
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                onClick={() => {
                                  setSubmitModalAssign(assign);
                                  setSubUrl(mySub?.submissionUrl || '');
                                  setSubNote(mySub?.note || '');
                                  setSubFile(null);
                                }}
                              >
                                <i className="fa-solid fa-upload" /> {mySub ? 'Nộp lại bài' : 'Nộp bài tập'}
                              </button>
                            )}
                            {isStaff && (
                              <>
                                <button type="button" className="btn btn-outline btn-sm" onClick={() => setExpandedAssignId(isExpanded ? null : assign.id)}>
                                  <i className="fa-solid fa-list-check" /> Chấm bài ({assign.submissionCount || 0})
                                </button>
                                <button type="button" className="btn btn-outline btn-sm" style={{ color: '#dc2626', borderColor: '#fecaca' }} onClick={() => handleDeleteAssignment(assign.id)}>
                                  <i className="fa-solid fa-trash" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>

                        {/* Student own submission status */}
                        {mySub && (
                          <div style={{ marginTop: 14, padding: 12, borderRadius: 12, background: mySub.status === 'GRADED' ? '#f0fdf4' : '#f0f7ff', border: `1px solid ${mySub.status === 'GRADED' ? '#bbf7d0' : '#bae0fd'}` }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                              <strong style={{ color: '#111111', fontSize: 13.5 }}>
                                Bài nộp của bạn ({mySub.status === 'GRADED' ? `Đã chấm: ${mySub.score}/${assign.maxScore} điểm` : 'Đã nộp - Chờ chấm'})
                              </strong>
                              <span style={{ fontSize: 12, color: '#64748b' }}>Nộp lúc: {fmtDate(mySub.submittedAt)}</span>
                            </div>
                            {mySub.submissionUrl && (
                              <div style={{ marginTop: 6 }}>
                                <a href={mySub.submissionUrl} target="_blank" rel="noreferrer" style={{ fontSize: 13, color: '#4a9dec', fontWeight: 600 }}>
                                  <i className="fa-solid fa-file" /> {mySub.fileName || mySub.submissionUrl}
                                </a>
                              </div>
                            )}
                            {mySub.note && <div style={{ marginTop: 6, fontSize: 13, color: '#334155' }}>Ghi chú: {mySub.note}</div>}
                            {mySub.feedback && <div style={{ marginTop: 6, fontSize: 13, color: '#15803d', fontWeight: 600 }}>Nhận xét của GV: {mySub.feedback}</div>}
                          </div>
                        )}

                        {/* Staff submissions grading panel */}
                        {isStaff && isExpanded && (
                          <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid #e2e8f0' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
                              <h4 style={{ margin: 0, fontSize: 14.5, color: '#111111' }}>Danh sách bài nộp ({subs.length})</h4>
                              {subs.some(isOfficeSubmission) && (
                                <button
                                  type="button"
                                  className="btn btn-outline btn-sm"
                                  disabled={autoGradingAll}
                                  onClick={() => handleAutoGradeAll(subs)}
                                  style={{
                                    borderColor: '#bae0fd',
                                    background: '#f0f7ff',
                                    color: '#1d6fb8',
                                    fontWeight: 700,
                                  }}
                                >
                                  <i className={`fa-solid ${autoGradingAll ? 'fa-spinner fa-spin' : 'fa-wand-magic-sparkles'}`} style={{ marginRight: 6 }} />
                                  {autoGradingAll ? 'Đang chấm POI + AI...' : 'Chấm tự động tất cả (POI + AI)'}
                                </button>
                              )}
                            </div>
                            {subs.length === 0 ? (
                              <div style={{ fontSize: 13, color: '#64748b' }}>Chưa có học viên nào nộp bài tập này.</div>
                            ) : (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                                {subs.map((sub) => {
                                  const draft = gradeInputs[sub.id] || { score: sub.score ?? '', feedback: sub.feedback ?? '' };
                                  const canAutoPoi = isOfficeSubmission(sub);
                                  const isAutoRunning = autoGradingId === sub.id;
                                  const report = poiReports[sub.id];
                                  return (
                                    <div key={sub.id} style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 12, padding: 14 }}>
                                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 6 }}>
                                        <div>
                                          <strong style={{ color: '#111111' }}>{sub.userFullName}</strong>
                                          <span style={{ fontSize: 12, color: '#64748b', marginLeft: 8 }}>{fmtDate(sub.submittedAt)}</span>
                                        </div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                          {sub.gradedBy && sub.status === 'GRADED' && (
                                            <span style={{ fontSize: 11.5, color: '#64748b', background: '#f1f5f9', padding: '2px 8px', borderRadius: 999 }}>
                                              {sub.gradedBy}
                                            </span>
                                          )}
                                          <span style={{ fontSize: 12, fontWeight: 700, color: sub.status === 'GRADED' ? '#15803d' : '#4a9dec' }}>
                                            {sub.status === 'GRADED' ? `Đã chấm: ${sub.score}/${assign.maxScore}` : 'Chờ chấm'}
                                          </span>
                                        </div>
                                      </div>

                                      {sub.submissionUrl && (
                                        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
                                          <a href={sub.submissionUrl} target="_blank" rel="noreferrer" style={{ fontSize: 13, color: '#1d6fb8', fontWeight: 600 }}>
                                            <i className="fa-solid fa-paperclip" style={{ marginRight: 4 }} />
                                            {sub.fileName || sub.submissionUrl}
                                          </a>
                                          {canAutoPoi && (
                                            <span style={{ fontSize: 11, fontWeight: 700, color: '#0369a1', background: '#e0f2fe', padding: '2px 8px', borderRadius: 999 }}>
                                              Hỗ trợ Apache POI + AI
                                            </span>
                                          )}
                                        </div>
                                      )}
                                      {sub.note && <div style={{ fontSize: 13, color: '#334155', marginBottom: 8 }}>Nội dung: {sub.note}</div>}

                                      {/* Grading controls: Auto (Apache POI + AI) + Manual */}
                                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                                        <input
                                          type="number"
                                          step="0.5"
                                          min={0}
                                          max={assign.maxScore}
                                          placeholder="Điểm"
                                          value={draft.score}
                                          onChange={(e) => setGradeInputs((prev) => ({ ...prev, [sub.id]: { ...draft, score: e.target.value } }))}
                                          style={{ width: 90, padding: '7px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13, background: '#fff' }}
                                        />
                                        <input
                                          type="text"
                                          placeholder="Nhận xét cho học viên..."
                                          value={draft.feedback}
                                          onChange={(e) => setGradeInputs((prev) => ({ ...prev, [sub.id]: { ...draft, feedback: e.target.value } }))}
                                          style={{ flex: '1 1 200px', padding: '7px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13, background: '#fff' }}
                                        />
                                        {canAutoPoi && (
                                          <button
                                            type="button"
                                            className="btn btn-outline btn-sm"
                                            disabled={isAutoRunning || autoGradingAll}
                                            onClick={() => handleAutoGradeSubmission(sub)}
                                            title="Bóc tách file Word/Excel/PowerPoint bằng Apache POI và kết hợp AI Gemini đối chiếu đề bài để chấm điểm"
                                            style={{
                                              borderColor: '#0284c7',
                                              color: '#0369a1',
                                              background: '#f0f9ff',
                                              fontWeight: 700,
                                              whiteSpace: 'nowrap',
                                            }}
                                          >
                                            <i className={`fa-solid ${isAutoRunning ? 'fa-spinner fa-spin' : 'fa-wand-magic-sparkles'}`} style={{ marginRight: 6 }} />
                                            {isAutoRunning ? 'Đang chấm...' : 'Chấm tự động (POI + AI)'}
                                          </button>
                                        )}
                                        <button
                                          type="button"
                                          className="btn btn-primary btn-sm"
                                          onClick={() => handleGradeSubmission(sub)}
                                          style={{ whiteSpace: 'nowrap' }}
                                        >
                                          <i className="fa-solid fa-pen-to-square" style={{ marginRight: 6 }} />
                                          Chấm thủ công
                                        </button>
                                      </div>

                                      {/* Inline Apache POI + AI analysis report */}
                                      {report && (
                                        <div
                                          style={{
                                            marginTop: 10,
                                            padding: '10px 12px',
                                            borderRadius: 10,
                                            background: report.passed ? '#f0fdf4' : '#fffbeb',
                                            border: `1px solid ${report.passed ? '#bbf7d0' : '#fde68a'}`,
                                            fontSize: 12.5,
                                            color: '#1e293b',
                                          }}
                                        >
                                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6, marginBottom: 4 }}>
                                            <div style={{ fontWeight: 700, color: report.passed ? '#15803d' : '#b45309' }}>
                                              <i className="fa-solid fa-robot" style={{ marginRight: 6 }} />
                                              Phân tích {report.aiUsed ? 'Apache POI + AI Gemini' : 'Apache POI'} ({report.fileType}) — POI sơ bộ: {report.poiScore100}/100
                                            </div>
                                            <span
                                              style={{
                                                fontSize: 11,
                                                fontWeight: 700,
                                                padding: '2px 8px',
                                                borderRadius: 999,
                                                background: report.aiUsed ? '#e0f2fe' : '#f1f5f9',
                                                color: report.aiUsed ? '#0369a1' : '#64748b',
                                              }}
                                            >
                                              {report.aiUsed ? 'AI đã đối chiếu đề bài' : 'Chế độ POI thuần (AI offline)'}
                                            </span>
                                          </div>
                                          {report.details?.map((d, idx) => (
                                            <div key={idx} style={{ color: '#334155', marginTop: 2 }}>• {d}</div>
                                          ))}
                                          {report.warnings?.map((w, idx) => (
                                            <div key={idx} style={{ color: '#b45309', marginTop: 2 }}>⚠ {w}</div>
                                          ))}
                                          {report.aiStrengths?.length > 0 && (
                                            <div style={{ marginTop: 6, color: '#15803d' }}>
                                              <strong>Điểm làm tốt (AI):</strong> {report.aiStrengths.join('; ')}
                                            </div>
                                          )}
                                          {report.aiImprovements?.length > 0 && (
                                            <div style={{ marginTop: 4, color: '#165996' }}>
                                              <strong>Cần bổ sung / sửa (AI):</strong> {report.aiImprovements.join('; ')}
                                            </div>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: MATERIALS */}
          {activeTab === 'materials' && (
            <div>
              {isStaff && (
                <div style={{ marginBottom: 16 }}>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => setMatFormOpen((v) => !v)}>
                    <i className="fa-solid fa-plus" /> {matFormOpen ? 'Đóng biểu mẫu' : 'Thêm tài liệu mới'}
                  </button>
                  {matFormOpen && (
                    <form onSubmit={handleAddMaterial} style={{ marginTop: 12, background: '#fff', border: '1px solid #bae0fd', borderRadius: 16, padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
                      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 12 }}>
                        <div>
                          <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 4 }}>Tên tài liệu</label>
                          <input type="text" value={matTitle} onChange={(e) => setMatTitle(e.target.value)} style={{ width: '100%', padding: '9px 12px', borderRadius: 10, border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
                        </div>
                        <div>
                          <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 4 }}>Loại tài liệu</label>
                          <select value={matType} onChange={(e) => setMatType(e.target.value)} style={{ width: '100%', padding: '9px 12px', borderRadius: 10, border: '1px solid #cbd5e1' }}>
                            <option value="PDF">PDF</option>
                            <option value="SLIDE">Slide</option>
                            <option value="WORD">Word</option>
                            <option value="SOURCE_CODE">Source Code / Excel</option>
                            <option value="DRIVE">Link Drive / Web</option>
                            <option value="VIDEO">Video</option>
                          </select>
                        </div>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
                        <div>
                          <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 4 }}>Tải tệp từ máy</label>
                          <input type="file" onChange={(e) => setMatFile(e.target.files?.[0] || null)} style={{ width: '100%', fontSize: 13 }} />
                        </div>
                        <div>
                          <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 4 }}>Hoặc chọn từ Kho tài liệu</label>
                          <select value={matDocId} onChange={(e) => setMatDocId(e.target.value)} style={{ width: '100%', padding: '9px 12px', borderRadius: 10, border: '1px solid #cbd5e1' }}>
                            <option value="">-- Chọn tài liệu có sẵn --</option>
                            {managedDocuments.map((d) => <option key={d.id} value={d.id}>{d.title || d.fileName}</option>)}
                          </select>
                        </div>
                        <div>
                          <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 4 }}>Hoặc dán liên kết URL</label>
                          <input type="text" value={matUrl} onChange={(e) => setMatUrl(e.target.value)} style={{ width: '100%', padding: '9px 12px', borderRadius: 10, border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
                        </div>
                      </div>
                      <div>
                        <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 4 }}>Mô tả ngắn</label>
                        <input type="text" value={matDesc} onChange={(e) => setMatDesc(e.target.value)} style={{ width: '100%', padding: '9px 12px', borderRadius: 10, border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => setMatFormOpen(false)}>Hủy</button>
                        <button type="submit" className="btn btn-primary btn-sm" disabled={savingMat}>{savingMat ? 'Đang lưu...' : 'Thêm tài liệu'}</button>
                      </div>
                    </form>
                  )}
                </div>
              )}

              {materials.length === 0 ? (
                <div style={{ background: '#fff', border: '1px dashed #cbd5e1', borderRadius: 16, padding: 44, textAlign: 'center', color: '#64748b' }}>
                  Chưa có tài liệu nào được chia sẻ trong lớp học này.
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 14 }}>
                  {materials.map((m) => (
                    <div key={m.id} style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 14, padding: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: 11.5, fontWeight: 700, background: '#f0f7ff', color: '#4a9dec', padding: '2px 8px', borderRadius: 6 }}>{m.fileType}</span>
                        <span style={{ fontSize: 12, color: '#64748b' }}>{m.formattedSize}</span>
                      </div>
                      <h4 style={{ margin: 0, fontSize: 15.5, color: '#111111' }}>{m.title}</h4>
                      {m.description && <p style={{ margin: 0, fontSize: 13, color: '#475569' }}>{m.description}</p>}
                      <div style={{ fontSize: 12, color: '#64748b', marginTop: 'auto' }}>Đăng bởi: {m.uploadedBy} · {fmtDate(m.createdAt)}</div>
                      <div style={{ display: 'flex', gap: 8, paddingTop: 8, borderTop: '1px solid #f1f5f9' }}>
                        <a href={m.fileUrl} target="_blank" rel="noreferrer" className="btn btn-primary btn-sm" style={{ flex: 1, textAlign: 'center' }}>
                          <i className="fa-solid fa-download" /> Xem / Tải về
                        </a>
                        {isStaff && (
                          <button type="button" className="btn btn-outline btn-sm" style={{ color: '#dc2626', borderColor: '#fecaca' }} onClick={() => handleDeleteMaterial(m.id)}>
                            <i className="fa-solid fa-trash" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: MEMBERS / ATTENDANCE */}
          {activeTab === 'members' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {isStaff && pendingMembers.length > 0 && (
                <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 16, padding: 20 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
                    <h3 style={{ margin: 0, fontSize: 16, color: '#92400e', display: 'flex', alignItems: 'center', gap: 8 }}>
                      <i className="fa-solid fa-user-clock" style={{ color: '#d97706' }} />
                      Yêu cầu chờ duyệt ({pendingMembers.length})
                    </h3>
                    <span style={{ fontSize: 12.5, color: '#b45309' }}>
                      Khi bấm duyệt, mã phòng sẽ tự động được gửi qua Email của học viên.
                    </span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {pendingMembers.map((pm) => (
                      <div
                        key={pm.id}
                        style={{
                          background: '#ffffff',
                          border: '1px solid #fde68a',
                          borderRadius: 12,
                          padding: '12px 14px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          flexWrap: 'wrap',
                          gap: 12,
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 700, fontSize: 14, color: '#111827' }}>
                            {pm.userFullName} <span style={{ fontWeight: 500, color: '#64748b' }}>({pm.userName})</span>
                          </div>
                          <div style={{ fontSize: 12.5, color: '#64748b', marginTop: 2 }}>
                            <i className="fa-solid fa-envelope" style={{ marginRight: 5 }} />
                            {pm.userEmail || 'Chưa có email'} · Gửi lúc {fmtDate(pm.joinedAt)}
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={approvingMemberId === pm.id}
                            onClick={() => handleApproveMember(pm)}
                            style={{ background: '#16a34a', borderColor: '#16a34a' }}
                          >
                            <i className={`fa-solid ${approvingMemberId === pm.id ? 'fa-spinner fa-spin' : 'fa-check'}`} style={{ marginRight: 6 }} />
                            {approvingMemberId === pm.id ? 'Đang duyệt...' : 'Duyệt & Gửi mã qua Email'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            style={{ color: '#dc2626', borderColor: '#fecaca' }}
                            onClick={() => handleRemoveMember(pm)}
                          >
                            <i className="fa-solid fa-xmark" style={{ marginRight: 5 }} />
                            Từ chối
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 16, padding: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
                <h3 style={{ margin: 0, fontSize: 16.5, color: '#111111' }}>
                  Danh sách thành viên &amp; Điểm danh ({members.length})
                </h3>
                {isStaff && (
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <form onSubmit={handleAddMember} style={{ display: 'flex', gap: 8 }}>
                      <input
                        type="text"
                        value={memberIdentifier}
                        onChange={(e) => setMemberIdentifier(e.target.value)}
                        placeholder="Email hoặc username học viên..."
                        style={{ padding: '7px 12px', borderRadius: 10, border: '1px solid #cbd5e1', fontSize: 13.5 }}
                      />
                      <button type="submit" className="btn btn-primary btn-sm" disabled={addingMember}>
                        <i className="fa-solid fa-user-plus" /> Thêm
                      </button>
                    </form>
                    <a href={`/classrooms/${cls.id}/attendance/export`} className="btn btn-outline btn-sm">
                      <i className="fa-solid fa-file-csv" /> Xuất CSV
                    </a>
                  </div>
                )}
              </div>

              {members.length === 0 ? (
                <div style={{ padding: 36, textAlign: 'center', color: '#64748b' }}>Chưa có học viên nào điểm danh tham gia buổi học.</div>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13.5 }}>
                    <thead>
                      <tr style={{ background: '#f0f7ff', textAlign: 'left', color: '#111111' }}>
                        <th style={{ padding: '10px 12px' }}>#</th>
                        <th style={{ padding: '10px 12px' }}>Họ và tên</th>
                        <th style={{ padding: '10px 12px' }}>Tên đăng nhập</th>
                        <th style={{ padding: '10px 12px' }}>Email</th>
                        <th style={{ padding: '10px 12px' }}>Thời gian tham gia</th>
                        {isStaff && <th style={{ padding: '10px 12px', textAlign: 'right' }}>Xóa</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {members.map((mem, idx) => (
                        <tr key={mem.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                          <td style={{ padding: '10px 12px', color: '#64748b' }}>{idx + 1}</td>
                          <td style={{ padding: '10px 12px', fontWeight: 700, color: '#111111' }}>{mem.userFullName}</td>
                          <td style={{ padding: '10px 12px', color: '#475569' }}>{mem.userName}</td>
                          <td style={{ padding: '10px 12px', color: '#475569' }}>{mem.userEmail}</td>
                          <td style={{ padding: '10px 12px', color: '#475569' }}>{fmtDate(mem.joinedAt)}</td>
                          {isStaff && (
                            <td style={{ padding: '10px 12px', textAlign: 'right' }}>
                              <button type="button" className="btn btn-outline btn-sm" style={{ color: '#dc2626', borderColor: '#fecaca' }} onClick={() => handleRemoveMember(mem)}>
                                <i className="fa-solid fa-user-minus" />
                              </button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              </div>
            </div>
          )}

          {/* TAB 5: SCHEDULE / MEET / RECORDING */}
          {activeTab === 'schedule' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 20 }}>
              <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 16, padding: 20 }}>
                <h3 style={{ margin: '0 0 14px', fontSize: 16.5, color: '#111111' }}>
                  <i className="fa-solid fa-video" style={{ color: '#4a9dec', marginRight: 8 }} /> Thông tin phòng học &amp; Lịch học
                </h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 14, color: '#334155' }}>
                  <div><strong>Nền tảng:</strong> {cls.platform === 'MS_TEAMS' ? 'Microsoft Teams' : 'Google Meet'}</div>
                  <div>
                    <strong>Đường dẫn phòng:</strong>{' '}
                    <a href={cls.meetingUrl} target="_blank" rel="noreferrer" style={{ color: '#4a9dec', wordBreak: 'break-all' }}>{cls.meetingUrl}</a>
                  </div>
                  {cls.meetingCode && <div><strong>Mã phòng / Mật khẩu:</strong> <code>{cls.meetingCode}</code></div>}
                  <div><strong>Lịch học:</strong> {cls.scheduleText || 'Theo lịch trực tuyến'}</div>
                  {cls.startTime && <div><strong>Bắt đầu:</strong> {fmtDate(cls.startTime)}</div>}
                  {cls.endTime && <div><strong>Kết thúc:</strong> {fmtDate(cls.endTime)}</div>}
                  <div><strong>Sĩ số tối đa:</strong> {cls.maxParticipants || 100} học viên</div>
                </div>
                {courseLessons.length > 0 && (
                  <div style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid #e2e8f0' }}>
                    <h4 style={{ margin: '0 0 10px', fontSize: 14.5, color: '#111111' }}>Bài giảng của khóa học liên kết</h4>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {courseLessons.slice(0, 8).map((l) => (
                        <Link key={l.id} to={`/lessons/${l.id}`} style={{ fontSize: 13.5, color: '#4a9dec', textDecoration: 'none' }}>
                          <i className="fa-regular fa-circle-play" style={{ marginRight: 6 }} /> {l.title}
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 16, padding: 20 }}>
                <h3 style={{ margin: '0 0 14px', fontSize: 16.5, color: '#111111' }}>
                  <i className="fa-solid fa-clapperboard" style={{ color: '#4a9dec', marginRight: 8 }} /> Bản ghi buổi học (Recording)
                </h3>
                {cls.recordingUrl ? (
                  <div style={{ marginBottom: 16 }}>
                    {cls.embeddedRecordingUrl ? (
                      <iframe src={cls.embeddedRecordingUrl} title="Recording" style={{ width: '100%', height: 240, borderRadius: 12, border: 'none' }} allowFullScreen />
                    ) : cls.isAudioRecording ? (
                      <audio controls src={cls.recordingUrl} style={{ width: '100%' }} />
                    ) : cls.isDirectVideoFile ? (
                      <video controls src={cls.recordingUrl} style={{ width: '100%', borderRadius: 12 }} />
                    ) : (
                      <a href={cls.recordingUrl} target="_blank" rel="noreferrer" className="btn btn-primary btn-sm">
                        <i className="fa-solid fa-play" /> Mở bản ghi buổi học
                      </a>
                    )}
                  </div>
                ) : (
                  <div style={{ padding: 24, background: '#f8fafc', borderRadius: 12, textAlign: 'center', color: '#64748b', marginBottom: 16 }}>
                    Chưa có bản ghi xem lại cho buổi học này.
                  </div>
                )}

                {isStaff && (
                  <form onSubmit={handleSaveRecording} style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingTop: 12, borderTop: '1px solid #e2e8f0' }}>
                    <label style={{ fontSize: 13, fontWeight: 700, color: '#111111' }}>Cập nhật link Video / Audio hoặc tải tệp lên</label>
                    <input
                      type="text"
                      value={recUrl}
                      onChange={(e) => setRecUrl(e.target.value)}
                      style={{ width: '100%', padding: '8px 12px', borderRadius: 10, border: '1px solid #cbd5e1', fontSize: 13.5, boxSizing: 'border-box' }}
                    />
                    <input type="file" accept="video/*,audio/*" onChange={(e) => setRecFile(e.target.files?.[0] || null)} style={{ fontSize: 13 }} />
                    <button type="submit" className="btn btn-primary btn-sm" disabled={savingRec} style={{ alignSelf: 'flex-start' }}>
                      {savingRec ? 'Đang lưu...' : 'Lưu bản ghi'}
                    </button>
                  </form>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Student Submit Assignment Modal */}
      {submitModalAssign && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }} onClick={() => setSubmitModalAssign(null)}>
          <div style={{ background: '#fff', borderRadius: 16, width: '100%', maxWidth: 480, border: '1px solid #e5e7eb', overflow: 'hidden' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ padding: '16px 20px', background: '#f0f7ff', borderBottom: '1px solid #e5e7eb', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: 16.5, color: '#111111' }}>Nộp bài tập: {submitModalAssign.title}</h3>
              <button type="button" onClick={() => setSubmitModalAssign(null)} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer' }}>&times;</button>
            </div>
            <form onSubmit={handleSubmitAssignment} style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 4 }}>Tải tệp bài làm (PDF, Word, Excel, ZIP...)</label>
                <input type="file" onChange={(e) => setSubFile(e.target.files?.[0] || null)} style={{ width: '100%', fontSize: 13 }} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 4 }}>Hoặc dán liên kết bài làm (Google Drive / GitHub)</label>
                <input type="text" value={subUrl} onChange={(e) => setSubUrl(e.target.value)} style={{ width: '100%', padding: '9px 12px', borderRadius: 10, border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 4 }}>Nội dung / Ghi chú cho giảng viên</label>
                <textarea rows={3} value={subNote} onChange={(e) => setSubNote(e.target.value)} style={{ width: '100%', padding: '9px 12px', borderRadius: 10, border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setSubmitModalAssign(null)}>Hủy</button>
                <button type="submit" className="btn btn-primary btn-sm" disabled={submittingWork}>
                  {submittingWork ? 'Đang nộp...' : 'Xác nhận nộp bài'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </MainLayout>
  );
}
