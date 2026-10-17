// Development only: email + password for dashboard-created test users.
// Both conditions, so a wrong env var can't reopen it in production:
// `next build` replaces NODE_ENV with "production", which makes this false
// in every production build whatever NEXT_PUBLIC_ALLOW_PASSWORD_LOGIN says.
export const passwordLoginAllowed =
  process.env.NODE_ENV !== "production" &&
  process.env.NEXT_PUBLIC_ALLOW_PASSWORD_LOGIN === "true";
