"use client";

import { useEffect, useState } from "react";
import { ChevronRight, Ticket } from "lucide-react";
import { getStoredOrderToken, withOrderToken } from "@/lib/orderAccess";

export type SpinAccess = { orderNumber: string; token: string };
type SavedSpin = SpinAccess & { packageId: string; name: string; playerUid: string; spun: boolean; guest?: boolean };

const guestPrefix = "sasuke:guestSpin:";

// A guest may close the QR sheet before the bank confirms. Keep a reference only.
// The server still checks both the order token and payment status before use.
export function rememberGuestSpin(orderNumber: string) {
  try { localStorage.setItem(guestPrefix + orderNumber, String(Date.now())); } catch {}
}

async function guestSpins(signal: AbortSignal) {
  const result: SavedSpin[] = [];
  let keys: string[];
  try { keys = Object.keys(localStorage).filter(key => key.startsWith(guestPrefix)); }
  catch { return result; }
  for (const key of keys) {
    if (signal.aborted) break;
    const orderNumber = key.slice(guestPrefix.length);
    const token = getStoredOrderToken(orderNumber);
    if (!token) continue;
    try {
      const res = await fetch(withOrderToken("/api/spin/" + encodeURIComponent(orderNumber), token), {
        cache: "no-store", signal,
      });
      const row = await res.json();
      if (!res.ok) {
        if (res.status === 402 && (row.orderStatus !== "PENDING" || Date.now() - Number(localStorage.getItem(key)) > 86400000)) {
          localStorage.removeItem(key);
        }
        continue;
      }
      if (row.status === "COMPLETED") localStorage.removeItem(key);
      if (row.game.slug === "freefire-lucky" && ["PENDING", "SPUN"].includes(row.status)) {
        result.push({ orderNumber, token, packageId: row.package.id, name: row.package.name, playerUid: row.playerUid, spun: row.status === "SPUN", guest: true });
      }
    } catch { /* Keep the reference for the next visit. */ }
  }
  return result;
}

export default function SavedSpins({ onOpen, packageId, playerUid }: {
  onOpen?: (spin: SpinAccess) => void;
  packageId?: string | null;
  playerUid?: string;
}) {
  const [spins, setSpins] = useState<SavedSpin[]>([]);
  const [failed, setFailed] = useState(false);
  const inGame = Boolean(onOpen);

  useEffect(() => {
    let controller: AbortController;
    async function refresh() {
      controller?.abort();
      controller = new AbortController();
      const { signal } = controller;
      const guest = inGame ? guestSpins(signal) : [];
      let account: SavedSpin[] = [];
      let error = false;
      try {
        const response = await fetch("/api/wallet?spins=1", { cache: "no-store", signal });
        if (response.ok) account = (await response.json()).spins;
        else error = response.status !== 401;
      } catch { error = true; }
      const local = await guest;
      if (signal.aborted) return;
      setFailed(error);
      setSpins([...account, ...local.filter(row => !account.some(s => s.orderNumber === row.orderNumber))]);
    }
    void refresh();
    window.addEventListener("focus", refresh);
    return () => { controller.abort(); window.removeEventListener("focus", refresh); };
  }, [inGame]);

  useEffect(() => {
    if (!packageId || !playerUid || !onOpen) return;
    const saved = spins.find(s => !s.spun && s.packageId === packageId && s.playerUid === playerUid);
    if (saved) onOpen(saved);
  }, [spins, packageId, playerUid, onOpen]);

  if (!spins.length && !failed) return null;
  return (
    <section className="mb-5 rounded-3xl border border-teal-200 bg-white p-4 text-teal-950 shadow-sm">
      <h2 className="flex items-center gap-2 font-extrabold"><Ticket size={20} className="text-teal-700"/>កងសំណាងដែលបានរក្សាទុក</h2>
      {failed && <p role="alert" className="mt-2 text-sm text-rose-700">មិនអាចទាញយកកងដែលបានរក្សាទុក។ សូមផ្ទុកទំព័រឡើងវិញ។</p>}
      {spins.map(spin => {
        const content = (
          <>
            <span className="min-w-0 flex-1 break-words font-bold">{spin.name}
              <small className="mt-1 block font-normal text-teal-800">ID {spin.playerUid} · {spin.orderNumber}</small>
              {spin.guest && <small className="block text-teal-700">រក្សាទុកក្នុងកម្មវិធីរុករកនេះ</small>}
            </span>
            <span className="flex shrink-0 items-center gap-1 rounded-xl bg-teal-700 px-3 py-2 font-bold text-white">
              {spin.spun ? "ទទួលរង្វាន់" : "បើកកង"}<ChevronRight size={15}/>
            </span>
          </>
        );
        const style = "mt-3 flex w-full items-center gap-2 rounded-2xl bg-teal-50 p-3 text-left text-sm hover:bg-teal-100";
        return onOpen ? (
          <button key={spin.orderNumber} type="button" className={style} onClick={() => onOpen(spin)}>{content}</button>
        ) : (
          <a key={spin.orderNumber} className={style} href={withOrderToken("/games/freefire-lucky?spin=" + encodeURIComponent(spin.orderNumber), spin.token)}>{content}</a>
        );
      })}
    </section>
  );
}
