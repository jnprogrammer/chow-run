"use client";

import { useEffect, useState } from "react";
import { subscribeAction } from "@/app/account-actions.ts";

function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const padded = (base64url + "=".repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

type State = "checking" | "idle" | "on" | "denied" | "unsupported" | "install" | "error";

/**
 * "Turn on alerts": asks the browser for permission and saves its push subscription.
 * With `code`, alerts for that run; signed in, also alerts for your squads.
 * Never asks for location or anything else.
 */
export function AlertsButton({ publicKey, code, label = "Turn on alerts" }: { publicKey: string; code?: string; label?: string }) {
  const [state, setState] = useState<State>("checking");

  useEffect(() => {
    const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
    if (!supported) {
      // iPhone: web push only works once Chow Run is added to the Home Screen.
      const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
      const standalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
      setState(ios && !standalone ? "install" : "unsupported");
      return;
    }
    if (Notification.permission === "denied") {
      setState("denied");
      return;
    }
    setState("idle");
  }, []);

  async function turnOn() {
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState("denied");
        return;
      }
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) }));
      const result = await subscribeAction(sub.toJSON(), code);
      setState(result.ok ? "on" : "error");
    } catch {
      setState("error");
    }
  }

  if (state === "checking" || state === "unsupported") return null;
  if (state === "install") {
    return <p className="muted small">For alerts on iPhone, add Chow Run to your Home Screen first (Share → Add to Home Screen).</p>;
  }
  if (state === "denied") return <p className="muted small">Alerts are blocked in this browser&apos;s settings.</p>;
  if (state === "on") return <p className="ok small">Alerts on ✓</p>;
  return (
    <div className="row">
      <button type="button" onClick={turnOn}>
        🔔 {label}
      </button>
      {state === "error" ? <span className="error small">Couldn&apos;t turn on alerts here. Try again later.</span> : null}
    </div>
  );
}
