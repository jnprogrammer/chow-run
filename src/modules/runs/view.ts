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
import { buildMoneyView, type MoneyHandleRow, type MoneyPaymentRow, type MoneyView, type PayMode } from "./money-view.ts";
import { itemsCost, upfrontEstimate, type PickupStatus, type Receipt } from "../payments/index.ts";
import { paysFirst, warningLabel } from "./conflict-rules.ts";

export interface ViewItem {
  id: string;
  itemName: string;
  options: string | null;
  notes: string | null;
  backupChoice: string | null;
  qty: number;
  priceCents: number | null;
  /** Set by the runner at pickup (M2). Always filled in on the way out of buildRunView. */
  pickupStatus?: PickupStatus;
  substituteNote?: string | null;
  substitutePriceCents?: number | null;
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
  /** Allergies, things to avoid, swaps (account holders). Runner only. */
  preferences: { kind: "allergy" | "avoid" | "substitute"; value: string }[];
  /** Pays up front on this run (always true on pay-first runs). */
  payFirst: boolean;
  /** Joined without an account. */
  isGuest: boolean;
  /** Payment-history warning ("2 unpaid runs in the last 60 days"), until the runner lets them in. Runner only. */
  warning: string | null;
}

/** A consolidated group with ready-to-show labels ("3× #2 combo (large)"). */
export interface BoardGroup extends ItemGroup {
  label: string;
  variants: (Variant & { label: string })[];
}

export interface RunView {
  code: string;
  title: string;
  /** Free text the runner typed (or null for a nicknamed run). */
  restaurantName: string | null;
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
  /** Set when this device's person was taken off the run. */
  viewerNotice: "dropped" | "declined" | null;
  /** Payments, as this viewer may see them. */
  money: MoneyView;
  /** The squad's usual picks at this restaurant (squad runs, people on the run only). */
  menu: { itemName: string; options: string; priceCents: number | null }[];
  /** For someone the runner declined: their one appeal. */
  appeal: { status: "none" | "pending" | "accepted"; estimateCents: number | null } | null;
  /** Runner only. */
  board: { members: ViewMember[]; groups: BoardGroup[]; appeals: BoardAppeal[]; payFirstGuests: boolean } | null;
}

/** A declined person's appeal, as the runner sees it. */
export interface BoardAppeal extends ViewPerson {
  note: string | null;
  tipCents: number;
  items: ViewItem[];
  /** Items + estimated tax, before the pre-tip; null if some items have no price. */
  estimateCents: number | null;
}

export interface RunData {
  run: {
    shortCode: string;
    title: string;
    restaurantName: string | null;
    status: RunStatus;
    cutoffAt: Date | null;
    payMode?: PayMode;
    payFirstGuests?: boolean;
    estTaxBps?: number;
    receipt?: Receipt | null;
  };
  members: {
    id: string;
    role: CrewRole;
    displayName: string;
    avatarSeed: string;
    status?: "joined" | "declined" | "dropped";
    preferences?: { kind: "allergy" | "avoid" | "substitute"; value: string }[];
    payFirst?: boolean;
    isGuest?: boolean;
    /** Unpaid runs in this squad recently (from the service), and whether the runner already let them in. */
    unpaidRuns?: number;
    warningAck?: boolean;
    appeal?: { status: "pending" | "accepted"; note: string | null; tipCents: number } | null;
  }[];
  payments?: MoneyPaymentRow[];
  handles?: MoneyHandleRow[];
  menu?: { itemName: string; options: string; priceCents: number | null }[];
  /** Every item on the run with its owner's id. */
  items: (ViewItem & { crewMemberId: string })[];
}

