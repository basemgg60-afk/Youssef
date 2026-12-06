import { useCallback, useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { listMine, moveProject, setProjectStatus } from "@/lib/wasl/api";
import type { Kind, StudioListItem } from "@/lib/wasl/types";
import { KIND_LABEL } from "@/lib/wasl/types";
import { errMsg } from "@/lib/wasl/validate";
import { Button } from "@/components/ui/button";
import { KindMark } from "@/components/wasl/bits";

export const Route = createFileRoute("/studio/")({
  component: StudioHome,
});

const QUICK: { kind: Kind; title: string; hint: string }[] = [
  { kind: "html", title: "صفحة HTML", hint: "ملف أو كود يُعرض في المعرض." },
  { kind: "python", title: "سكربت Python", hint: "يُقرأ ويُشغَّل من صفحة العمل." },
  { kind: "godot", title: "مشروع Godot", hint: "سكربت، أو رابط اللعبة." },
];

function StudioHome() {
  const [items, setItems] = useState<StudioListItem[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [query, setQuery] = useState("");
  const [kindFilter, setKindFilter] = useState<"all" | Kind>("all");
  const filtered = useMemo(() => (items ?? []).filter((item) =>
    (kindFilter === "all" || item.kind === kindFilter) &&
    `${item.title} ${item.summary}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())
  ), [items, kindFilter, query]);

  const reload = useCallback(() => {
    return listMine()
      .then((rows) => {
        setItems(rows);
        setError("");
      })
      .catch((err: unknown) => setError(errMsg(err)));
  }, []);

  useEffect(() => {
    let live = true;
    listMine()
      .then((rows) => {
        if (live) setItems(rows);
      })
      .catch((err: unknown) => {
        if (live) setError(errMsg(err));
      });
    return () => {
      live = false;
    };
  }, []);

  async function act(id: string, job: () => Promise<unknown>) {
    setBusy(id);
    setError("");
    try {
      await job();
      await reload();
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy("");
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted">الأعمال</p>
          <h1 className="tight mt-1 text-4xl">ما تنشره يظهر في المعرض</h1>
        </div>
        <Button asChild>
          <Link to="/studio/new" search={{ kind: "html" }}>
            مشروع جديد
          </Link>
        </Button>
      </div>
      {error ? <p className="mt-4 text-sm text-muted">{error}</p> : null}
      {items && items.length > 0 ? (
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <label className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <input aria-label="ابحث في المشاريع" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="ابحث عن مشروع…" className="h-11 w-full rounded-control border border-line bg-surface pe-10 ps-3 text-sm outline-none focus:border-accent" />
          </label>
          <select aria-label="فلترة حسب النوع" value={kindFilter} onChange={(event) => setKindFilter(event.target.value as "all" | Kind)} className="h-11 rounded-control border border-line bg-surface px-3 text-sm text-fg">
            <option value="all">كل الأنواع</option><option value="html">HTML</option><option value="python">Python</option><option value="godot">Godot</option>
          </select>
        </div>
      ) : null}
      {items === null ? <p className="mt-8 text-sm text-muted">يحمّل الأعمال…</p> : null}
      {items && items.length === 0 ? (
        <div className="mt-8 grid gap-3 md:grid-cols-3">
          {QUICK.map((item) => (
            <Link
              key={item.kind}
              to="/studio/new"
              search={{ kind: item.kind }}
              className="panel panel-hot group p-5"
            >
              <span className="nudge inline-flex">
                <KindMark kind={item.kind} />
              </span>
              <h2 className="tight mt-6 text-xl">{item.title}</h2>
              <p className="mt-2 text-sm text-muted">{item.hint}</p>
            </Link>
          ))}
        </div>
      ) : null}
      {items && items.length > 0 && filtered.length > 0 ? (
        <ul className="mt-8 space-y-3">
          {filtered.map((item) => {
            const originalIndex = items.findIndex((entry) => entry.id === item.id);
            return <li key={item.id} className="panel p-4 md:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs text-muted">
                    <span dir="ltr">{KIND_LABEL[item.kind]}</span>
                    {" · "}
                    {item.status === "published" ? "منشور" : "مسودة"}
                  </p>
                  <h2 className="tight mt-1 text-2xl">{item.title}</h2>
                  <p className="mt-1 line-clamp-2 text-sm text-muted">{item.summary}</p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button variant="quiet" asChild>
                  <Link to="/studio/$id" params={{ id: item.id }}>
                    تعديل
                  </Link>
                </Button>
                <Button
                  variant="ghost"
                  disabled={busy === item.id}
                  onClick={() =>
                    void act(item.id, () =>
                      setProjectStatus({
                        data: { id: item.id, status: item.status === "published" ? "draft" : "published" },
                      }),
                    )
                  }
                >
                  {item.status === "published" ? "أرجعه مسودة" : "انشر"}
                </Button>
                <Button
                  variant="ghost"
                  disabled={busy === item.id || originalIndex === 0}
                  onClick={() => void act(item.id, () => moveProject({ data: { id: item.id, direction: "up" } }))}
                >
                  أعلى
                </Button>
                <Button
                  variant="ghost"
                  disabled={busy === item.id || originalIndex === items.length - 1}
                  onClick={() => void act(item.id, () => moveProject({ data: { id: item.id, direction: "down" } }))}
                >
                  أسفل
                </Button>
              </div>
            </li>;
          })}
        </ul>
      ) : null}
      {items && items.length > 0 && filtered.length === 0 ? <div className="panel mt-8 p-6 text-sm text-muted">لا توجد مشاريع تطابق البحث أو الفلتر الحالي.</div> : null}
    </div>
  );
}
