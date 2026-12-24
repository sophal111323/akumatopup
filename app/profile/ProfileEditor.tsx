"use client";

import Image from "next/image";
import { Camera, Check, Loader2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { MAX_AVATAR_BYTES, type Snapshot } from "@/lib/walletDisplay";

const messages: Record<string, string> = {
  taken: "Username នេះមានអ្នកប្រើរួចហើយ។ សូមជ្រើសឈ្មោះផ្សេង។",
  username: "សូមប្រើអក្សរ a–z លេខ 0–9 ចំណុច ឬ _ ពី ៣ ដល់ ៣០ តួ។ កុំចាប់ផ្ដើមដោយចំណុច។",
  name: "សូមបញ្ចូលឈ្មោះពី ១ ដល់ ៦០ តួ។",
  image: "សូមជ្រើសរូប JPG, PNG ឬ WebP ដែលអាចបើកបាន។",
  size: "ទំហំរូបត្រូវតែតូចជាង ឬស្មើ 5 MB។",
  signed_out: "សូមចូលគណនី Google ឡើងវិញ។",
  unavailable: "មិនអាចរក្សាទុកបានទេ។ សូមព្យាយាមម្ដងទៀត។",
};

export default function ProfileEditor({ user, onSave, onClose }: {
  user: Snapshot["user"];
  onSave: (profile: Snapshot["user"]) => void;
  onClose: () => void;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(user.name);
  const [username, setUsername] = useState(user.username);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [remove, setRemove] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const image = preview || (!remove && user.avatar);

  useEffect(() => { modal.current?.showModal(); }, []);
  useEffect(() => {
    if (!file) { setPreview(""); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function choose(next?: File) {
    if (!next) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(next.type)) return setError(messages.image);
    if (next.size > MAX_AVATAR_BYTES) return setError(messages.size);
    setFile(next);
    setRemove(false);
    setError("");
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    const body = new FormData();
    body.set("name", name);
    body.set("username", username);
    if (file) body.set("avatar", file);
    if (remove) body.set("removeAvatar", "1");
    try {
      const res = await fetch("/api/profile", { method: "POST", body });
      const json = await res.json();
      if (!res.ok) {
        setError(res.status === 429 ? "សូមរង់ចាំបន្តិច រួចសាកម្ដងទៀត។" : messages[json.error] || messages.unavailable);
        return;
      }
      onSave(json.user);
    } catch {
      setError(messages.unavailable);
    } finally {
      setSaving(false);
    }
  }

  return (
    <dialog ref={modal} aria-labelledby="edit-profile-title" onCancel={event => {
      event.preventDefault();
      if (!saving) onClose();
    }} className="fixed inset-0 m-auto max-h-[92dvh] w-[calc(100%-2rem)] max-w-md overflow-auto rounded-3xl bg-white p-5 text-teal-950 shadow-2xl backdrop:bg-slate-950/50 backdrop:backdrop-blur-sm sm:p-6">
      <form onSubmit={submit} className="space-y-5">
        <div className="flex items-center justify-between">
          <h2 id="edit-profile-title" className="text-lg font-black">កែប្រវត្តិរូប</h2>
          <button type="button" onClick={onClose} disabled={saving} aria-label="បិទ" className="rounded-full bg-teal-50 p-2 text-teal-800"><X size={18}/></button>
        </div>
        <div className="flex items-center gap-4 rounded-2xl bg-teal-50 p-3">
          <span className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-full bg-linear-to-br from-teal-500 to-cyan-900 text-3xl font-black text-white ring-4 ring-white">
            {image ? <Image src={image} width={80} height={80} alt="រូបប្រវត្តិរូប" unoptimized className="size-full object-cover" /> : name.trim().slice(0, 1).toUpperCase()}
          </span>
          <div>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-white px-3 py-2.5 text-xs font-extrabold text-teal-800 shadow-sm ring-1 ring-teal-200 focus-within:ring-2">
              <Camera size={16}/> ជ្រើសរូប Logo
              <input className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" disabled={saving}
                onChange={event => { choose(event.target.files?.[0]); event.target.value = ""; }} />
            </label>
            <p className="mt-2 text-[11px] text-teal-800">JPG, PNG, WebP · 5 MB</p>
            {image && <button type="button" className="mt-1 text-xs font-bold text-rose-700" disabled={saving}
              onClick={() => { setFile(null); setRemove(true); setError(""); }}>លុបរូប</button>}
          </div>
        </div>
        <label className="block text-sm font-bold">
          ឈ្មោះ · Name
          <input autoComplete="name" required maxLength={60} disabled={saving} value={name} onChange={event => setName(event.target.value)}
            className="mt-2 block min-h-12 w-full rounded-xl border border-teal-200 px-4 outline-teal-600" />
        </label>
        <label className="block text-sm font-bold">
          ឈ្មោះអ្នកប្រើ · Username
          <span className="mt-2 flex min-h-12 items-center gap-1 rounded-xl border border-teal-200 px-4 focus-within:ring-2 focus-within:ring-teal-600">
            <span className="text-teal-700">@</span>
            <input required autoCapitalize="none" spellCheck={false} autoComplete="username" disabled={saving} value={username} maxLength={30}
              onChange={event => setUsername(event.target.value.replace(/^@/, "").toLowerCase())} className="min-w-0 flex-1 outline-none" />
          </span>
          <span className="mt-1.5 block text-xs font-medium text-slate-600">៣–៣០ តួ · a–z, 0–9, _ ឬ .</span>
        </label>
        {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
        <div className="flex gap-2 text-sm font-bold">
          <button type="button" onClick={onClose} disabled={saving} className="min-h-12 rounded-xl border border-teal-200 px-4">បោះបង់</button>
          <button disabled={saving} className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-60">
            {saving ? <Loader2 size={18} className="animate-spin"/> : <Check size={18}/>} រក្សាទុក
          </button>
        </div>
      </form>
    </dialog>
  );
}
