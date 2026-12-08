// Public entry point for the squads block. Server code (database); client components may import types.
export { cleanSquadName, newInviteCode, normaliseInviteCode, SQUAD_NAME_MAX, SQUAD_MEMBER_MAX } from "./rules.ts";
export {
  createSquad,
  listMySquads,
  isSquadMember,
  squadRole,
  getSquad,
  squadForInvite,
  joinSquad,
  leaveSquad,
  leaveAllSquads,
  removeSquadMember,
  refreshInvite,
  mySquadIds,
  squadMemberUserIds,
  SquadError,
  type Squad,
  type MySquad,
  type SquadDetail,
} from "./service.ts";
