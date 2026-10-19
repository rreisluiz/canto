// Comments (Slice 7): a flat list per event, for members who see it. The
// same rules as the guard trigger `comments_guard`, so the screen offers
// only what the database allows.

/** How long the author may still edit a comment. */
export const COMMENT_EDIT_MINUTES = 15;

export type CommentRef = { personId: string; createdAt: Date; deletedAt: Date | null };

/**
 * Whether I may still edit a comment: mine, not removed, and within 15
 * minutes of when it was written (exactly 15 minutes still counts).
 */
export function canEditComment(viewer: { personId: string }, comment: CommentRef, now: Date): boolean {
  return (
    comment.personId === viewer.personId &&
    comment.deletedAt === null &&
    now.getTime() - comment.createdAt.getTime() <= COMMENT_EDIT_MINUTES * 60 * 1000
  );
}

/** Whether I may remove a comment: mine (any time) or I am the admin; never twice. */
export function canDeleteComment(
  viewer: { personId: string; isAdmin: boolean },
  comment: Pick<CommentRef, "personId" | "deletedAt">,
): boolean {
  return comment.deletedAt === null && (viewer.isAdmin || comment.personId === viewer.personId);
}

/** A comment's text as saved: trimmed, 1 to 1 000 characters; null when it can't be. */
export function commentBody(text: string): string | null {
  const body = text.trim();
  return body.length >= 1 && body.length <= 1000 ? body : null;
}
