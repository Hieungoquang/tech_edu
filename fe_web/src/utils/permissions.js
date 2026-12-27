/**
 * Shared RBAC & Ownership-based Authorization helpers for Web UI.
 * Mirrors backend SecurityConfig / WebApiHelper and mobile/src/utils/permissions.ts.
 *
 * Rules:
 * - ADMIN: system governance & moderation (approve/reject/hide/suspend). Does NOT edit instructor content or other users' posts/comments.
 * - INSTRUCTOR: creates & manages only their own courses, lessons, classrooms, quizzes, assessments, and coding problems.
 * - STUDENT: learns, practices, takes assessments, participates in discussions, and edits/deletes only their own posts/comments.
 */

export function getUserRole(user) {
  return String(user?.role || '').toUpperCase();
}

export function isAdminUser(user) {
  return getUserRole(user) === 'ADMIN';
}

export function isInstructorOnly(user) {
  return getUserRole(user) === 'INSTRUCTOR';
}

export function isStudentUser(user) {
  return getUserRole(user) === 'STUDENT';
}

export function isStaffUser(user) {
  const role = getUserRole(user);
  return role === 'INSTRUCTOR' || role === 'ADMIN';
}

/** @deprecated Prefer isInstructorOnly or isStaffUser */
export function isInstructorUser(user) {
  return isInstructorOnly(user);
}

export function canModerate(user) {
  return isAdminUser(user);
}

export function getDefaultDashboardPath(user) {
  const role = getUserRole(user);
  if (role === 'ADMIN') return '/admin/dashboard';
  if (role === 'INSTRUCTOR') return '/instructor/dashboard';
  return '/';
}

export function resolveOwnerId(
  resource,
  ownerFields = ['authorId', 'userId', 'createdByUserId', 'createdById', 'instructorId', 'createdBy']
) {
  if (!resource || typeof resource !== 'object') return null;
  for (const field of ownerFields) {
    const val = resource[field];
    if (val !== undefined && val !== null && val !== '' && !Number.isNaN(Number(val))) {
      return Number(val);
    }
  }
  return null;
}

export function isOwner(user, resource, ownerFields) {
  if (!user || user.id === undefined || user.id === null) return false;
  const ownerId = resolveOwnerId(resource, ownerFields);
  if (ownerId === null || Number.isNaN(ownerId)) return false;
  return Number(user.id) === ownerId;
}

/**
 * Community post Edit/Delete: strictly post author (currentUser.id === authorId).
 * ADMIN uses moderation actions (pin/hide/remove), never edits another user's post.
 */
export function canEditPost(user, post) {
  if (!user || !post) return false;
  return isOwner(user, post, ['authorId', 'userId']) && post.canEdit !== false;
}

export function canDeletePost(user, post) {
  if (!user || !post) return false;
  return isOwner(user, post, ['authorId', 'userId']) && post.canDelete !== false;
}

/**
 * Comment & reply Edit/Delete: strictly comment author (currentUser.id === authorId).
 * Never grants edit permission to the parent post owner or ADMIN.
 */
export function canEditComment(user, comment) {
  if (!user || !comment) return false;
  return isOwner(user, comment, ['authorId', 'userId']) && comment.canEdit !== false;
}

export function canDeleteComment(user, comment) {
  if (!user || !comment) return false;
  return isOwner(user, comment, ['authorId', 'userId']) && comment.canDelete !== false;
}

/**
 * Instructor-managed resources (Courses, Lessons, Classrooms, Assessments, Coding Problems).
 * Strictly owning INSTRUCTOR only; ADMIN moderates via dedicated approve/reject/hide/lock controls.
 */
export function canModifyCourse(user, course) {
  if (!user || !course) return false;
  if (isAdminUser(user)) return true;
  if (!isInstructorOnly(user)) return false;
  if (course.canEdit === true || course.canModify === true) return true;
  return isOwner(user, course, ['instructorId', 'createdById', 'userId']);
}

export function canModifyInstructorItem(user, item) {
  if (!user || !item) return false;
  if (!isInstructorOnly(user)) return false;
  if (typeof item.canModify === 'boolean') return item.canModify;
  if (typeof item.canEdit === 'boolean') return item.canEdit;
  return isOwner(user, item, ['createdByUserId', 'createdById', 'instructorId', 'userId']);
}
