import type { MobileUser } from '@/types/api';

/**
 * Shared RBAC & Ownership-based Authorization helpers for Mobile UI.
 * Mirrors fe_web/src/utils/permissions.js and Backend SecurityConfig/WebApiHelper identically.
 *
 * Rules:
 * - ADMIN: system governance & moderation only; never edits instructor content or other users' posts/comments.
 * - INSTRUCTOR: creates & manages only their own courses, lessons, classrooms, quizzes, assessments, and coding problems.
 * - STUDENT: learns, practices, takes assessments, participates in discussions, and edits/deletes only their own posts/comments.
 */

export interface OwnedResource {
  authorId?: number | null;
  userId?: number | null;
  createdByUserId?: number | null;
  createdById?: number | null;
  instructorId?: number | null;
  createdBy?: number | null;
  canEdit?: boolean;
  canDelete?: boolean;
  canModify?: boolean;
}

export function getUserRole(user: MobileUser | null | undefined): string {
  return String(user?.role || '').toUpperCase();
}

export function isAdminUser(user: MobileUser | null | undefined): boolean {
  return getUserRole(user) === 'ADMIN';
}

export function isInstructorOnly(user: MobileUser | null | undefined): boolean {
  return getUserRole(user) === 'INSTRUCTOR';
}

export function isStudentUser(user: MobileUser | null | undefined): boolean {
  return getUserRole(user) === 'STUDENT';
}

export function isStaffUser(user: MobileUser | null | undefined): boolean {
  const role = getUserRole(user);
  return role === 'INSTRUCTOR' || role === 'ADMIN';
}

/** @deprecated Prefer isInstructorOnly or isStaffUser */
export function isInstructorUser(user: MobileUser | null | undefined): boolean {
  return isInstructorOnly(user);
}

export function canModerate(user: MobileUser | null | undefined): boolean {
  return isAdminUser(user);
}

export function resolveOwnerId(
  resource: OwnedResource | null | undefined,
  ownerFields: (keyof OwnedResource)[] = ['authorId', 'userId', 'createdByUserId', 'createdById', 'instructorId', 'createdBy']
): number | null {
  if (!resource) return null;
  for (const field of ownerFields) {
    const val = resource[field];
    if (typeof val === 'number' && !Number.isNaN(val)) {
      return val;
    }
  }
  return null;
}

export function isOwner(
  user: MobileUser | null | undefined,
  resource: OwnedResource | null | undefined,
  ownerFields?: (keyof OwnedResource)[]
): boolean {
  if (!user || user.id === undefined || user.id === null) return false;
  const ownerId = resolveOwnerId(resource, ownerFields);
  if (ownerId === null) return false;
  return Number(user.id) === ownerId;
}

/**
 * Community post Edit/Delete: strictly post author (currentUser.id === authorId).
 * ADMIN never edits another user's post.
 */
export function canEditPost(user: MobileUser | null | undefined, post: OwnedResource | null | undefined): boolean {
  if (!user || !post) return false;
  return isOwner(user, post, ['authorId', 'userId']) && post.canEdit !== false;
}

export function canDeletePost(user: MobileUser | null | undefined, post: OwnedResource | null | undefined): boolean {
  if (!user || !post) return false;
  return isOwner(user, post, ['authorId', 'userId']) && post.canDelete !== false;
}

/**
 * Comment & reply Edit/Delete: strictly comment author (currentUser.id === authorId).
 * Never grants edit permission to the parent post owner or ADMIN.
 */
export function canEditComment(user: MobileUser | null | undefined, comment: OwnedResource | null | undefined): boolean {
  if (!user || !comment) return false;
  return isOwner(user, comment, ['authorId', 'userId']) && comment.canEdit !== false;
}

export function canDeleteComment(user: MobileUser | null | undefined, comment: OwnedResource | null | undefined): boolean {
  if (!user || !comment) return false;
  return isOwner(user, comment, ['authorId', 'userId']) && comment.canDelete !== false;
}

/**
 * Instructor-managed resources: strictly owning INSTRUCTOR only.
 */
export function canModifyCourse(user: MobileUser | null | undefined, course: OwnedResource | null | undefined): boolean {
  if (!user || !course) return false;
  if (!isInstructorOnly(user)) return false;
  if (course.canEdit === true || course.canModify === true) return true;
  return isOwner(user, course, ['instructorId', 'createdById', 'userId']);
}

export function canModifyInstructorItem(user: MobileUser | null | undefined, item: OwnedResource | null | undefined): boolean {
  if (!user || !item) return false;
  if (!isInstructorOnly(user)) return false;
  if (typeof item.canModify === 'boolean') return item.canModify;
  if (typeof item.canEdit === 'boolean') return item.canEdit;
  return isOwner(user, item, ['createdByUserId', 'createdById', 'instructorId', 'userId']);
}
