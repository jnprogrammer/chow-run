// Public entry point for the runs block.
// Client components may import TYPES from here only: the actions below use the database.
export { runTitle, shortDate, canFindIt, type RunTitleInput } from "./title.ts";
export { findItUrl, platformFromUserAgent, type Platform } from "./find-it.ts";
export { newShortCode, normaliseCode, CODE_ALPHABET, CODE_LENGTH } from "./code.ts";
export {
  CUTOFF_QUICK_PICKS_MIN,
  EXTEND_BY_MIN,
  MAX_CUTOFF_MIN,
  RUN_RETENTION_DAYS,
  MAX_CREW_PER_RUN,
  effectiveStatus,
  minutesLeft,
  type RunStatus,
  type CrewRole,
} from "./rules.ts";
export { buildRunView, type RunView, type ViewItem, type ViewMember, type ViewPerson, type BoardGroup } from "./view.ts";
export { buildMoneyView, type MoneyView, type MyMoney, type MoneyRow, type PayMode } from "./money-view.ts";
export {
  createRun,
  joinRun,
  saveOrderItem,
  removeOrderItem,
  lockRun,
  extendCutoff,
  listMyRuns,
  RunError,
  RESTAURANT_MAX,
  NICKNAME_MAX,
  type Run,
  type MyRun,
  type CreateRunInput,
  type Account,
} from "./service.ts";
export {
  savePayHandle,
  setRunnerTip,
  markPrepaySent,
  confirmPrepay,
  dropUnpaidOrders,
  markPickup,
  enterReceipt,
  settleMove,
  closeRun,
  SUBSTITUTE_NOTE_MAX,
  type PickupInput,
} from "./money-service.ts";
export {
  claimRuns,
  listSquadRuns,
  squadStats,
  type SquadStats,
  applyUsual,
  saveRunAsUsual,
  hasUsualFor,
  listHistory,
  runSquadId,
  memberIdsForDevice,
  memberIdForRun,
  type SquadRun,
  type HistoryEntry,
} from "./account-service.ts";
export { getRunView } from "./view-service.ts";
export {
  nudge,
  declineMember,
  setMemberPayFirst,
  setGuestsPayFirst,
  acknowledgeWarning,
  sendAppeal,
  acceptAppeal,
} from "./conflict-service.ts";
export { warningLabel, canNudge, APPEAL_NOTE_MAX, NUDGE_EVERY_HOURS } from "./conflict-rules.ts";
export type { BoardAppeal } from "./view.ts";
export { autoLockDue, sendCutoffReminders, purgeExpiredRuns, CUTOFF_REMINDER_MIN } from "./jobs.ts";
