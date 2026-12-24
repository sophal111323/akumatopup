"use client";

import { SOCIAL_LINKS } from "@/lib/brand";
import { useEffect, useState } from "react";
import { KhqrHeader } from "@/components/KhqrHeader";
import { CheckCircle2, Clock3, LoaderCircle, MessageCircle, QrCode, RefreshCw } from "lucide-react";
import { abaDepositLink, isMobileBankingDevice, dollars, labels, type Deposit } from "@/lib/walletDisplay";

type Props = {
  row: Deposit | null;
  busy: boolean;
  onCreate: (amount: string) => void;
  onCheck: (id: string) => void;
};

export default function DepositPanel({ row, busy, onCreate, onCheck }: Props) {
  const [amount, setAmount] = useState("5");
  const [qr, setQr] = useState("");
  const [qrFailed, setQrFailed] = useState(false);
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    if (row?.status !== "PENDING") return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [row?.status]);

  useEffect(() => {
    setQr("");
    setQrFailed(false);
    let current = true;
    const value = row?.qrString;
    if (value) {
      import("qrcode").then((mod) => mod.default.toDataURL(value, { scale: 10, margin: 4 }))
        .then((url) => { if (current) setQr(url); }).catch(() => { if (current) setQrFailed(true); });
    }
    return () => { current = false; };
  }, [row?.qrString]);

  if (!row) {
    const valid = /^\d{1,5}(\.\d{1,2})?$/.test(amount) && Number(amount) >= 0.01 && Number(amount) <= 10000;
    return (
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (valid && !busy) onCreate(amount); }}>
        <label className="block text-sm font-bold">
          ចំនួនទឹកប្រាក់ (USD)
          <div className="mt-2 flex items-center gap-2 rounded-2xl border border-teal-200 bg-teal-50/50 px-4 focus-within:ring-2 focus-within:ring-teal-600">
            <span className="text-xl text-teal-700">$</span>
            <input required inputMode="decimal" autoComplete="off" value={amount} maxLength={8} placeholder="0.00"
              onChange={(e) => setAmount(e.target.value.replace(",", "."))}
              className="w-full min-w-0 bg-transparent py-3 text-xl font-black outline-none" />
          </div>
        </label>
        <div className="grid grid-cols-4 gap-2">
          {[1, 5, 10, 20].map((n) => (
            <button type="button" key={n} onClick={() => setAmount(String(n))} aria-pressed={Number(amount) === n}
              className={"min-h-10 rounded-xl border text-sm font-extrabold " + (Number(amount) === n
                ? "border-teal-700 bg-teal-700 text-white" : "border-teal-200 bg-white hover:bg-teal-50")}>{"$" + n}</button>
          ))}
        </div>
        {!valid && <p className="text-xs text-rose-700">សូមបញ្ចូលចំនួនពី $0.01 ដល់ $10,000 ដោយប្រើខ្ទង់ទសភាគមិនលើសពី ២។</p>}
        <p className="rounded-xl bg-amber-50 p-3 text-xs leading-6 text-amber-950">
          នេះជាការដាក់ប្រាក់ពិត។ អ្នកអាចប្រើ Wallet សម្រាប់ Free Fire ផ្សងសំណាង។ បច្ចុប្បន្នមិនអាចដកប្រាក់បានទេ។
        </p>
        <button type="submit" disabled={!valid || busy} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-teal-700 text-sm font-bold text-white disabled:opacity-50">
          <QrCode size={18} /> {busy ? "កំពុងរៀបចំ…" : "បង្កើត KHQR" + (valid ? " · $" + Number(amount).toFixed(2) : "")}
        </button>
      </form>
    );
  }

  const remaining = Math.max(0, Math.ceil((Date.parse(row.expiresAt) - now) / 1000));
  const active = row.status === "PENDING" && remaining > 0 && row.checkoutUrl;
  const link = abaDepositLink(row);
  const mobile = typeof navigator !== "undefined" && isMobileBankingDevice();
  const time = Math.floor(remaining / 60) + ":" + String(remaining % 60).padStart(2, "0");
  const paid = row.status === "PAID";
  const status = row.status === "PENDING" && !remaining ? "QR ផុតកំណត់ · សូមពិនិត្យស្ថានភាព" : labels[row.status];
  const checkButton = (
    <button type="button" disabled={busy} onClick={() => onCheck(row.id)}
      className="flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-teal-200 bg-white px-2 text-sm font-bold text-teal-800 transition hover:bg-teal-50 disabled:opacity-60">
      <RefreshCw size={15} className={busy ? "animate-spin" : ""} /> ពិនិត្យការបង់ប្រាក់
    </button>
  );

  return (
    <div>
      {active ? (
        <div className="grid items-center gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:gap-6">
          <div className="mx-auto w-full max-w-[308px] overflow-hidden rounded-[20px] bg-white shadow-[0_5px_22px_rgba(15,60,64,0.10)] ring-1 ring-slate-200">
            <KhqrHeader />
            <div className="relative px-5 pb-3 pt-3 text-slate-950">
              <span aria-hidden className="absolute right-0 top-0 border-l-[23px] border-t-[23px] border-l-transparent border-t-[#e1232d]" />
              <p className="text-sm font-extrabold leading-5">AkumaTopup</p>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-[32px] font-black leading-none tracking-tight tabular-nums">{(row.amountCents / 100).toFixed(2)}</span>
                <span className="text-sm font-extrabold text-slate-600">USD</span>
              </div>
            </div>
            {row.qrString && (
              <>
                <div aria-hidden className="relative mx-3 border-t-2 border-dashed border-slate-200">
                  <span className="absolute -left-6 -top-3 size-5 rounded-full bg-slate-50 ring-1 ring-slate-200" />
                  <span className="absolute -right-6 -top-3 size-5 rounded-full bg-slate-50 ring-1 ring-slate-200" />
                </div>
                <div className="mx-auto grid aspect-square w-full max-w-[260px] place-items-center bg-white">
                  {qr ? (
                    <a href={mobile && link ? link : active} target={mobile && link ? "_self" : "_blank"} rel="noopener noreferrer"
                      className="block size-full focus-visible:outline-2 focus-visible:outline-teal-700"
                      aria-label={mobile && link ? "បើក ABA Mobile" : "មើល QR នៅទំព័រទូទាត់"}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={qr} alt="ស្កេន KHQR ដើម្បីដាក់ប្រាក់" width={260} height={260} className="block size-full [image-rendering:pixelated]" />
                    </a>
                  ) : qrFailed ? (
                    <p className="px-6 text-center text-sm leading-6 text-slate-600">មិនអាចបង្ហាញ QR បានទេ។</p>
                  ) : (
                    <LoaderCircle className="animate-spin text-teal-700" aria-label="កំពុងរៀបចំ QR" />
                  )}
                </div>
              </>
            )}
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span role="status" className="inline-flex items-center gap-2 text-sm font-bold text-teal-950">
                <span className="size-2 rounded-full bg-amber-500 ring-4 ring-amber-50" />{status}
              </span>
              <span role="timer" aria-label="ពេលនៅសល់" className={"inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-black tabular-nums " +
                (remaining <= 60 ? "bg-red-50 text-red-700" : "bg-teal-50 text-teal-800")}>
                <Clock3 size={15} />{time}
              </span>
            </div>
            <p className="text-[13px] leading-6 text-slate-600">
              {link && !qrFailed
                ? mobile ? "បើ ABA Mobile មិនបើក សូមចុចលើ QR ឬស្កេនជាមួយកម្មវិធីធនាគារ។" : "ស្កេន QR ជាមួយកម្មវិធីធនាគារ។"
                : <a className="font-bold text-teal-700 underline" href={active} target="_blank" rel="noopener noreferrer">មើល QR នៅទំព័រទូទាត់។</a>}
              {" "}ពិនិត្យឈ្មោះអ្នកទទួល និងចំនួនប្រាក់មុនបញ្ជាក់។
            </p>
            {checkButton}
            <p className="text-center text-xs leading-5 text-slate-500">បង់ប្រាក់រួច សូមត្រឡប់មកទីនេះ។</p>
          </div>
        </div>
      ) : (
        <div className="mx-auto max-w-sm space-y-3 text-center">
          {paid && <CheckCircle2 className="mx-auto text-teal-600" size={38} />}
          <p className="text-3xl font-black">{dollars(row.amountCents)}</p>
          <p role="status" className="text-sm font-bold">{status}</p>
          {!paid && checkButton}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-slate-100 pt-3">
        <details className="min-w-0 max-w-full text-xs text-slate-600">
          <summary className="cursor-pointer py-2 font-semibold">លេខប្រតិបត្តិការ · {row.id.slice(-8)}</summary>
          <p className="select-all break-all pb-2 font-mono">{row.id}</p>
        </details>
        {!paid && <a href={SOCIAL_LINKS.telegram.href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 py-2 text-xs font-bold text-teal-700 hover:underline"><MessageCircle size={15} /> ទាក់ទងជំនួយ</a>}
      </div>
    </div>
  );
}
