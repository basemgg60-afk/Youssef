import { useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Upload } from "lucide-react";
import { persistProject } from "@/lib/jahez/upload";
import { assist } from "@/lib/jahez/assist";
import { useT } from "@/lib/jahez/i18n";
import type { Kind, ProjectInput, Status } from "@/lib/wasl/types";
import { KIND_LABEL } from "@/lib/wasl/types";
import { deleteProject } from "@/lib/wasl/api";
import { LIMITS, errMsg } from "@/lib/wasl/validate";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/field";
import { Stage } from "./stage";

const KINDS: Kind[] = ["html", "python", "godot"];

export function emptyProject(kind: Kind): ProjectInput {
  return {
    title: "",
    summary: "",
    body: "",
    kind,
    status: "draft",
    featured: false,
    source: "",
    embedUrl: "",
    year: "",
    roleLabel: "",
  };
}

export function ProjectForm({
  initial,
  projectId,
  slug,
}: {
  initial: ProjectInput;
  projectId?: string;
  slug?: string;
}) {
  const navigate = useNavigate();
  const t = useT();
  const fileRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState<ProjectInput>(initial);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState(0);
  const [confirming, setConfirming] = useState(false);

  function patch(partial: Partial<ProjectInput>) {
    setForm((current) => ({ ...current, ...partial }));
  }

  async function onFile(file: File) {
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (file.size > 900_000) {
      setNote("الملف أكبر من الحد. لجودو ضع رابط نسخة الويب.");
      return;
    }
    setProgress(0.08);
    setNote(t.reading);
    const text = await file.text();
    if (text.includes("\u0000") || text.length > LIMITS.source) {
      setNote("الملف ليس نصًا مناسبًا، أو تجاوز الحد.");
      setProgress(0);
      return;
    }
    const nextKind: Kind =
      ext === "py" ? "python" : ext === "html" || ext === "htm" ? "html" : ext === "gd" || ext === "tscn" || ext === "godot" ? "godot" : form.kind;
    const stem = file.name.replace(/\.[^.]+$/, "");
    patch({
      source: text,
      kind: nextKind,
      title: form.title || stem.slice(0, LIMITS.title),
      summary: form.summary || `ملف ${file.name}`.slice(0, LIMITS.summary),
    });
    setProgress(0.2);
    setNote(t.fileReady);
    if (fileRef.current) fileRef.current.value = "";
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setNote("");
    setProgress(0.2);
    assist("load", t.tipUpload);
    try {
      const saved = await persistProject(form, projectId, (ratio) => setProgress(0.2 + ratio * 0.8));
      setNote(saved.status === "published" ? "تم النشر. المعرض تحدث." : "تم الحفظ كمسودة.");
      assist("done");
      if (!projectId) {
        await navigate({ to: "/studio/$id", params: { id: saved.id } });
      }
    } catch (error) {
      setNote(errMsg(error));
      assist("idle");
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!projectId) return;
    setSaving(true);
    try {
      await deleteProject({ data: projectId });
      await navigate({ to: "/studio" });
    } catch (error) {
      setNote(errMsg(error));
      setSaving(false);
    }
  }

  return (
    <form onSubmit={(event) => void onSubmit(event)} className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr]">
      <div className="space-y-5">
        <div className="flex flex-wrap gap-2">
          {KINDS.map((kind) => (
            <button
              key={kind}
              type="button"
              onClick={() => patch({ kind })}
              className={
                form.kind === kind
                  ? "press h-11 rounded-control bg-accent px-4 text-sm text-bg"
                  : "press h-11 rounded-control border border-line px-4 text-sm text-muted"
              }
            >
              <span dir="ltr">{KIND_LABEL[kind]}</span>
            </button>
          ))}
        </div>

        <div>
          <Label htmlFor="title">العنوان</Label>
          <Input id="title" value={form.title} maxLength={LIMITS.title} onChange={(event) => patch({ title: event.target.value })} required />
        </div>
        <div>
          <Label htmlFor="summary">ملخص قصير</Label>
          <Textarea id="summary" value={form.summary} maxLength={LIMITS.summary} onChange={(event) => patch({ summary: event.target.value })} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="year">السنة</Label>
            <Input id="year" value={form.year} maxLength={LIMITS.year} onChange={(event) => patch({ year: event.target.value })} />
          </div>
          <div>
            <Label htmlFor="role">وصف قصير إضافي</Label>
            <Input id="role" value={form.roleLabel} maxLength={LIMITS.role} onChange={(event) => patch({ roleLabel: event.target.value })} />
          </div>
        </div>
        <div>
          <Label htmlFor="body">الوصف</Label>
          <Textarea id="body" value={form.body} maxLength={LIMITS.body} onChange={(event) => patch({ body: event.target.value })} />
        </div>
        {form.kind === "godot" ? (
          <div>
            <Label htmlFor="embed">رابط اللعب https</Label>
            <Input
              id="embed"
              dir="ltr"
              className="text-left"
              placeholder="https://"
              value={form.embedUrl}
              onChange={(event) => patch({ embedUrl: event.target.value })}
            />
          </div>
        ) : null}
        <div>
          <div className="mb-2 flex items-center justify-between gap-3">
            <Label htmlFor="source" className="mb-0">
              {form.kind === "html" ? "كود الصفحة" : form.kind === "python" ? "السكربت" : "سكربت اللعبة"}
            </Label>
            <button type="button" className="inline-flex h-11 items-center gap-2 text-sm text-muted" onClick={() => fileRef.current?.click()}>
              <Upload className="size-4" />
              ارفع ملفًا
            </button>
          </div>
          <Textarea
            id="source"
            dir="ltr"
            className="min-h-56 text-left font-mono text-xs leading-6"
            value={form.source.length > 24_000 ? "" : form.source}
            maxLength={LIMITS.source}
            placeholder={
              form.source.length > 24_000
                ? `${form.source.length.toLocaleString("en")} chars`
                : form.kind === "python"
                  ? "print('أهلًا')"
                  : form.kind === "html"
                    ? "<h1>أهلًا</h1>"
                    : "extends Node"
            }
            readOnly={form.source.length > 24_000}
            onChange={(event) => patch({ source: event.target.value })}
          />
          <input
            ref={fileRef}
            type="file"
            className="sr-only"
            accept=".html,.htm,.py,.gd,.tscn,.godot,.txt,text/plain,text/html"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void onFile(file);
            }}
          />
          <p className="mt-2 text-xs text-muted">{form.source.length.toLocaleString("en")} / {LIMITS.source.toLocaleString("en")}</p>
          {saving || progress > 0 ? (
            <div className="mt-3">
              <div className="h-2 overflow-hidden rounded-full bg-surface">
                <div className="h-full bg-accent" style={{ width: `${Math.round(progress * 100)}%` }} />
              </div>
              <p className="mt-2 text-xs text-muted">
                {t.uploading} {Math.round(progress * 100)}%
              </p>
            </div>
          ) : null}
        </div>

        <label className="flex items-center gap-3 text-sm">
          <input
            type="checkbox"
            checked={form.featured}
            onChange={(event) => patch({ featured: event.target.checked })}
            className="size-4 accent-accent"
          />
          مختار، يظهر أكبر في المعرض
        </label>

        <div className="flex flex-wrap gap-2">
          {(["draft", "published"] as Status[]).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => patch({ status })}
              className={
                form.status === status
                  ? "h-11 rounded-control border border-accent/50 px-4 text-sm"
                  : "h-11 rounded-control border border-line px-4 text-sm text-muted"
              }
            >
              {status === "draft" ? "مسودة" : "منشور"}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" disabled={saving}>
            {saving ? "يحفظ…" : form.status === "published" ? "احفظ وانشر" : "احفظ المسودة"}
          </Button>
          {slug && form.status === "published" ? (
            <Button variant="ghost" asChild>
              <Link to="/work/$slug" params={{ slug }} viewTransition>
                افتح في المعرض
              </Link>
            </Button>
          ) : null}
          {projectId ? (
            confirming ? (
              <>
                <Button variant="quiet" onClick={() => void remove()} disabled={saving}>
                  تأكيد الحذف
                </Button>
                <Button variant="ghost" onClick={() => setConfirming(false)}>
                  تراجع
                </Button>
              </>
            ) : (
              <Button variant="ghost" onClick={() => setConfirming(true)}>
                احذف
              </Button>
            )
          ) : null}
        </div>
        {note ? <p className="text-sm text-muted">{note}</p> : null}
      </div>

      <aside className="lg:sticky lg:top-6 lg:self-start">
        <p className="mb-3 text-xs text-muted">معاينة المعرض</p>
        <Stage
          kind={form.kind}
          title={form.title || "معاينة"}
          source={form.source}
          embedUrl={form.embedUrl}
          slug="preview"
        />
      </aside>
    </form>
  );
}
