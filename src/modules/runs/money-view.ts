/**
 * The money side of a run, as each person may see it. Pure: no database.
 *
 * Privacy: the runner sees everyone's payments and tips; a crew member sees only their own.
 * The runner's handles are shown to the crew so they can pay; a crew member's refund
 * handles are shown only to the runner.
 */
import {
  formatTaxPercent,
  memberMoney,
  payOptions,
  receiptTotal,
  sharesFromReceipt,
  type CostedItem,
  type MemberMoney,
  type PaymentMethod,
  type PayOption,
  type PrepayStatus,
  type Receipt,
  type SettlementStatus,
} from "../payments/index.ts";
import type { CrewRole } from "./rules.ts";

export type PayMode = "pay_first" | "pay_after";

export interface MoneyPaymentRow {
  crewMemberId: string;
  runnerTipCents: number;
  status: PrepayStatus;
  prepaidCents: number;
  method: PaymentMethod | null;
  settlementStatus: SettlementStatus;
  settlementMethod: PaymentMethod | null;
  lastNudgedAt?: Date | null;
}

export interface MoneyHandleRow {
  crewMemberId: string | null;
  method: PaymentMethod;
  handle: string;
}

export interface MoneyData {
  title: string;
  payMode: PayMode;
  estTaxBps: number;
  receipt: Receipt | null;
  /** payFirst: this person pays up front (pay-first run, or asked to on a pay-after run). Defaults to the run's mode. */
  members: { id: string; role: CrewRole; displayName: string; initials: string; avatarSeed: string; payFirst?: boolean }[];
  itemsByMember: Map<string, CostedItem[]>;
  payments: MoneyPaymentRow[];
  handles: MoneyHandleRow[];
}

export interface MyMoney extends MemberMoney {
  /** What to send right now, if anything, and the buttons for it. */
  payNowCents: number | null;
  payNowReason: "prepay" | "top_up" | null;
  payOptions: PayOption[];
  method: PaymentMethod | null;
  /** Where the runner should send a refund to you. Only you and the runner see these. */
  myHandles: { method: PaymentMethod; handle: string }[];
  /** You pay up front on this run. */
  payFirst: boolean;
  /** When the runner last sent you a reminder (ISO), if ever. */
  nudgedAt: string | null;
}

export interface MoneyRow extends MemberMoney {
  id: string;
  displayName: string;
  initials: string;
  avatarSeed: string;
  hasItems: boolean;
  method: PaymentMethod | null;
  /** Buttons for sending this person their refund (their handles + cash). */
  refundOptions: PayOption[];
  payFirst: boolean;
  /** Something is owed to the runner right now (a nudge would make sense). */
  owesNow: boolean;
  nudgedAt: string | null;
}

export interface MoneyView {
  payMode: PayMode;
  estTaxPercent: string;
  receipt: (Receipt & { totalCents: number }) | null;
  /** The runner's handles: shown to everyone on the run. */
  runnerHandles: { method: PaymentMethod; handle: string }[];
  /** Crew viewer only. */
  mine: MyMoney | null;
  /** Runner viewer only. */
  board: {
    rows: MoneyRow[];
    runnerShareCents: number | null;
    /** Pay-first orders with nothing sent yet. */
    unpaidOrders: number;
    /** Sent or confirmed so far (prepay + settled top-ups), tips included. */
    collectedCents: number;
    allSettled: boolean;
  } | null;
}

const EMPTY_PAYMENT = (crewMemberId: string): MoneyPaymentRow => ({
  crewMemberId,
  runnerTipCents: 0,
  status: "owed",
  prepaidCents: 0,
  method: null,
  settlementStatus: "open",
  settlementMethod: null,
});

