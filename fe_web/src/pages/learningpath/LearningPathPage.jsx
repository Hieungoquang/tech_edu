import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import MainLayout from '../../layouts/MainLayout';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';
import RoadmapOverview from '../../components/learningpath/RoadmapOverview';
import RoadmapTimeline from '../../components/learningpath/RoadmapTimeline';
import AiLearningAssistant from '../../components/learningpath/AiLearningAssistant';
import RecentActivitiesCard from '../../components/learningpath/RecentActivitiesCard';
import PathDetailModal from '../../components/learningpath/PathDetailModal';
import GoalConfigModal from '../../components/learningpath/GoalConfigModal';
import RecommendationDetailModal from '../../components/learningpath/RecommendationDetailModal';
import {
  AiAssistantSkeleton,
  RecentActivitiesSkeleton,
  RoadmapOverviewSkeleton,
  RoadmapTimelineSkeleton,
} from '../../components/learningpath/RoadmapSkeleton';
import { getItemLink } from '../../components/learningpath/learningPathUtils';
import './LearningPath.css';

export default function LearningPathPage() {
  const toast = useToast();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState('');
  const [adapting, setAdapting] = useState(false);
  const [adaptError, setAdaptError] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [respondingId, setRespondingId] = useState(null);

  const [dashboard, setDashboard] = useState(null);
  const [expandedStageIds, setExpandedStageIds] = useState({});
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [selectedRec, setSelectedRec] = useState(null);

  const [goalForm, setGoalForm] = useState({
    goalType: 'TIN_HOC_CO_BAN',
    targetSkill: '',
    currentLevel: 'BEGINNER',
    dailyStudyMinutes: 45,
    targetDate: '',
    targetDescription: '',
    changeReason: '',
  });

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await api.get('/api/learning-paths/me');
      setDashboard(res.data);
      if (res.data?.goal) {
        setGoalForm((prev) => ({
          ...prev,
          goalType: res.data.goal.goalType || 'TIN_HOC_CO_BAN',
          targetSkill: res.data.goal.targetSkill || '',
          currentLevel: res.data.goal.currentLevel || 'BEGINNER',
          dailyStudyMinutes: res.data.goal.dailyStudyMinutes || 45,
          targetDate: res.data.goal.targetDate || '',
          targetDescription: res.data.goal.targetDescription || '',
          changeReason: '',
        }));
      }
      const stages = res.data?.path?.stages || [];
      const activeStage =
        stages.find((s) => s.status === 'IN_PROGRESS') ||
        stages.find((s) => s.status === 'NOT_STARTED') ||
        stages[0];
      if (activeStage) {
        setExpandedStageIds({ [activeStage.id]: true });
      }
    } catch (err) {
      const msg = err.response?.data?.error || 'Không thể tải dữ liệu lộ trình học tập.';
      setLoadError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const path = dashboard?.path || null;
  const goal = dashboard?.goal || null;
  const analytics = dashboard?.analytics || {};
  const versions = dashboard?.versions || [];
  const recommendations = (dashboard?.recommendations || []).filter((r) => r.status === 'PENDING');
  const recentActivities = analytics?.recentActivities || [];

  const nextActionItem = useMemo(() => {
    if (!path?.stages?.length) return null;
    for (const st of path.stages) {
      const found = (st.items || []).find((i) => i.status !== 'COMPLETED' && i.status !== 'SKIPPED');
      if (found) return found;
    }
    return null;
  }, [path]);

  const handleToggleStage = (stageId) => {
    setExpandedStageIds((prev) => ({ ...prev, [stageId]: !prev[stageId] }));
  };

  const handleStartOrContinue = (item) => {
    navigate(getItemLink(item));
  };

  const handleGeneratePath = async (e) => {
    if (e) e.preventDefault();
    setGenerating(true);
    setGenError('');
    try {
      const res = await api.post('/api/learning-paths/generate', goalForm);
      setGoalModalOpen(false);
      if (res.data?.usedTemplateFallback) {
        toast.warning(res.data?.fallbackNotice || 'Đang sử dụng lộ trình mẫu.');
      } else {
        toast.success('Đã tạo lộ trình học tập cá nhân hóa bằng AI!');
      }
      await loadDashboard();
    } catch (err) {
      const msg = err.response?.data?.error || 'Tạo lộ trình thất bại. Vui lòng thử lại.';
      setGenError(msg);
      toast.error(msg);
    } finally {
      setGenerating(false);
    }
  };

  const handlePauseResume = async () => {
    if (!path || actionBusy) return;
    setActionBusy(true);
    try {
      const action = path.status === 'PAUSED' ? 'resume' : 'pause';
      await api.post(`/api/learning-paths/${path.id}/${action}`);
      toast.success(action === 'pause' ? 'Đã tạm dừng lộ trình.' : 'Đã tiếp tục lộ trình.');
      await loadDashboard();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể cập nhật trạng thái lộ trình.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleSmartAdapt = async () => {
    if (!path || adapting) return;
    setAdapting(true);
    setAdaptError('');
    try {
      const res = await api.post(`/api/learning-paths/${path.id}/adapt`, {
        triggerEvent: 'MANUAL_CHECK',
      });
      if ((res.data?.createdCount || 0) > 0) {
        toast.success(`Trợ lý AI đã tạo ${res.data.createdCount} đề xuất mới.`);
      } else {
        toast.info('Tiến độ hiện tại của bạn đang đi đúng hướng, chưa cần điều chỉnh.');
      }
      await loadDashboard();
    } catch (err) {
      const msg = err.response?.data?.error || 'Không thể phân tích điều chỉnh lộ trình.';
      setAdaptError(msg);
      toast.error(msg);
    } finally {
      setAdapting(false);
    }
  };

  const handleRespondRec = async (recId, action) => {
    setRespondingId(recId);
    try {
      const res = await api.post(`/api/learning-paths/recommendations/${recId}/respond`, { action });
      if (action === 'ACCEPT') {
        if (res.data?.appliedNewItem === false) {
          toast.info('Nội dung này đã có trong lộ trình, đã giữ nguyên tiến độ hiện tại.');
        } else {
          toast.success('Đã áp dụng đề xuất vào lộ trình.');
        }
      } else {
        toast.success('Đã bỏ qua đề xuất.');
      }
      await loadDashboard();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Không thể xử lý đề xuất.');
    } finally {
      setRespondingId(null);
    }
  };

  return (
    <MainLayout>
      <div className="lp-wrap">
        {generating && (
          <div className="lp-generating-banner" role="status">
            <i className="fa-solid fa-wand-magic-sparkles fa-spin" />
            <div>
              <strong>AI đang phân tích dữ liệu học tập và truy xuất học liệu RAG...</strong>
              <p>Quá trình này có thể mất vài giây, vui lòng không đóng trang.</p>
            </div>
          </div>
        )}

        {genError && (
          <div className="lp-card lp-error-card" role="alert">
            <i className="fa-solid fa-circle-exclamation" />
            <div>
              <strong>Không thể tạo lộ trình:</strong>
              <p>{genError}</p>
            </div>
          </div>
        )}

        {loading ? (
          <>
            <RoadmapOverviewSkeleton />
            <div className="lp-grid-2">
              <RoadmapTimelineSkeleton />
              <div className="lp-right-col">
                <AiAssistantSkeleton />
                <RecentActivitiesSkeleton />
              </div>
            </div>
          </>
        ) : loadError && !dashboard ? (
          <div className="lp-card lp-error-card lp-error-full">
            <i className="fa-solid fa-triangle-exclamation" />
            <div>
              <strong>Không thể tải trang lộ trình học tập</strong>
              <p>{loadError}</p>
            </div>
            <button type="button" className="btn btn-primary btn-sm" onClick={loadDashboard}>
              Thử lại
            </button>
          </div>
        ) : (
          <>
            <RoadmapOverview
              path={path}
              goal={goal}
              analytics={analytics}
              nextActionItem={nextActionItem}
              onStartOrContinue={handleStartOrContinue}
              onOpenGoalModal={() => setGoalModalOpen(true)}
              onPauseResume={handlePauseResume}
              onOpenDetailModal={() => setDetailModalOpen(true)}
              actionBusy={actionBusy}
            />

            {!path ? (
              <div className="lp-grid-2">
                <div className="lp-card lp-empty-roadmap">
                  <div className="lp-empty-icon-wrap">
                    <i className="fa-solid fa-compass" />
                  </div>
                  <h2>Bạn chưa có lộ trình học tập</h2>
                  <p>
                    {analytics.hasData
                      ? 'Hệ thống đã ghi nhận dữ liệu học tập của bạn. Hãy chọn mục tiêu để AI xây dựng lộ trình tối ưu.'
                      : 'Bạn là học viên mới chưa có dữ liệu kiểm tra. Bạn có thể làm bài đánh giá năng lực đầu vào hoặc chọn mục tiêu để bắt đầu lộ trình phù hợp.'}
                  </p>
                  <div className="lp-empty-actions">
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => setGoalModalOpen(true)}
                    >
                      <i className="fa-solid fa-wand-magic-sparkles" /> Thiết lập mục tiêu &amp; Tạo lộ trình
                    </button>
                    {!analytics.hasData && (
                      <Link to="/assessments" className="btn btn-outline">
                        <i className="fa-solid fa-clipboard-check" /> Làm bài đánh giá đầu vào
                      </Link>
                    )}
                  </div>
                </div>

                <div className="lp-right-col">
                  <AiLearningAssistant
                    analytics={analytics}
                    recommendations={recommendations}
                    adapting={adapting}
                    adaptError={adaptError}
                    respondingId={respondingId}
                    onUpdateRecommendations={handleSmartAdapt}
                    onRespondRecommendation={handleRespondRec}
                    onViewDetail={setSelectedRec}
                  />
                  <RecentActivitiesCard activities={recentActivities} />
                </div>
              </div>
            ) : (
              <>
                {path.isTemplateFallback && (
                  <div className="lp-fallback-banner">
                    <i className="fa-solid fa-circle-info" />
                    <div>
                      <strong>Thông báo lộ trình mẫu:</strong>{' '}
                      {path.fallbackNotice ||
                        'Đây là lộ trình mẫu chuẩn theo mục tiêu của bạn, không phải lộ trình được cá nhân hóa bằng AI.'}
                    </div>
                  </div>
                )}

                <div className="lp-grid-2">
                  <div className="lp-left-col">
                    <RoadmapTimeline
                      stages={path.stages || []}
                      expandedStageIds={expandedStageIds}
                      onToggleStage={handleToggleStage}
                      onStartItem={handleStartOrContinue}
                      error={loadError}
                      onRetry={loadDashboard}
                    />
                  </div>

                  <aside className="lp-right-col">
                    <AiLearningAssistant
                      analytics={analytics}
                      recommendations={recommendations}
                      adapting={adapting}
                      adaptError={adaptError}
                      respondingId={respondingId}
                      onUpdateRecommendations={handleSmartAdapt}
                      onRespondRecommendation={handleRespondRec}
                      onViewDetail={setSelectedRec}
                    />
                    <RecentActivitiesCard activities={recentActivities} />
                  </aside>
                </div>
              </>
            )}
          </>
        )}

        <GoalConfigModal
          open={goalModalOpen}
          onClose={() => setGoalModalOpen(false)}
          hasExistingPath={Boolean(path)}
          goalForm={goalForm}
          setGoalForm={setGoalForm}
          generating={generating}
          onSubmit={handleGeneratePath}
        />

        <PathDetailModal
          open={detailModalOpen}
          onClose={() => setDetailModalOpen(false)}
          path={path}
          versions={versions}
        />

        <RecommendationDetailModal
          rec={selectedRec}
          onClose={() => setSelectedRec(null)}
          onRespond={handleRespondRec}
          respondingId={respondingId}
        />
      </div>
    </MainLayout>
  );
}
