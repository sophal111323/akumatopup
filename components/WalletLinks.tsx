"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronRight, UserRound, Wallet } from "lucide-react";

export default function WalletLinks({ onProfile }: { onProfile?: () => void }) {
  const [balance, setBalance] = useState("…");
  useEffect(() => {
    const abort = new AbortController();
    fetch("/api/wallet?summary=1", { cache: "no-store", signal: abort.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error();
        const { balanceCents } = await res.json();
        if (!abort.signal.aborted) setBalance("$" + (balanceCents / 100).toFixed(2));
      })
      .catch(() => { if (!abort.signal.aborted) setBalance("—"); });
    return () => abort.abort();
  }, []);

  return (
    <div className="mt-2 flex items-center justify-between gap-2 pl-1">
      <div className="flex min-w-0 items-center gap-2">
        <Wallet size={19} className="shrink-0 text-teal-700" aria-hidden />
        <div className="min-w-0 leading-tight">
          <p className="text-[10px] font-extrabold uppercase tracking-widest text-teal-700">Wallet</p>
          <p className="truncate text-base font-black tabular-nums text-teal-950" title={balance}>{balance}</p>
        </div>
      </div>
      <Link href="/profile" onClick={onProfile}
        className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl bg-teal-700 px-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-teal-800 active:scale-95">
        <UserRound size={15} aria-hidden /> Profile <ChevronRight size={14} aria-hidden />
      </Link>
    </div>
  );
}