export function buildRunView(data: RunData, viewerId: string | null, now: Date, platform: Platform): RunView {
  const members = data.members.filter((m) => !m.status || m.status === "joined");
  const memberIds = new Set(members.map((m) => m.id));
  const items = data.items.filter((i) => memberIds.has(i.crewMemberId));

  const payMode = data.run.payMode ?? "pay_first";
  const memberPaysFirst = (m: RunData["members"][number]) =>
    paysFirst({ payMode, payFirstGuests: data.run.payFirstGuests ?? false, memberPayFirst: m.payFirst ?? false, isGuest: m.isGuest ?? true });
  const toViewItem = ({ crewMemberId: _owner, ...it }: RunData["items"][number]): ViewItem => ({
    ...it,
    pickupStatus: it.pickupStatus ?? "pending",
    substituteNote: it.substituteNote ?? null,
    substitutePriceCents: it.substitutePriceCents ?? null,
  });
  const itemsOf = (id: string) => data.items.filter((i) => i.crewMemberId === id).map(toViewItem);
  const estimateOf = (list: ViewItem[]) => {
    const cost = itemsCost(list.map((i) => ({ qty: i.qty, priceCents: i.priceCents, pickupStatus: i.pickupStatus ?? "pending", substitutePriceCents: i.substitutePriceCents ?? null })));
    return list.length > 0 && !cost.missingPrices ? upfrontEstimate(cost.cents, data.run.estTaxBps ?? 800, 0) : null;
  };

  const itemsByMember = new Map<string, ViewItem[]>();
  for (const m of members) itemsByMember.set(m.id, []);
  for (const it of items) itemsByMember.get(it.crewMemberId)?.push(toViewItem(it));

  const person = (m: (typeof members)[number]): ViewPerson => ({
    id: m.id,
    role: m.role,
    displayName: m.displayName,
    initials: initials(m.displayName),
    avatarSeed: m.avatarSeed,
  });
  const me = members.find((m) => m.id === viewerId) ?? null;
  const removed = data.members.find((m) => m.id === viewerId && m.status && m.status !== "joined");
  const viewerNotice = removed ? (removed.status as "dropped" | "declined") : null;
  const isRunner = me?.role === "runner";

  let board: RunView["board"] = null;
  if (isRunner) {
    const boardMembers = members
      .map((m) => ({
        ...person(m),
        items: itemsByMember.get(m.id) ?? [],
        preferences: m.preferences ?? [],
        payFirst: memberPaysFirst(m),
        isGuest: m.isGuest ?? true,
        warning: m.role === "crew" && !m.warningAck ? warningLabel(m.unpaidRuns ?? 0) : null,
      }))
      // Runner first, then crew with orders, then crew still deciding.
      .sort((a, b) => Number(b.role === "runner") - Number(a.role === "runner") || Number(b.items.length > 0) - Number(a.items.length > 0));
    const nameOf = new Map(members.map((m) => [m.id, m.displayName]));
    const groups = consolidate(items.map((i) => ({ ...i, who: nameOf.get(i.crewMemberId) ?? "" }))).map((g) => ({
      ...g,
      label: groupLabel(g),
      variants: g.variants.map((v) => ({ ...v, label: variantLabel(g, v) })),
    }));
    const appeals: BoardAppeal[] = data.members
      .filter((m) => m.status === "declined" && m.appeal?.status === "pending")
      .map((m) => {
        const list = itemsOf(m.id);
        return { ...person(m), note: m.appeal!.note, tipCents: m.appeal!.tipCents, items: list, estimateCents: estimateOf(list) };
      });
    board = { members: boardMembers, groups, appeals, payFirstGuests: data.run.payFirstGuests ?? false };
  }

  const orderCount = countOrders([...itemsByMember.values()].map((list) => list.length));
  return {
    code: data.run.shortCode,
    title: data.run.title,
    restaurantName: data.run.restaurantName,
    status: effectiveStatus(data.run, now),
    cutoffAt: data.run.cutoffAt?.toISOString() ?? null,
    findItUrl: canFindIt(data.run.restaurantName) ? findItUrl(data.run.restaurantName!, platform) : null,
    orderCount,
    orderCountLabel: ordersLabel(orderCount),
    viewer: me ? person(me) : null,
    viewerNotice,
    menu: me ? (data.menu ?? []) : [],
    appeal:
      removed && removed.status === "declined"
        ? { status: removed.appeal?.status ?? "none", estimateCents: estimateOf(itemsOf(removed.id)) }
        : null,
    money: buildMoneyView(
      {
        title: data.run.title,
        payMode: data.run.payMode ?? "pay_first",
        estTaxBps: data.run.estTaxBps ?? 800,
        receipt: data.run.receipt ?? null,
        members: members.map((m) => ({ ...person(m), payFirst: memberPaysFirst(m) })),
        itemsByMember: new Map(
          [...itemsByMember].map(([id, list]) => [
            id,
            list.map((i) => ({
              qty: i.qty,
              priceCents: i.priceCents,
              pickupStatus: i.pickupStatus ?? "pending",
              substitutePriceCents: i.substitutePriceCents ?? null,
            })),
          ]),
        ),
        payments: data.payments ?? [],
        handles: data.handles ?? [],
      },
      me?.id ?? null,
    ),
    // A declined person still sees their own order (for their appeal); nobody else's.
    myItems: me ? (itemsByMember.get(me.id) ?? []) : removed && removed.status === "declined" ? itemsOf(removed.id) : [],
    board,
  };
}
