"use client";

import { ChevronDown, LockKeyhole, Sparkles } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef } from "react";
import styles from "./SpinPreview.module.css";

export type Prize = { id: string; label: string; icon?: string | null; probability: number };
const colors = [
  ["#94ebff", "#47b9fc"], ["#fff39a", "#ffc044"], ["#9ff9d5", "#42d6aa"],
  ["#e7cfff", "#bb9aff"], ["#ffc6af", "#ff908d"], ["#bafffa", "#58d6dd"],
];

type Props<T extends Prize> = {
  slots: T[];
  targetIndex?: number | null;
  isSpinning?: boolean;
  onSpinEnd?: (slot: T) => void;
  onSpinStart?: () => void;
  disabled?: boolean;
};

export function PrizeWheel<T extends Prize>({ slots, targetIndex, isSpinning = false, onSpinEnd, onSpinStart, disabled }: Props<T>) {
  const id = useId().replace(/[^a-z0-9_-]/gi, "");
  const disc = useRef<SVGGElement>(null);
  const finish = useRef(onSpinEnd);
  useEffect(() => { finish.current = onSpinEnd; }, [onSpinEnd]);

  // Match the full admin order. Only the server chooses among eligible slots.
  const angle = 360 / Math.max(1, slots.length);
  const index = targetIndex ?? -1;
  const winner = slots[index]?.probability > 0 ? slots[index] : undefined;
  const phase = useRef(0);
  useLayoutEffect(() => {
    const wheel = disc.current;
    if (!wheel || !isSpinning) {
      phase.current = 0;
      return;
    }
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const turnMs = 320;
    if (!winner || index < 0) {
      if (reducedMotion) return;
      // Start on the click frame while the server determines the prize.
      const pending = wheel.animate(
        [{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }],
        { duration: turnMs, iterations: Infinity, easing: "linear" }
      );
      return () => {
        phase.current = (pending.effect?.getComputedTiming().progress ?? 0) * 360;
        pending.cancel();
      };
    }

    // Continue forward from the current angle, ending at the fixed right pointer.
    const start = phase.current;
    const target = (index + 0.5) * angle;
    const travel = 3 * 360 + (target - start + 360) % 360;
    const landing = wheel.animate([
      { transform: "rotate(" + start + "deg)" },
      { transform: "rotate(" + (start + travel) + "deg)" },
    ], {
      // The easing curve starts at slope 3, matching the pending rotation speed.
      duration: reducedMotion ? 1 : 3 * turnMs * travel / 360,
      easing: "cubic-bezier(.25,.75,.45,1)", fill: "forwards",
    });
    landing.onfinish = () => finish.current?.(winner);
    return () => {
      landing.onfinish = null;
      landing.cancel();
    };
  }, [isSpinning, winner, index, angle]);

  if (!slots.length) return null;
  const iconRadius = Math.max(4, Math.min(24, 82 * Math.sin(Math.PI / Math.max(2, slots.length)) - 2));
  return (
    <div className="mx-auto w-full max-w-md">
      <div className="relative mx-auto w-full">
        <svg viewBox="-190 -190 380 380" className="block w-full drop-shadow-xl" role="img" aria-label={slots.map(slot => slot.probability > 0 ? slot.label : slot.label + " (មិនអាចឈ្នះបាន)").join(", ")}>
          <defs>
            <linearGradient id={id + "gold"} x1="0" x2="1" y1="0" y2="1">
              <stop stopColor="#fff3b3"/><stop offset=".28" stopColor="#edaa38"/>
              <stop offset=".55" stopColor="#ffdf87"/><stop offset=".8" stopColor="#d9891f"/><stop offset="1" stopColor="#fff1ae"/>
            </linearGradient>
            {colors.map(([light, dark], i) => (
              <radialGradient key={i} id={id + "slice" + i} gradientUnits="userSpaceOnUse" cx="0" cy="0" r="159">
                <stop offset=".32" stopColor={light}/>
                <stop offset="1" stopColor={dark}/>
              </radialGradient>
            ))}
            <clipPath id={id + "icon"}><circle r={Math.max(2, iconRadius - 1)}/></clipPath>
          </defs>
          <circle r="181" fill="#9d5716" stroke="#ffda70" strokeWidth="1.5"/>
          <circle r="177" fill={"url(#" + id + "gold)"} stroke="#ffec95" strokeWidth="2"/>
          {Array.from({ length: 24 }, (_, i) => (
            <circle key={i} cy="-169" r="4.8" transform={`rotate(${15 * i})`} fill={i % 2 ? "#fffbed" : "#ffec94"} stroke="#cd8123"/>
          ))}
          {/* The viewBox runs from -190 to 190. Every wedge starts at the local origin. */}
          <g ref={disc} style={{ transformOrigin: "0 0", transformBox: "view-box" }}>
            {slots.map((slot, i) => {
              const half = angle * Math.PI / 360;
              const x = 159 * Math.cos(half), y = 159 * Math.sin(half);
              const mid = -(i + .5) * angle;
              const flip = mid < -180;
              const label = slot.label.trim();
              const fill = "url(#" + id + "slice" + (i % colors.length) + ")";
              return (
                <g key={slot.id} transform={`rotate(${mid})`}>
                  {slots.length === 1 ? <circle r="159" fill={fill}/> :
                    <path d={`M0 0 L${x} ${-y} A159 159 0 0 1 ${x} ${y} Z`} fill={fill} stroke="white" strokeWidth="2.5"/>}
                  {slots.length <= 8 && <text transform={`translate(130 0) rotate(${flip ? -90 : 90})`} textAnchor="middle" dy="0.35em"
                    fontWeight="900" fill="#101d39" fontSize={Math.min(14, 175 * (slots.length === 1 ? 1 : Math.sin(half)) / Math.max(1, label.length * .57))}>
                    {label}
                  </text>}
                  <g transform={`translate(${slots.length > 8 ? 115 : 85} 0) rotate(${-mid})`}>
                    <circle r={iconRadius} fill="#0b1930" stroke="white" strokeWidth="3"/>
                    {slot.icon && /^(?:https?:\/\/|\/(?!\/))/.test(slot.icon)
                      ? <image href={slot.icon} x={-iconRadius} y={-iconRadius} width={iconRadius * 2} height={iconRadius * 2}
                          clipPath={"url(#" + id + "icon)"} preserveAspectRatio="xMidYMid meet"/>
                      : <text y="7" textAnchor="middle" fontSize="21">{slot.icon || "💎"}</text>}
                  </g>
                </g>
              );
            })}
          </g>
          <circle r="159" fill="none" stroke="white" strokeWidth="4"/>
          <path d="M139 0 L185 -21 L185 21 Z" fill="#e62b50" stroke="white" strokeWidth="4" strokeLinejoin="round"/>
          <circle cx="173" r="5" fill="#ffdf5a"/>
        </svg>
        <button type="button" disabled={!onSpinStart || disabled || isSpinning || !slots.some(slot => slot.probability > 0)} aria-busy={isSpinning} onClick={onSpinStart}
          aria-label={onSpinStart ? "បង្វិលកង" : "បង់ប្រាក់ជាមុនសិន ដើម្បីបង្វិល"}
          className={styles.hub}>
          {!onSpinStart && <LockKeyhole size={16} strokeWidth={3} />}
          {onSpinStart ? "SPIN" : "LUCKY"}
        </button>
      </div>
    </div>
  );
}

