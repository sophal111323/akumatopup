"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, Gamepad2, ReceiptText, Search, X } from "lucide-react";
import GoogleAccount from "@/components/GoogleAccount";
import { withOrderToken } from "@/lib/orderAccess";

type OrderRow = {
  orderNumber: string;
  createdAt: string;
  playerUid: string;
  game: string;
  product: string;
  amountUsd: number;
  status: string;
  paymentMethod: string;
  reward?: string | null;
  canResume: boolean;
  token: string;
};
type Result = { orders: OrderRow[]; total: number; page: number; pages: number };

const filters = [
  ["all", "ទាំងអស់"], ["open", "កំពុងដំណើរការ"], ["done", "ជោគជ័យ"], ["closed", "បានបិទ"],
];
const labels: Record<string, string> = {
  PENDING: "រង់ចាំបង់ប្រាក់", PAID: "បានបង់ប្រាក់", PROCESSING: "កំពុងដំណើរការ",
  DELIVERED: "ជោគជ័យ", CANCELLED: "បានបោះបង់", EXPIRED: "ផុតកំណត់",
  FAILED: "បរាជ័យ", REFUNDED: "បានសងប្រាក់",
};
const date = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

function OrderCard({ order }: { order: OrderRow }) {
  const number = encodeURIComponent(order.orderNumber);
  const open = order.status === "PENDING";
  const tone = order.status === "DELIVERED" ? "bg-emerald-50 text-emerald-800" :
    open ? "bg-amber-50 text-amber-800" : ["PAID", "PROCESSING"].includes(order.status) ? "bg-sky-50 text-sky-800" : "bg-slate-100 text-slate-700";
  return (
    <li className="rounded-3xl border border-white bg-white p-4 shadow-[0_6px_18px_#0f766e0a] sm:p-5">
      <div className="flex items-start gap-3">
        <div className="hidden size-11 shrink-0 place-items-center rounded-2xl bg-teal-50 text-teal-700 sm:grid"><Gamepad2 /></div>
        <div className="min-w-0 flex-1">
          <h2 className="break-words text-sm font-black sm:text-base">{order.game}</h2>
          <p className="mt-1 break-words text-sm text-teal-800">{order.product}</p>
          <p className="mt-1 break-all font-mono text-xs text-slate-600">ID {order.playerUid}</p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-lg font-black tabular-nums">${order.amountUsd.toFixed(2)}</p>
          <p className="text-xs font-bold text-teal-700">{order.paymentMethod === "WALLET" ? "Wallet" : order.paymentMethod === "TOLASAINT" ? "ABA KHQR" : order.paymentMethod}</p>
        </div>
      </div>
      {order.reward && <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900">រង្វាន់ · {order.reward}</p>}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-1.5 text-xs text-slate-500">
        <span className="break-all font-mono font-semibold">#{order.orderNumber}</span>
        <time dateTime={order.createdAt}>{date.format(new Date(order.createdAt))}</time>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <span className={"rounded-full px-3 py-1.5 text-xs font-bold " + tone}>{labels[order.status] ?? order.status}</span>
        <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-teal-700">
          <a href={withOrderToken("/order?number=" + number, order.token)} className="flex min-h-9 items-center gap-1 hover:underline">
            លម្អិត <ArrowRight size={14}/>
          </a>
          {(order.canResume || open) && (
            <a href={withOrderToken(order.canResume ? "/games/freefire-lucky?spin=" + number : "/checkout/" + number, order.token)}
              className="rounded-xl bg-teal-700 px-3 py-2.5 text-white hover:bg-teal-800">
              {order.canResume ? "បើកកង" : "បន្តបង់ប្រាក់"}
            </a>
          )}
        </div>
      </div>
    </li>
  );
}

export default function HistoryClient() {
  const [filtersState, setFilters] = useState({ status: "all", q: "", page: 1 });
  const [search, setSearch] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [guest, setGuest] = useState(false);
  const [error, setError] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const { status, q, page } = filtersState;

  useEffect(() => {
    const { status, q, page } = filtersState;
    const controller = new AbortController();
    setResult(null);
    setError(false);
    const params = new URLSearchParams({ status, q, page: String(page) });
    fetch("/api/history?" + params, { signal: controller.signal, cache: "no-store" })
      .then(async res => {
        if (controller.signal.aborted) return;
        if (res.status === 401) { setGuest(true); return; }
        if (!res.ok) throw new Error();
        const body: Result = await res.json();
        if (controller.signal.aborted) return;
        setGuest(false);
        if (page > Math.max(1, body.pages)) setFilters(prev => ({ ...prev, page: 1 }));
        else setResult(body);
      })
      .catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [filtersState]);

  useEffect(() => {
    const refresh = (event: PageTransitionEvent) => {
      if (event.persisted) setFilters(prev => ({ ...prev }));
    };
    window.addEventListener("pageshow", refresh);
    return () => window.removeEventListener("pageshow", refresh);
  }, []);

  function move(next: number) {
    setFilters({ ...filtersState, page: next });
    top.current?.scrollIntoView({ block: "start" });
  }

  return (
    <div ref={top} className="scroll-mt-24 space-y-4 text-teal-950">
      <div className="flex items-center gap-3">
        <Link href="/profile" aria-label="Profile" className="grid size-10 shrink-0 place-items-center rounded-2xl bg-white shadow-sm"><ArrowLeft size={19}/></Link>
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-black">ប្រវត្តិការបញ្ជាទិញ</h1>
          <p className="text-xs font-bold text-teal-700">Order history</p>
        </div>
        {result && <span className="rounded-full bg-teal-900 px-3 py-1.5 text-sm font-bold text-white">{result.total}</span>}
      </div>
      {guest ? (
        <section className="mx-auto max-w-sm rounded-3xl bg-white p-6 text-center shadow-sm">
          <p className="text-sm">សូមចូលគណនីដើម្បីមើលការបញ្ជាទិញរបស់អ្នក។</p>
          <GoogleAccount result={null}/>
        </section>
      ) : (
        <>
          <div className="space-y-3 rounded-3xl bg-white p-3 shadow-sm sm:p-4">
            <form onSubmit={event => { event.preventDefault(); setFilters({ status, q: search.trim(), page: 1 }); }}
              className="flex items-center gap-2 rounded-2xl border border-teal-100 bg-teal-50/60 py-1 pl-3 pr-1 focus-within:ring-2 focus-within:ring-teal-600">
              <input value={search} maxLength={80} onChange={event => setSearch(event.target.value)}
                aria-label="ស្វែងរកការបញ្ជាទិញ" placeholder="លេខបញ្ជាទិញ, Player ID, ហ្គេម ឬកញ្ចប់" className="min-w-0 flex-1 bg-transparent text-sm outline-none"/>
              {(search || q) && <button type="button" aria-label="សម្អាត" onClick={() => { setSearch(""); setFilters({ status, q: "", page: 1 }); }}><X size={17}/></button>}
              <button aria-label="ស្វែងរក" className="grid size-10 shrink-0 place-items-center rounded-xl bg-teal-700 text-white"><Search size={18}/></button>
            </form>
            <div className="flex flex-wrap gap-1.5">
              {filters.map(([key, text]) => (
                <button key={key} aria-pressed={status === key} onClick={() => setFilters({ status: key, page: 1, q: search.trim() })}
                  className={"min-h-9 rounded-xl px-2.5 text-xs font-bold sm:px-4 " + (status === key ? "bg-teal-700 text-white" : "bg-teal-50 text-teal-800 hover:bg-teal-100")}>
                  {text}
                </button>
              ))}
            </div>
          </div>
          {error ? (
            <div role="alert" className="rounded-2xl bg-white p-5 text-center text-sm">
              មិនអាចផ្ទុកប្រវត្តិបានទេ។ <button onClick={() => move(page)} className="font-bold underline">ព្យាយាមម្ដងទៀត</button>
            </div>
          ) : !result ? (
            <p role="status" className="rounded-3xl bg-white p-7 text-center text-sm font-semibold">កំពុងផ្ទុកប្រវត្តិ…</p>
          ) : result.orders.length === 0 ? (
            <div className="rounded-3xl bg-white p-8 text-center text-sm">
              <ReceiptText className="mx-auto mb-3 text-teal-600" size={30}/>
              {q || status !== "all" ? "រកមិនឃើញការបញ្ជាទិញដែលត្រូវគ្នាទេ។" : "មិនទាន់មានការបញ្ជាទិញក្នុងគណនីនេះទេ។"}
            </div>
          ) : (
            <ul className="space-y-3">{result.orders.map(order => <OrderCard key={order.orderNumber} order={order}/>)}</ul>
          )}
          {result && result.pages > 1 && (
            <nav className="flex items-center justify-center gap-4 text-sm font-bold">
              <button aria-label="មុន" disabled={page === 1} onClick={() => move(page - 1)} className="rounded-xl bg-white p-3 disabled:opacity-40"><ChevronLeft size={17}/></button>
              {page} / {result.pages}
              <button aria-label="បន្ទាប់" disabled={page === result.pages} onClick={() => move(page + 1)} className="rounded-xl bg-white p-3 disabled:opacity-40"><ChevronRight size={17}/></button>
            </nav>
          )}
        </>
      )}
      <p className="text-center text-xs leading-6 text-teal-900">
        សម្រាប់ការបញ្ជាទិញដោយមិនបានចូលគណនី សូមប្រើ <Link href="/order" className="font-bold underline">តាមដានការបញ្ជាទិញ</Link>
      </p>
    </div>
  );
}
