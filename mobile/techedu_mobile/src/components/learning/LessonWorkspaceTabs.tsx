import { FontAwesome6 } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { LessonHtmlReader } from '@/components/learning/LessonHtmlReader';
import { Card, EmptyState, PrimaryButton } from '@/components/ui/common';
import { Palette, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/hooks/use-theme';
import { loadServerUrl, mobileApi } from '@/services/api';
import type { LessonCommentItem, LessonItem, LessonNoteItem } from '@/types/api';

export type WorkspaceTabKey = 'content' | 'documents' | 'notes' | 'practice' | 'discussions';

const TABS: { key: WorkspaceTabKey; label: string; icon: string }[] = [
  { key: 'content', label: 'Nội dung', icon: 'file-lines' },
  { key: 'documents', label: 'Tài liệu', icon: 'folder-open' },
  { key: 'notes', label: 'Ghi chú cá nhân', icon: 'note-sticky' },
  { key: 'practice', label: 'Luyện tập', icon: 'laptop-code' },
  { key: 'discussions', label: 'Thảo luận', icon: 'comments' },
];

async function openServerResource(rawUrl: string) {
  const trimmed = rawUrl.trim();
  if (!trimmed) return;
  let target = trimmed;
  if (!/^https?:\/\//i.test(trimmed)) {
    const base = (await loadServerUrl()).replace(/\/+$/, '');
    target = trimmed.startsWith('/') ? `${base}${trimmed}` : `${base}/${trimmed}`;
  }
  await WebBrowser.openBrowserAsync(target);
}

export function LessonWorkspaceTabs({
  lesson,
  courseId,
}: {
  lesson: LessonItem;
  courseId: number;
}) {
  const theme = useTheme();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<WorkspaceTabKey>('content');

  // Notes state
  const [notes, setNotes] = useState<LessonNoteItem[]>([]);
  const [notesLoading, setNotesLoading] = useState(false);
  const [notesError, setNotesError] = useState<string | null>(null);
  const [newNote, setNewNote] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<number | null>(null);
  const [editingNoteText, setEditingNoteText] = useState('');

  // Discussions (Comments) state
  const [comments, setComments] = useState<LessonCommentItem[]>([]);
  const [commentsTotal, setCommentsTotal] = useState(0);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentsError, setCommentsError] = useState<string | null>(null);
  const [newComment, setNewComment] = useState('');
  const [postingComment, setPostingComment] = useState(false);
  const [replyingTo, setReplyingTo] = useState<number | null>(null);
  const [replyText, setReplyText] = useState('');

  const loadNotes = useCallback(async () => {
    setNotesLoading(true);
    setNotesError(null);
    try {
      const res = await mobileApi.getLessonNotes(lesson.id);
      setNotes(res.notes || []);
    } catch (e: unknown) {
      setNotesError(e instanceof Error ? e.message : 'Không tải được ghi chú.');
    } finally {
      setNotesLoading(false);
    }
  }, [lesson.id]);

  const loadComments = useCallback(async () => {
    setCommentsLoading(true);
    setCommentsError(null);
    try {
      const res = await mobileApi.getLessonComments(lesson.id);
      setComments(res.comments || []);
      setCommentsTotal(res.totalCount ?? (res.comments || []).length);
    } catch (e: unknown) {
      setCommentsError(e instanceof Error ? e.message : 'Không tải được thảo luận.');
    } finally {
      setCommentsLoading(false);
    }
  }, [lesson.id]);

  // Reset editing/reply state on lesson change and fetch tab data when selected
  useEffect(() => {
    setEditingNoteId(null);
    setReplyingTo(null);
    setReplyText('');
    if (activeTab === 'notes') loadNotes();
    if (activeTab === 'discussions') loadComments();
  }, [lesson.id, activeTab, loadNotes, loadComments]);

  const handleAddNote = async () => {
    if (!newNote.trim() || savingNote) return;
    setSavingNote(true);
    try {
      await mobileApi.createLessonNote(lesson.id, courseId, newNote.trim());
      setNewNote('');
      await loadNotes();
    } catch (e: unknown) {
      Alert.alert('Lỗi', e instanceof Error ? e.message : 'Không thể lưu ghi chú.');
    } finally {
      setSavingNote(false);
    }
  };

  const handleUpdateNote = async (noteId: number) => {
    if (!editingNoteText.trim()) return;
    try {
      await mobileApi.updateLessonNote(noteId, editingNoteText.trim());
      setEditingNoteId(null);
      setEditingNoteText('');
      await loadNotes();
    } catch (e: unknown) {
      Alert.alert('Lỗi', e instanceof Error ? e.message : 'Không thể cập nhật ghi chú.');
    }
  };

  const handleDeleteNote = (noteId: number) => {
    Alert.alert('Xóa ghi chú', 'Bạn có chắc muốn xóa ghi chú này?', [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: async () => {
          try {
            await mobileApi.deleteLessonNote(noteId);
            await loadNotes();
          } catch (e: unknown) {
            Alert.alert('Lỗi', e instanceof Error ? e.message : 'Không thể xóa ghi chú.');
          }
        },
      },
    ]);
  };

  const handlePostComment = async (parentId: number | null) => {
    const content = (parentId ? replyText : newComment).trim();
    if (!content || postingComment) return;
    setPostingComment(true);
    try {
      await mobileApi.postLessonComment(lesson.id, content, parentId);
      if (parentId) {
        setReplyText('');
        setReplyingTo(null);
      } else {
        setNewComment('');
      }
      await loadComments();
    } catch (e: unknown) {
      Alert.alert('Lỗi', e instanceof Error ? e.message : 'Không thể gửi bình luận.');
    } finally {
      setPostingComment(false);
    }
  };

  const handleToggleLike = async (commentId: number) => {
    try {
      await mobileApi.toggleLikeLessonComment(commentId);
      await loadComments();
    } catch {
      // ignore transient error
    }
  };

  const handleDeleteComment = (commentId: number) => {
    Alert.alert('Xóa bình luận', 'Bạn có chắc muốn xóa bình luận này?', [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: async () => {
          try {
            await mobileApi.deleteLessonComment(commentId);
            await loadComments();
          } catch (e: unknown) {
            Alert.alert('Lỗi', e instanceof Error ? e.message : 'Không thể xóa bình luận.');
          }
        },
      },
    ]);
  };

  const canDeleteComment = (c: LessonCommentItem) => {
    if (!user) return false;
    const role = (user.role || '').toUpperCase();
    if (role === 'ADMIN' || role === 'INSTRUCTOR') return true;
    return c.authorId === user.id || c.userId === user.id;
  };

  return (
    <View style={{ gap: Spacing.md }}>
      {/* Tab Bar */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.tabBar, { borderBottomColor: theme.border }]}>
        {TABS.map((tab) => {
          const active = activeTab === tab.key;
          const badgeCount = tab.key === 'discussions' && commentsTotal > 0 ? commentsTotal : null;
          return (
            <Pressable
              key={tab.key}
              onPress={() => setActiveTab(tab.key)}
              style={[
                styles.tabBtn,
                active && { borderBottomColor: Palette.primary, borderBottomWidth: 2.5 },
              ]}>
              <FontAwesome6
                name={tab.icon}
                size={13}
                color={active ? Palette.primary : theme.textMuted}
                solid
              />
              <Text
                style={[
                  styles.tabLabel,
                  { color: active ? Palette.primary : theme.textSecondary },
                  active && { fontWeight: '700' },
                ]}>
                {tab.label}
                {badgeCount !== null ? ` (${badgeCount})` : ''}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* TAB 1: NỘI DUNG */}
      {activeTab === 'content' ? (
        <View style={{ gap: Spacing.md }}>
          {lesson.videoUrl ? (
            <Card style={styles.mediaCard}>
              <View style={[styles.mediaIcon, { backgroundColor: theme.primarySoft }]}>
                <FontAwesome6 name="play" size={16} color={Palette.primary} solid />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.mediaTitle, { color: theme.ink }]}>Video bài giảng</Text>
                <Text style={[styles.mediaSub, { color: theme.textMuted }]} numberOfLines={1}>
                  {lesson.videoUrl}
                </Text>
              </View>
              <PrimaryButton
                title="Xem video"
                icon="arrow-up-right-from-square"
                onPress={() => openServerResource(lesson.videoUrl)}
                style={{ minHeight: 38, paddingHorizontal: 14 }}
              />
            </Card>
          ) : null}

          <Card style={{ padding: Spacing.lg }}>
            <LessonHtmlReader
              content={lesson.content}
              lessonTitle={lesson.title}
              chapterTitle={lesson.chapterTitle}
            />
          </Card>
        </View>
      ) : null}

      {/* TAB 2: TÀI LIỆU */}
      {activeTab === 'documents' ? (
        <View style={{ gap: Spacing.sm }}>
          {lesson.pdfUrl ? (
            <Card style={styles.mediaCard}>
              <View style={[styles.mediaIcon, { backgroundColor: '#FEE2E2' }]}>
                <FontAwesome6 name="file-pdf" size={18} color="#DC2626" solid />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.mediaTitle, { color: theme.ink }]}>Tài liệu PDF bài giảng</Text>
                <Text style={[styles.mediaSub, { color: theme.textMuted }]} numberOfLines={1}>
                  {lesson.pdfUrl}
                </Text>
              </View>
              <PrimaryButton
                title="Mở PDF"
                icon="arrow-up-right-from-square"
                onPress={() => openServerResource(lesson.pdfUrl!)}
                style={{ minHeight: 38, paddingHorizontal: 14 }}
              />
            </Card>
          ) : null}

          {lesson.practiceFileUrl ? (
            <Card style={styles.mediaCard}>
              <View style={[styles.mediaIcon, { backgroundColor: theme.primarySoft }]}>
                <FontAwesome6 name="file-arrow-down" size={17} color={Palette.primary} solid />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.mediaTitle, { color: theme.ink }]}>Tệp dữ liệu thực hành</Text>
                <Text style={[styles.mediaSub, { color: theme.textMuted }]} numberOfLines={1}>
                  {lesson.practiceFileUrl}
                </Text>
              </View>
              <PrimaryButton
                title="Tải tệp"
                icon="download"
                variant="outline"
                onPress={() => openServerResource(lesson.practiceFileUrl!)}
                style={{ minHeight: 38, paddingHorizontal: 14 }}
              />
            </Card>
          ) : null}

          {!lesson.pdfUrl && !lesson.practiceFileUrl ? (
            <EmptyState
              icon="folder-open"
              title="Chưa có tài liệu đính kèm"
              subtitle="Bài học này không có tệp PDF hoặc tài liệu tải xuống riêng."
            />
          ) : null}
        </View>
      ) : null}

      {/* TAB 3: GHI CHÚ CÁ NHÂN */}
      {activeTab === 'notes' ? (
        <Card style={{ gap: Spacing.md }}>
          <View style={{ gap: Spacing.sm }}>
            <TextInput
              value={newNote}
              onChangeText={setNewNote}
              placeholder="Viết ghi chú cá nhân cho bài học này..."
              placeholderTextColor={theme.textMuted}
              multiline
              style={[
                styles.textArea,
                {
                  color: theme.ink,
                  backgroundColor: theme.background,
                  borderColor: theme.border,
                },
              ]}
            />
            <PrimaryButton
              title={savingNote ? 'Đang lưu...' : 'Lưu ghi chú'}
              icon="floppy-disk"
              loading={savingNote}
              disabled={!newNote.trim()}
              onPress={handleAddNote}
              style={{ alignSelf: 'flex-end', minHeight: 40, paddingHorizontal: 18 }}
            />
          </View>

          {notesLoading ? (
            <ActivityIndicator size="small" color={Palette.primary} style={{ marginVertical: 16 }} />
          ) : notesError ? (
            <EmptyState
              icon="triangle-exclamation"
              title="Không tải được ghi chú"
              subtitle={notesError}
              actionLabel="Thử lại"
              onAction={loadNotes}
            />
          ) : notes.length === 0 ? (
            <EmptyState
              icon="note-sticky"
              title="Chưa có ghi chú nào"
              subtitle="Lưu lại các ý chính hoặc công thức quan trọng để ôn tập nhanh."
            />
          ) : (
            <View style={{ gap: 10 }}>
              {notes.map((n) => (
                <View
                  key={n.id}
                  style={[
                    styles.noteItem,
                    { backgroundColor: theme.surfaceSoft, borderColor: theme.border },
                  ]}>
                  <View style={styles.noteHeader}>
                    <Text style={[styles.noteDate, { color: theme.textMuted }]}>
                      {n.updatedAt || n.createdAt || 'Vừa xong'}
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 14 }}>
                      <Pressable
                        onPress={() => {
                          setEditingNoteId(n.id);
                          setEditingNoteText(n.content);
                        }}
                        hitSlop={8}>
                        <FontAwesome6 name="pen-to-square" size={14} color={Palette.primary} regular />
                      </Pressable>
                      <Pressable onPress={() => handleDeleteNote(n.id)} hitSlop={8}>
                        <FontAwesome6 name="trash-can" size={14} color={theme.danger} regular />
                      </Pressable>
                    </View>
                  </View>

                  {editingNoteId === n.id ? (
                    <View style={{ gap: 8, marginTop: 6 }}>
                      <TextInput
                        value={editingNoteText}
                        onChangeText={setEditingNoteText}
                        multiline
                        style={[
                          styles.textArea,
                          {
                            minHeight: 68,
                            color: theme.ink,
                            backgroundColor: theme.surface,
                            borderColor: theme.border,
                          },
                        ]}
                      />
                      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
                        <PrimaryButton
                          title="Hủy"
                          variant="outline"
                          onPress={() => setEditingNoteId(null)}
                          style={{ minHeight: 36, paddingHorizontal: 14 }}
                        />
                        <PrimaryButton
                          title="Lưu"
                          onPress={() => handleUpdateNote(n.id)}
                          style={{ minHeight: 36, paddingHorizontal: 14 }}
                        />
                      </View>
                    </View>
                  ) : (
                    <Text style={[styles.noteBody, { color: theme.text }]}>{n.content}</Text>
                  )}
                </View>
              ))}
            </View>
          )}
        </Card>
      ) : null}

      {/* TAB 4: LUYỆN TẬP */}
      {activeTab === 'practice' ? (
        lesson.hasQuiz || lesson.hasPractice ? (
          <Card
            style={{
              backgroundColor: theme.warningSoft,
              borderColor: Palette.primaryBorder,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
            }}>
            <View
              style={[
                styles.mediaIcon,
                { backgroundColor: theme.surface, borderWidth: 1, borderColor: Palette.primaryBorder },
              ]}>
              <FontAwesome6 name="laptop-code" size={18} color={Palette.warningDark} solid />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.mediaTitle, { color: theme.ink }]}>
                Bài kiểm tra &amp; Thực hành
              </Text>
              <Text style={{ fontSize: 13.5, color: theme.textSecondary, marginTop: 4, lineHeight: 20 }}>
                Chức năng này hiện chỉ có trên web. Vui lòng truy cập TechEdu trên trình duyệt web để làm bài kiểm tra hoặc bài tập thực hành của bài học này.
              </Text>
            </View>
          </Card>
        ) : (
          <EmptyState
            icon="laptop-code"
            title="Chưa có bài kiểm tra"
            subtitle="Bài học này chưa đính kèm bài kiểm tra hoặc bài tập thực hành."
          />
        )
      ) : null}

      {/* TAB 5: THẢO LUẬN (Giống LessonPlayerPage.jsx trên Web) */}
      {activeTab === 'discussions' ? (
        <Card style={{ gap: Spacing.md }}>
          <View style={{ gap: Spacing.sm }}>
            <TextInput
              value={newComment}
              onChangeText={setNewComment}
              placeholder="Đặt câu hỏi hoặc thảo luận về nội dung bài giảng..."
              placeholderTextColor={theme.textMuted}
              multiline
              style={[
                styles.textArea,
                {
                  color: theme.ink,
                  backgroundColor: theme.background,
                  borderColor: theme.border,
                },
              ]}
            />
            <PrimaryButton
              title={postingComment ? 'Đang gửi...' : 'Gửi câu hỏi'}
              icon="paper-plane"
              loading={postingComment}
              disabled={!newComment.trim()}
              onPress={() => handlePostComment(null)}
              style={{ alignSelf: 'flex-end', minHeight: 40, paddingHorizontal: 18 }}
            />
          </View>

          {commentsLoading ? (
            <ActivityIndicator size="small" color={Palette.primary} style={{ marginVertical: 16 }} />
          ) : commentsError ? (
            <EmptyState
              icon="triangle-exclamation"
              title="Không tải được thảo luận"
              subtitle={commentsError}
              actionLabel="Thử lại"
              onAction={loadComments}
            />
          ) : comments.length === 0 ? (
            <EmptyState
              icon="comments"
              title="Chưa có câu hỏi nào"
              subtitle="Hãy là người đầu tiên thảo luận về bài giảng này!"
            />
          ) : (
            <View style={{ gap: 12 }}>
              {comments.map((c) => (
                <View
                  key={c.id}
                  style={[
                    styles.commentCard,
                    { backgroundColor: theme.surfaceSoft, borderColor: theme.border },
                  ]}>
                  <View style={styles.commentHeader}>
                    <View style={styles.commentAuthorRow}>
                      <Text style={[styles.commentAuthor, { color: theme.ink }]}>
                        {c.authorName}
                      </Text>
                      {c.authorRole && c.authorRole !== 'STUDENT' ? (
                        <View style={styles.roleBadge}>
                          <Text style={styles.roleBadgeText}>{c.authorRole}</Text>
                        </View>
                      ) : null}
                      {c.timeAgo ? (
                        <Text style={[styles.commentTime, { color: theme.textMuted }]}>
                          {c.timeAgo}
                        </Text>
                      ) : null}
                    </View>
                    {canDeleteComment(c) ? (
                      <Pressable onPress={() => handleDeleteComment(c.id)} hitSlop={8}>
                        <Text style={{ color: theme.danger, fontSize: 12.5, fontWeight: '600' }}>
                          Xóa
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>

                  <Text style={[styles.commentBody, { color: theme.text }]}>{c.content}</Text>

                  <View style={styles.commentActions}>
                    <Pressable
                      onPress={() => handleToggleLike(c.id)}
                      style={styles.commentActionBtn}
                      hitSlop={6}>
                      <FontAwesome6
                        name="thumbs-up"
                        size={13}
                        color={c.isLiked ? Palette.primary : theme.textMuted}
                        solid={Boolean(c.isLiked)}
                        regular={!c.isLiked}
                      />
                      <Text
                        style={[
                          styles.commentActionText,
                          { color: c.isLiked ? Palette.primary : theme.textMuted },
                        ]}>
                        Thích ({c.likesCount || 0})
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={() => setReplyingTo(replyingTo === c.id ? null : c.id)}
                      style={styles.commentActionBtn}
                      hitSlop={6}>
                      <FontAwesome6 name="reply" size={13} color={theme.textMuted} solid />
                      <Text style={[styles.commentActionText, { color: theme.textMuted }]}>
                        Trả lời
                      </Text>
                    </Pressable>
                  </View>

                  {replyingTo === c.id ? (
                    <View style={styles.replyComposer}>
                      <TextInput
                        value={replyText}
                        onChangeText={setReplyText}
                        placeholder="Viết câu trả lời..."
                        placeholderTextColor={theme.textMuted}
                        style={[
                          styles.replyInput,
                          {
                            color: theme.ink,
                            backgroundColor: theme.surface,
                            borderColor: theme.border,
                          },
                        ]}
                      />
                      <PrimaryButton
                        title="Gửi"
                        loading={postingComment}
                        disabled={!replyText.trim()}
                        onPress={() => handlePostComment(c.id)}
                        style={{ minHeight: 38, paddingHorizontal: 14 }}
                      />
                    </View>
                  ) : null}

                  {Array.isArray(c.replies) && c.replies.length > 0 ? (
                    <View style={styles.repliesWrap}>
                      {c.replies.map((r) => (
                        <View
                          key={r.id}
                          style={[
                            styles.replyCard,
                            { backgroundColor: theme.surface, borderColor: theme.border },
                          ]}>
                          <View style={styles.commentHeader}>
                            <View style={styles.commentAuthorRow}>
                              <Text style={[styles.commentAuthor, { color: theme.ink, fontSize: 13 }]}>
                                {r.authorName}
                              </Text>
                              {r.timeAgo ? (
                                <Text style={[styles.commentTime, { color: theme.textMuted }]}>
                                  {r.timeAgo}
                                </Text>
                              ) : null}
                            </View>
                            {canDeleteComment(r) ? (
                              <Pressable onPress={() => handleDeleteComment(r.id)} hitSlop={8}>
                                <Text style={{ color: theme.danger, fontSize: 12, fontWeight: '600' }}>
                                  Xóa
                                </Text>
                              </Pressable>
                            ) : null}
                          </View>
                          <Text style={[styles.commentBody, { color: theme.text, fontSize: 13.5, marginBottom: 0 }]}>
                            {r.content}
                          </Text>
                        </View>
                      ))}
                    </View>
                  ) : null}
                </View>
              ))}
            </View>
          )}
        </Card>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    gap: 6,
  },
  tabBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  tabLabel: {
    fontFamily: 'Lexend',
    fontSize: 13.5,
    fontWeight: '600',
  },
  mediaCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  mediaIcon: {
    width: 42,
    height: 42,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mediaTitle: {
    fontFamily: 'Lexend',
    fontSize: 14.5,
    fontWeight: '700',
  },
  mediaSub: {
    fontFamily: 'Lexend',
    fontSize: 12.5,
    marginTop: 2,
  },
  textArea: {
    minHeight: 84,
    borderRadius: Radius.md,
    borderWidth: 1,
    padding: 12,
    fontFamily: 'Lexend',
    fontSize: 14,
    textAlignVertical: 'top',
  },
  noteItem: {
    borderRadius: Radius.md,
    borderWidth: 1,
    padding: 12,
    gap: 6,
  },
  noteHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  noteDate: {
    fontFamily: 'Lexend',
    fontSize: 11.5,
    fontWeight: '600',
  },
  noteBody: {
    fontFamily: 'Lexend',
    fontSize: 14,
    lineHeight: 21,
  },
  commentCard: {
    borderRadius: Radius.md,
    borderWidth: 1,
    padding: 14,
  },
  commentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
    gap: 8,
  },
  commentAuthorRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  commentAuthor: {
    fontFamily: 'Lexend',
    fontSize: 14,
    fontWeight: '700',
  },
  roleBadge: {
    backgroundColor: '#E0EFFE',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.full,
  },
  roleBadgeText: {
    color: '#2B84D8',
    fontFamily: 'Lexend',
    fontSize: 10.5,
    fontWeight: '700',
  },
  commentTime: {
    fontFamily: 'Lexend',
    fontSize: 12,
  },
  commentBody: {
    fontFamily: 'Lexend',
    fontSize: 14,
    lineHeight: 21,
    marginBottom: 10,
  },
  commentActions: {
    flexDirection: 'row',
    gap: 18,
  },
  commentActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  commentActionText: {
    fontFamily: 'Lexend',
    fontSize: 12.5,
    fontWeight: '600',
  },
  replyComposer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  replyInput: {
    flex: 1,
    height: 38,
    borderRadius: Radius.sm,
    borderWidth: 1,
    paddingHorizontal: 10,
    fontFamily: 'Lexend',
    fontSize: 13.5,
  },
  repliesWrap: {
    marginTop: 12,
    paddingLeft: 14,
    borderLeftWidth: 2,
    borderLeftColor: '#BAE0FD',
    gap: 8,
  },
  replyCard: {
    borderRadius: Radius.sm,
    borderWidth: 1,
    padding: 10,
  },
});