export default function SpinPreview<T extends Prize>({ name, children, ...wheel }: Props<T> & {
  name: string;
  children?: React.ReactNode;
}) {
  const { slots } = wheel;
  const count = slots.length;
  const eligible = slots.filter(slot => slot.probability > 0);
  const badge = "rounded-full border border-[#ffe49255] bg-[#ffe49212] px-3 py-1 text-xs font-bold text-fox-primary";
  return (
    <section aria-label="កងផ្សងសំណាង" className={children ? styles.stage + " " + styles.paid : styles.stage}>
      <div className={styles.heading}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-bold text-fox-primary sm:text-base">
            <Sparkles size={18} aria-hidden="true"/>បង្វិលឈ្នះរង្វាន់
          </h3>
          {eligible.length === count ? (
            <span className={badge}>{count} រង្វាន់</span>
          ) : (
            <details className="group relative">
              <summary className={badge + " flex min-h-9 cursor-pointer list-none items-center gap-1 [&::-webkit-details-marker]:hidden"}>
                អាចឈ្នះ {eligible.length}/{count}
                <ChevronDown size={14} aria-hidden="true" className="group-open:rotate-180"/>
              </summary>
              <div className="absolute right-0 z-10 mt-1 w-52 max-w-[70vw] rounded-2xl border border-white/20 bg-fox-card p-3 text-sm text-white shadow-xl">
                <p className="font-bold text-fox-primary">រង្វាន់ដែលអាចឈ្នះបាន</p>
                <ul className="mt-1 max-h-40 list-inside list-disc overflow-y-auto leading-6">
                  {eligible.map(slot => <li key={slot.id}>{slot.label}</li>)}
                </ul>
              </div>
            </details>
          )}
        </div>
        <p className="mt-2 text-lg font-extrabold leading-relaxed text-white sm:text-2xl">{name}</p>
      </div>
      <div className={styles.wheel}>
        <Sparkles aria-hidden="true" className="absolute top-[7%] right-[10%] text-fox-primary" size={19}/>
        <Sparkles aria-hidden="true" className="absolute bottom-[14%] left-[6%] text-fox-primary" size={15}/>
        <PrizeWheel {...wheel}/>
      </div>
      {children && <div className={styles.details}>{children}</div>}
    </section>
  );
}
