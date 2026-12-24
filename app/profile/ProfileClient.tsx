"use client";

import siteLogo from "@/public/akuma-ui.webp";
import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, BadgeCheck, ChevronRight, Eye, EyeOff, History, LogOut, Pencil, ReceiptText, Plus, Wallet, X } from "lucide-react";
import GoogleAccount from "@/components/GoogleAccount";
import { useCurrency } from "@/lib/currency";
import ProfileEditor from "./ProfileEditor";
import DepositPanel from "./DepositPanel";

import SavedSpins from "@/components/SavedSpins";
import { withOrderToken } from "@/lib/orderAccess";
import { abaDepositLink, isMobileBankingDevice, dollars, labels, type Deposit, type Snapshot } from "@/lib/walletDisplay";

export default function ProfileClient() {
  const { exchangeRate } = useCurrency();
  const [data, setData] = useState<Snapshot | null>(null);
  const [editing, setEditing] = useState(false);
  const [guest, setGuest] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<Deposit | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const panel = useRef<HTMLDivElement>(null);

  const request = useCallback(async (action?: { action: "deposit"; amount: string } | { action: "check"; id: string }) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      const res = await fetch("/api/wallet", {
        cache: "no-store",
        ...(action && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(action) }),
      });
      if (res.status === 401) {
        setGuest(true);
        setEditing(false);
        setData(null);
        setSelected(null);
        setOpen(false);
        return;
      }
      const body = await res.json();
      if (!res.ok) {
        setError(body.error === "unavailable" ? "ការដាក់ប្រាក់តាម KHQR មិនទាន់អាចប្រើបានទេ។"
          : res.status === 429 ? "សូមរង់ចាំបន្តិច រួចសាកល្បងម្ដងទៀត។"
          : "មិនអាចភ្ជាប់ទៅ Wallet បានទេ។ បើបានបង់ប្រាក់រួច សូមពិនិត្យម្តងទៀតដោយមិនបង់ស្ទួន។");
        return;
      }
      setError("");
      setGuest(false);
      setData(body);
      if (body.deposit) {
        setSelected(body.deposit);
        // Only a user-submitted deposit may launch ABA. Polls and app returns also include a deposit.
        if (action?.action === "deposit" && panel.current && !document.hidden && isMobileBankingDevice()) {
          const link = abaDepositLink(body.deposit);
          if (link) {
            try {
              window.location.assign(link);
            } catch {
              // The QR stays available if the browser blocks the app launch.
            }
          }
        }
      }
      return body as Snapshot;
    } catch {
      setError("មិនអាចភ្ជាប់បានទេ។ សូមពិនិត្យអ៊ីនធឺណិត ហើយសាកល្បងម្ដងទៀត។");
    } finally {
      setBusy(false);
      running.current = false;
    }
  }, []);

  useEffect(() => {
    const reload = () => {
      void request().then((snapshot) => {
        const pending = snapshot?.deposits.find((d) => d.status === "PENDING");
        if (pending) void request({ action: "check", id: pending.id });
      });
    };
    reload();
    const onReturn = (event: PageTransitionEvent) => { if (event.persisted) reload(); };
    window.addEventListener("pageshow", onReturn);
    return () => window.removeEventListener("pageshow", onReturn);
  }, [request]);

  useEffect(() => {
    if (editing || !open || selected?.status !== "PENDING") return;
    const check = () => {
      if (Date.now() > Date.parse(selected.expiresAt) + 30000) {
        window.clearInterval(timer);
        return;
      }
      if (!document.hidden) void request({ action: "check", id: selected.id });
    };
    const timer = window.setInterval(check, 10000);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [editing, open, selected?.id, selected?.status, selected?.expiresAt, request]);

  useEffect(() => {
    if (open && selected?.id) panel.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [open, selected?.id]);

  function show(row: Deposit | null) {
    setSelected(row);
    setError("");
    setOpen(true);
    if (!row) requestAnimationFrame(() => panel.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
    if (row?.status === "PENDING") void request({ action: "check", id: row.id });
  }

  async function logout() {
    try {
      const res = await fetch("/api/auth", { method: "DELETE" });
      if (!res.ok) throw new Error();
      window.location.replace("/");
    } catch {
      setError("មិនអាចចាកចេញបានទេ។ សូមព្យាយាមម្ដងទៀត។");
    }
  }

  if (guest) return (
    <section className="mx-auto mt-8 max-w-sm rounded-3xl bg-white p-6 text-center shadow-sm">
      <Image src={siteLogo} unoptimized width={86} height={86} alt="Akuma Topup" className="mx-auto" />
      <h1 className="my-3 text-xl font-black text-teal-950">គណនីរបស់ខ្ញុំ</h1>
      <p className="text-sm leading-6 text-teal-800">ចូលគណនីដើម្បីមើលប្រវត្តិរូប និងសមតុល្យ Wallet របស់អ្នក។</p>
      <GoogleAccount result={null} />
    </section>
  );

  if (!data) return (
    <div role="status" className="rounded-3xl bg-white p-8 text-center font-semibold text-teal-900">
      {error || "កំពុងផ្ទុកគណនី…"}
      {error && <button onClick={() => void request()} className="mt-3 block w-full font-bold underline">ព្យាយាមម្ដងទៀត</button>}
    </div>
  );

  const { user, balanceCents, deposits } = data;
  const name = user.name || user.username;
  return (
    <div className="space-y-4 text-teal-950">
      <div className="flex items-center gap-3">
        <Link href="/" aria-label="ទំព័រដើម" className="grid size-10 place-items-center rounded-2xl bg-white shadow-sm hover:bg-teal-50"><ArrowLeft size={19} /></Link>
        <h1 className="grow text-lg font-black">ប្រវត្តិរូប <span className="ml-1 text-sm font-bold text-teal-700">Profile</span></h1>
        <button onClick={logout} className="flex min-h-10 items-center gap-1.5 rounded-xl px-2 text-xs font-bold hover:bg-white"><LogOut size={16} /> ចាកចេញ</button>
      </div>

      <section className="rounded-[1.65rem] border border-white bg-white p-3 shadow-[0_10px_30px_#0f766e14] sm:p-5">
        <div className="mb-4 flex items-center gap-3 px-1 pt-1">
          <div className="relative grid size-16 shrink-0 place-items-center rounded-full bg-linear-to-br from-teal-500 to-cyan-900 text-2xl font-black text-white ring-4 ring-teal-50">
            {user.avatar
              ? <Image src={user.avatar} width={64} height={64} unoptimized alt="" className="size-full rounded-full object-cover"/>
              : name.slice(0, 1).toUpperCase()}
            <span className="absolute -bottom-0.5 -right-0.5 rounded-full bg-white p-1 shadow-sm">
              <Image src="/google-g.png" alt="Google" width={15} height={15} unoptimized />
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5"><h2 className="truncate text-xl font-black">{name}</h2><BadgeCheck className="shrink-0 fill-sky-500 text-white" size={21} aria-label="Verified" /></div>
            <p className="truncate text-sm font-bold text-teal-700">@{user.username}</p>
            <p className="break-all text-xs text-slate-600">{user.email}</p>
          </div>
          <button type="button" disabled={busy} onClick={() => setEditing(true)} aria-label="កែប្រវត្តិរូប"
            className="flex min-h-10 shrink-0 items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-3 text-xs font-bold text-teal-800 hover:bg-teal-100">
            <Pencil size={16}/><span className="hidden sm:inline">កែប្រវត្តិរូប</span>
          </button>
        </div>
        {editing && <ProfileEditor user={user} onClose={() => setEditing(false)} onSave={updated => {
          setData(prev => prev ? { ...prev, user: updated } : prev);
          setEditing(false);
        }}/>}


        <div className="relative isolate overflow-hidden rounded-[1.3rem] bg-linear-to-br from-fox-bg via-fox-surface to-fox-card p-5 text-white">
          <div aria-hidden className="absolute -right-24 -top-24 -z-10 size-72 rounded-full border-[30px] border-white/5 ring-[30px] ring-white/5" />
          <Image src={siteLogo} unoptimized alt="Akuma Topup" width={76} height={76} className="absolute right-3 top-4 w-16 sm:w-20" />
          <div className="flex items-center gap-2 text-sm font-bold text-teal-50">
            <Wallet size={18} /> សមតុល្យ Wallet
            <button type="button" aria-label={hidden ? "បង្ហាញសមតុល្យ" : "លាក់សមតុល្យ"} onClick={() => setHidden(!hidden)} className="rounded-full p-2 hover:bg-white/10">
              {hidden ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          <p className="my-1 break-all pr-12 text-[clamp(1.6rem,7vw,2.25rem)] font-black leading-tight tabular-nums">{hidden ? "••••••" : dollars(balanceCents)}</p>
          <p className="text-sm text-teal-100">{hidden ? "•••• ៛" : "≈ " + Math.round(balanceCents * exchangeRate / 100).toLocaleString("en-US") + " ៛"}</p>
          <button disabled={busy} onClick={() => show(null)} className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-linear-to-b from-amber-200 to-amber-400 px-4 text-sm font-black text-amber-950 shadow-md hover:brightness-105 disabled:opacity-70">
            <Plus size={18} strokeWidth={3} /> ដាក់ប្រាក់ · Deposit
          </button>
        </div>
      </section>

      <Link href="/history" className="group flex min-h-20 items-center gap-3 rounded-3xl bg-white px-4 py-3 shadow-sm hover:bg-teal-50 sm:px-5">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-teal-50 text-teal-700"><ReceiptText size={22}/></span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-black sm:text-base">ប្រវត្តិការបញ្ជាទិញ</span>
          <span className="text-xs font-semibold text-teal-700">Order history</span>
        </span>
        <ChevronRight size={20} className="text-teal-700 transition-transform group-hover:translate-x-1"/>
      </Link>

      {error && <p role="alert" className="rounded-2xl bg-rose-50 p-3 text-sm leading-6 text-rose-800">{error}</p>}
      {open && (
        <section ref={panel} className="scroll-mt-20 rounded-3xl bg-white p-4 shadow-[0_10px_32px_#0f766e14] sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2.5 font-black">
              {selected?.status === "PENDING" ? <span className="grid size-9 place-items-center rounded-xl bg-teal-50 text-teal-700"><Wallet size={19} /></span> : <Image src="/khqr-logo.png" width={52} height={30} alt="KHQR" unoptimized className="h-auto w-12 rounded-md" />}
              ដាក់ប្រាក់តាម KHQR
            </h2>
            <button aria-label="បិទ" onClick={() => { setOpen(false); setError(""); }} className="rounded-full bg-teal-50 p-2"><X size={16}/></button>
          </div>
          <DepositPanel key={selected?.id ?? "new"} row={selected} busy={busy} onCreate={(amount) => void request({ action: "deposit", amount })}
            onCheck={(id) => void request({ action: "check", id })} />
        </section>
      )}

      <SavedSpins />

      {!!data.spins?.length && (
        <section className="rounded-3xl bg-white p-5 shadow-sm">
          <h2 className="font-black">Free Fire ផ្សងសំណាង · Wallet</h2>
          {data.spins.map((spin) => (
            <a key={spin.orderNumber} href={withOrderToken("/games/freefire-lucky?spin=" + encodeURIComponent(spin.orderNumber), spin.token)}
              className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-teal-50 p-3 text-sm">
              <span className="min-w-0 break-all">ID {spin.playerUid}<small className="block text-teal-700">{spin.orderNumber}</small></span>
              <span className="shrink-0 font-bold">−{dollars(spin.amountCents)} · បើក →</span>
            </a>
          ))}
        </section>
      )}

      <section className="rounded-3xl bg-white p-5 shadow-sm">
        <h2 className="flex items-center gap-2 font-black"><History size={19} className="text-teal-700" /> ប្រវត្តិដាក់ប្រាក់</h2>
        {deposits.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-teal-200 bg-teal-50/60 px-4 py-7 text-center">
            <History className="mx-auto mb-2 text-teal-600" size={26} />
            <p className="text-sm font-semibold text-teal-800">មិនទាន់មានប្រតិបត្តិការដាក់ប្រាក់ទេ</p>
          </div>
        ) : (
          <ul className="mt-3 divide-y divide-teal-50">
            {deposits.map((row) => (
              <li key={row.id}>
                <button disabled={busy} onClick={() => show(row)} className="flex w-full items-center gap-2 py-3 text-left hover:bg-teal-50/50">
                  <Image src="/khqr-logo.png" alt="" width={44} height={25} unoptimized className="h-auto w-11 shrink-0 rounded-md" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-extrabold">KHQR</p>
                    <p className="text-[11px] text-slate-500">{new Date(row.createdAt).toLocaleString("en-GB", { dateStyle: "short", timeStyle: "short" })}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-black tabular-nums">{row.status === "PAID" && "+"}{dollars(row.amountCents)}</p>
                    <p className={"text-xs " + (row.status === "PAID" ? "text-teal-700" : "text-amber-800")}>{labels[row.status]}</p>
                  </div>
                  <ChevronRight size={15} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
