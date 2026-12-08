/**
 * What each person is allowed to see of a run. Pure: no database.
 *
 * Privacy rule: the runner sees everyone's orders; crew see the run, the order
 * count and THEIR OWN orders only.
 */
import { consolidate, countOrders, groupLabel, ordersLabel, variantLabel, type ItemGroup, type Variant } from "../orders/index.ts";
// Direct file import (not the index) because the avatars index also exports a .tsx
// component, which Node's test runner can't load. initials.ts is pure.
import { initials } from "../avatars/initials.ts";
import { canFindIt } from "./title.ts";
import { findItUrl, type Platform } from "./find-it.ts";
import { effectiveStatus, type CrewRole, type RunStatus } from "./rules.ts";

export interface ViewItem {
  id: string;
  itemName: string;
  options: string | null;
  notes: string | null;
  backupChoice: string | null;
  qty: number;
  priceCents: number | null;
}

export interface ViewPerson {
  id: string;
  role: CrewRole;
  displayName: string;
  initials: string;
  avatarSeed: string;
}

export interface ViewMember extends ViewPerson {
  items: ViewItem[];
  /** Allergies, avoids and swaps from the person's account: "Allergy: peanuts". Runner only. */
  preferences: string[];
}

/** A saved order, as shown to its owner. */
export interface ViewUsual {
  restaurantName: string;
  items: Omit<ViewItem, "id">[];
}

/** A consolidated group with ready-to-show labels ("3× #2 combo (large)"). */
export interface BoardGroup extends ItemGroup {
  label: string;
  variants: (Variant & { label: string })[];
}

export interface RunView {
  code: string;
  title: string;
  status: RunStatus;
  /** ISO time, so the browser can count down. */
  cutoffAt: string | null;
  /** Link to the phone's maps app, or null when the run has no restaurant name. */
  findItUrl: string | null;
  orderCount: number;
  /** "3 orders": we count orders, never people. */
  orderCountLabel: string;
  viewer: ViewPerson | null;
  myItems: ViewItem[];
  /** Runner only. */
  board: { members: ViewMember[]; groups: BoardGroup[] } | null;
  /** The viewer's own account, when signed in. */
  account: { displayName: string; avatarSeed: string } | null;
  /** The viewer's usual for this restaurant, if they've saved one. */
  usual: ViewUsual | null;
  /** Signed in, on the run, with items, and the run has a name to save under. */
  canSaveUsual: boolean;
}

/** Things about the viewer that come from their account, not from the run. */
export interface ViewerExtras {
  account: { displayName: string; avatarSeed: string } | null;
  usual: ViewUsual | null;
}

export interface RunData {
  run: {
    shortCode: string;
    title: string;
    restaurantName: string | null;
    nickname?: string | null;
    status: RunStatus;
    cutoffAt: Date | null;
  };
  members: { id: string; role: CrewRole; displayName: string; avatarSeed: string; status?: "joined" | "declined" }[];
  /** Every item on the run with its owner's id. */
  items: (ViewItem & { crewMemberId: string })[];
  /** Preference labels by crew member id. Only passed in when the viewer is the runner. */
  preferences?: Map<string, string[]>;
}

const NO_EXTRAS: ViewerExtras = { account: null, usual: null };

export function buildRunView(
  data: RunData,
  viewerId: string | null,
  now: Date,
  platform: Platform,
  extras: ViewerExtras = NO_EXTRAS,
): RunView {
  const members = data.members.filter((m) => m.status !== "declined");
  const memberIds = new Set(members.map((m) => m.id));
  const items = data.items.filter((i) => memberIds.has(i.crewMemberId));

  const itemsByMember = new Map<string, ViewItem[]>();
  for (const m of members) itemsByMember.set(m.id, []);
  for (const { crewMemberId, ...it } of items) itemsByMember.get(crewMemberId)?.push(it);

  const person = (m: (typeof members)[number]): ViewPerson => ({
    id: m.id,
    role: m.role,
    displayName: m.displayName,
    initials: initials(m.displayName),
    avatarSeed: m.avatarSeed,
  });
  const me = members.find((m) => m.id === viewerId) ?? null;
  const isRunner = me?.role === "runner";

  let board: RunView["board"] = null;
  if (isRunner) {
    const boardMembers = members
      .map((m) => ({ ...person(m), items: itemsByMember.get(m.id) ?? [], preferences: data.preferences?.get(m.id) ?? [] }))
      // Runner first, then crew with orders, then crew still deciding.
      .sort((a, b) => Number(b.role === "runner") - Number(a.role === "runner") || Number(b.items.length > 0) - Number(a.items.length > 0));
    const nameOf = new Map(members.map((m) => [m.id, m.displayName]));
    const groups = consolidate(items.map((i) => ({ ...i, who: nameOf.get(i.crewMemberId) ?? "" }))).map((g) => ({
      ...g,
      label: groupLabel(g),
      variants: g.variants.map((v) => ({ ...v, label: variantLabel(g, v) })),
    }));
    board = { members: boardMembers, groups };
  }

  const myItems = me ? (itemsByMember.get(me.id) ?? []) : [];
  const orderCount = countOrders([...itemsByMember.values()].map((list) => list.length));
  return {
    code: data.run.shortCode,
    title: data.run.title,
    status: effectiveStatus(data.run, now),
    cutoffAt: data.run.cutoffAt?.toISOString() ?? null,
    findItUrl: canFindIt(data.run.restaurantName) ? findItUrl(data.run.restaurantName!, platform) : null,
    orderCount,
    orderCountLabel: ordersLabel(orderCount),
    viewer: me ? person(me) : null,
    myItems,
    board,
    account: extras.account,
    usual: extras.usual,
    canSaveUsual: Boolean(extras.account && me && myItems.length > 0 && (data.run.restaurantName || data.run.nickname)),
  };
}
