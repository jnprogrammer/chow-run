// Public entry point for the auth block: optional accounts with magic-link sign-in.
// Server code only (it touches the database); client components may import types.
export {
  newSecret,
  hashSecret,
  isWellFormedSecret,
  normaliseEmail,
  safeNextPath,
  signInEmail,
  SESSION_COOKIE,
  SESSION_DAYS,
  LINK_TTL_MIN,
} from "./rules.ts";
export {
  requestMagicLink,
  verifyMagicLink,
  userForSession,
  endSession,
  updateProfile,
  deleteAccount,
  getUsers,
  purgeAuth,
  AuthError,
  DISPLAY_NAME_MAX,
  NEW_MEMBER_NAME,
  type User,
} from "./service.ts";
