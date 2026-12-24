"use client";

import Image from "next/image";
import WalletLinks from "./WalletLinks";
import { useEffect, useState } from "react";

type Customer = { name: string; email: string; avatar: string | null };
const failed = "មិនអាចភ្ជាប់គណនីបានទេ។ សូមព្យាយាមម្ដងទៀត។";

export default function GoogleAccount({ result, onProfile }: { result: string | null; onProfile?: () => void }) {
  const [user, setUser] = useState<Customer | null>(null);
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(result === "error" ? failed : "");

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/auth", { cache: "no-store", signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (!controller.signal.aborted) {
          setUser(data.user);
          if (result === "success" && !data.user) setMessage(failed);
        }
      })
      .catch(() => { if (!controller.signal.aborted) setMessage(failed); })
      .finally(() => { if (!controller.signal.aborted) setChecking(false); });
    return () => controller.abort();
  }, [result]);

  async function changeAccount() {
    setBusy(true);
    setMessage("");
    try {
      const { pathname, search, hash } = window.location;
      const res = await fetch("/api/auth", {
        method: user ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        body: user ? undefined : JSON.stringify({ returnTo: pathname + search + hash }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage(data.error === "unconfigured" ? "ការចូលតាម Google មិនទាន់បើកដំណើរការទេ។" : failed);
      } else if (user) {
        setUser(null);
        if (["/profile", "/history"].includes(window.location.pathname)) window.location.reload();
      } else if (data.url) {
        window.location.assign(data.url);
      } else {
        setMessage(failed);
      }
    } catch {
      setMessage(failed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3" aria-live="polite">
      {user ? (
        <>
          <div className="flex min-h-14 items-center gap-2 rounded-2xl border border-teal-100 bg-teal-50/60 px-2.5 py-2">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-teal-700 font-bold text-white" aria-hidden>
              {user.avatar
                ? <Image src={user.avatar} alt="" width={36} height={36} unoptimized className="size-full rounded-full object-cover" />
                : (user.name || user.email).slice(0, 1).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-extrabold text-teal-950">{user.name || "Google"}</p>
              <p className="truncate text-xs text-teal-800" title={user.email}>{user.email}</p>
            </div>
            <button type="button" disabled={busy} onClick={changeAccount}
              className="min-h-10 shrink-0 rounded-xl bg-white px-2 text-xs font-bold text-teal-800 shadow-sm ring-1 ring-teal-200 hover:bg-teal-50 disabled:opacity-60">
              ចាកចេញ
            </button>
          </div>
          <WalletLinks onProfile={onProfile} />
        </>
      ) : (
        <div className="rounded-[1.15rem] bg-linear-to-b from-pink-500 via-pink-500 to-pink-700 p-[3px] shadow-[0_5px_14px_rgba(201,178,0,0.22)] transition-transform active:scale-[0.98]">
          <button type="button" disabled={checking || busy} onClick={changeAccount}
            className="flex min-h-12 w-full items-center justify-center gap-2.5 rounded-2xl bg-black px-3 text-[14px] font-medium text-white transition-colors hover:bg-fox-bg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-700 disabled:cursor-wait">
            <Image src="/google-g.png" alt="" width={20} height={20} unoptimized className="size-5 shrink-0" />
            {busy ? "កំពុងភ្ជាប់…" : "ចូលដោយប្រើ Google"}
          </button>
        </div>
      )}
      {message && <p role="alert" className="mt-2 text-center text-xs leading-5 text-red-700">{message}</p>}
    </div>
  );
}
