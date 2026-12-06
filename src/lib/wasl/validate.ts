import type { Kind, ProfileInput, ProjectInput, Status } from "./types";

export const LIMITS = {
  source: 800_000,
  title: 80,
  summary: 180,
  body: 4_000,
  bio: 800,
  headline: 140,
  displayName: 40,
  location: 40,
  statusLine: 60,
  focus: 60,
  year: 12,
  role: 40,
  embed: 400,
} as const;

const HANDLE = /^[a-z0-9_]{3,24}$/;

export function errMsg(error: unknown) {
  if (error instanceof Error && error.message) {
    if (error.message === "Unauthorized") return "لازم تدخل الاستوديو أولًا.";
    return error.message;
  }
  return "حصل خطأ غير متوقع.";
}

export function parseUsername(raw: string) {
  const username = raw.trim().toLowerCase();
  if (!HANDLE.test(username)) {
    return "اسم المستخدم: حروف إنجليزية صغيرة وأرقام و _ ، من ٣ إلى ٢٤.";
  }
  return null;
}

export function accountEmail(raw: string) {
  const value = raw.trim().toLowerCase();
  if (value.includes("@")) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) || value.length > 120) return null;
    return value;
  }
  if (!/^[a-z0-9_]{3,24}$/.test(value)) return null;
  return `${value}@wasl.studio`;
}

export function slugBase(title: string) {
  const latin = title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return latin.length >= 2 ? latin : "work";
}

export function handleFromEmail(email: string, userId: string) {
  const local = (email.split("@")[0] ?? "").toLowerCase().replace(/[^a-z0-9_]/g, "");
  if (local.length >= 3) return local.slice(0, 24);
  const suffix = userId.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 6);
  return (`s${suffix}` || "studio").slice(0, 24);
}

export function parseEnsure(input: unknown): { displayName: string; handle: string } {
  if (input == null || typeof input !== "object") return { displayName: "", handle: "" };
  const raw = input as Record<string, unknown>;
  const displayName = typeof raw.displayName === "string" ? raw.displayName.trim().slice(0, LIMITS.displayName) : "";
  const handle = typeof raw.handle === "string" ? raw.handle.trim().toLowerCase() : "";
  if (handle && !HANDLE.test(handle)) throw new Error("اسم المستخدم غير صالح.");
  return { displayName, handle };
}

function line(value: unknown, max: number, label: string, required: boolean) {
  if (typeof value !== "string") throw new Error(`${label} غير صالح.`);
  const v = value.replace(/[^\S\n]+/g, " ").replace(/[ ]+\n/g, "\n").trim();
  if (required && !v) throw new Error(`${label} مطلوب.`);
  if (v.length > max) throw new Error(`${label} أطول من اللازم.`);
  return v;
}

function block(value: unknown, max: number, label: string) {
  if (typeof value !== "string") throw new Error(`${label} غير صالح.`);
  const v = value.replace(/\u0000/g, "").trim();
  if (v.length > max) throw new Error(`${label} أطول من اللازم.`);
  return v;
}

export function parseProfile(input: unknown): ProfileInput {
  if (!input || typeof input !== "object") throw new Error("بيانات ناقصة.");
  const raw = input as Record<string, unknown>;
  const handle = typeof raw.handle === "string" ? raw.handle.trim().toLowerCase() : "";
  if (!HANDLE.test(handle)) {
    throw new Error("الرابط: حروف إنجليزية صغيرة وأرقام و _ ، من ٣ إلى ٢٤.");
  }
  return {
    handle,
    displayName: line(raw.displayName, LIMITS.displayName, "الاسم", true),
    headline: line(raw.headline, LIMITS.headline, "السطر الرئيسي", true),
    bio: block(raw.bio ?? "", LIMITS.bio, "النبذة"),
    location: line(raw.location ?? "", LIMITS.location, "المكان", false),
    statusLine: line(raw.statusLine ?? "", LIMITS.statusLine, "الحالة", false),
    focus: line(raw.focus ?? "", LIMITS.focus, "التركيز", false),
  };
}

function cleanUrl(value: unknown) {
  if (typeof value !== "string") throw new Error("الرابط غير صالح.");
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (trimmed.length > LIMITS.embed) throw new Error("الرابط أطول من اللازم.");
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    throw new Error("رابط اللعب غير صالح.");
  }
  if (url.protocol !== "https:") throw new Error("رابط اللعب لازم يبدأ بـ https.");
  return url.toString();
}

export function parseProject(input: unknown): ProjectInput {
  if (!input || typeof input !== "object") throw new Error("بيانات ناقصة.");
  const raw = input as Record<string, unknown>;
  const kind = raw.kind;
  if (kind !== "html" && kind !== "python" && kind !== "godot") {
    throw new Error("نوع العمل غير معروف.");
  }
  const status: Status = raw.status === "published" ? "published" : raw.status === "draft" ? "draft" : "draft";
  if (raw.status !== "published" && raw.status !== "draft") throw new Error("حالة النشر غير صالحة.");
  if (typeof raw.featured !== "boolean") throw new Error("خيار المختار غير صالح.");
  const id = typeof raw.id === "string" && raw.id ? raw.id : undefined;
  if (id && !/^[0-9a-f-]{36}$/i.test(id)) throw new Error("معرّف العمل غير صالح.");
  const title = line(raw.title, LIMITS.title, "العنوان", true);
  const summary = line(raw.summary ?? "", LIMITS.summary, "الملخص", false) || title;
  const source = block(raw.source ?? "", LIMITS.source, "الكود");
  const embedUrl = cleanUrl(raw.embedUrl ?? "");
  if (status === "published") {
    if (kind === "godot" && !source && !embedUrl) {
      throw new Error("للنشر: أضف سكربت اللعبة أو رابط التشغيل.");
    }
    if (kind !== "godot" && !source.trim()) {
      throw new Error("أضف الكود قبل النشر.");
    }
  }
  return {
    id,
    title,
    summary,
    body: block(raw.body ?? "", LIMITS.body, "الوصف"),
    kind: kind as Kind,
    status,
    featured: raw.featured,
    source,
    embedUrl,
    year: line(raw.year ?? "", LIMITS.year, "السنة", false),
    roleLabel: line(raw.roleLabel ?? "", LIMITS.role, "الدور", false),
  };
}