export function buildMoneyView(data: MoneyData, viewerId: string | null): MoneyView {
  const runner = data.members.find((m) => m.role === "runner") ?? null;
  const viewer = data.members.find((m) => m.id === viewerId) ?? null;
  const shares = data.receipt
    ? sharesFromReceipt(Object.fromEntries(data.members.map((m) => [m.id, data.itemsByMember.get(m.id) ?? []])), data.receipt)
    : null;
  const paymentFor = (id: string) => data.payments.find((p) => p.crewMemberId === id) ?? EMPTY_PAYMENT(id);
  const handlesOf = (id: string | undefined) =>
    data.handles.filter((h) => h.crewMemberId === id).map(({ method, handle }) => ({ method, handle }));
  const runnerHandles = handlesOf(runner?.id);

  const payFirstOf = (id: string) => data.members.find((m) => m.id === id)?.payFirst ?? data.payMode === "pay_first";
  const moneyFor = (id: string): MemberMoney => {
    const p = paymentFor(id);
    return memberMoney({
      items: data.itemsByMember.get(id) ?? [],
      estTaxBps: data.estTaxBps,
      tipCents: p.runnerTipCents,
      prepayStatus: payFirstOf(id) ? p.status : "owed",
      prepaidCents: p.prepaidCents,
      shareCents: shares ? (shares[id] ?? 0) : null,
      settlementStatus: p.settlementStatus,
    });
  };

  let mine: MyMoney | null = null;
  if (viewer && viewer.role === "crew") {
    const m = moneyFor(viewer.id);
    const p = paymentFor(viewer.id);
    let payNowCents: number | null = null;
    let payNowReason: MyMoney["payNowReason"] = null;
    if (m.settlement) {
      if (m.settlement.kind === "top_up" && m.settlementStatus === "open") {
        payNowCents = m.settlement.cents;
        payNowReason = "top_up";
      }
    } else if (payFirstOf(viewer.id) && m.prepayStatus === "owed" && m.estimateCents !== null && m.estimateCents > 0) {
      payNowCents = m.estimateCents;
      payNowReason = "prepay";
    }
    mine = {
      ...m,
      payNowCents,
      payNowReason,
      payOptions: payNowCents ? payOptions(runnerHandles, payNowCents, data.title) : [],
      method: payNowReason === "top_up" ? p.settlementMethod : p.method,
      myHandles: handlesOf(viewer.id),
      payFirst: payFirstOf(viewer.id),
      nudgedAt: p.lastNudgedAt?.toISOString() ?? null,
    };
  }

  let board: MoneyView["board"] = null;
  if (viewer && viewer.role === "runner") {
    const rows: MoneyRow[] = data.members
      .filter((m) => m.role === "crew")
      .map((member) => {
        const m = moneyFor(member.id);
        const p = paymentFor(member.id);
        const refund = m.settlement?.kind === "refund" ? m.settlement.cents : 0;
        return {
          ...m,
          id: member.id,
          displayName: member.displayName,
          initials: member.initials,
          avatarSeed: member.avatarSeed,
          hasItems: (data.itemsByMember.get(member.id) ?? []).length > 0,
          method: m.settlement && m.settlement.kind !== "even" && p.settlementMethod ? p.settlementMethod : p.method,
          refundOptions: refund > 0 ? payOptions(handlesOf(member.id), refund, `Refund · ${data.title}`) : [],
          payFirst: payFirstOf(member.id),
          owesNow:
            (data.itemsByMember.get(member.id) ?? []).length > 0 &&
            (m.settlement
              ? m.settlement.kind === "top_up" && m.settlementStatus === "open"
              : payFirstOf(member.id) && m.prepayStatus === "owed"),
          nudgedAt: p.lastNudgedAt?.toISOString() ?? null,
        };
      });
    const unpaidOrders = rows.filter((r) => r.payFirst && r.hasItems && r.prepayStatus === "owed").length;
    const collectedCents = rows.reduce((sum, r) => {
      const topUp = r.settlement?.kind === "top_up" && r.settlementStatus === "settled" ? r.settlement.cents : 0;
      return sum + r.paidCents + topUp;
    }, 0);
    board = {
      rows,
      runnerShareCents: shares && runner ? (shares[runner.id] ?? 0) : null,
      unpaidOrders,
      collectedCents,
      allSettled: shares !== null && rows.every((r) => !r.hasItems || r.done),
    };
  }

  return {
    payMode: data.payMode,
    estTaxPercent: formatTaxPercent(data.estTaxBps),
    receipt: data.receipt ? { ...data.receipt, totalCents: receiptTotal(data.receipt) } : null,
    runnerHandles,
    mine,
    board,
  };
}
