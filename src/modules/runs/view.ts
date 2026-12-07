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
}

export interface RunData {
  run: { shortCode: string; title: string; restaurantName: string | null; status: RunStatus; cutoffAt: Date | null };
  members: { id: string; role: CrewRole; displayName: string; avatarSeed: string; status?: "joined" | "declined" }[];
  /** Every item on the run with its owner's id. */
  items: (ViewItem & { crewMemberId: string })[];
}

export function buildRunView(data: RunData, viewerId: string | null, now: Date, platform: Platform): RunView {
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
      .map((m) => ({ ...person(m), items: itemsByMember.get(m.id) ?? [] }))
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
    myItems: me ? (itemsByMember.get(me.id) ?? []) : [],
    board,
  };
}
