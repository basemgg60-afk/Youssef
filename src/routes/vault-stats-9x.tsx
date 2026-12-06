import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Activity, ArrowRight, FolderKanban, Users, Eye } from "lucide-react";
import { getJahizStats } from "@/lib/wasl/api";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/vault-stats-9x")({
  head: () => ({ meta: [{ title: "إحصائيات جاهز — لوحة الإدارة" }] }),
  component: VaultStats,
});

type Stats = Awaited<ReturnType<typeof getJahizStats>>;

function VaultStats() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    getJahizStats().then((data) => active && setStats(data)).catch((reason: unknown) => active && setError(reason instanceof Error ? reason.message : "تعذّر تحميل الإحصائيات."));
    return () => { active = false; };
  }, []);
  const cards = stats ? [
    { label: "زيارات المعرض", value: stats.visits, icon: Eye },
    { label: "مستخدمون ببريد مؤكد", value: stats.verifiedUsers, icon: Users },
    { label: "إجمالي المشاريع", value: stats.projects, icon: FolderKanban },
  ] : [];
  return <main className="min-h-screen bg-bg px-4 py-8 text-fg md:px-8">
    <div className="mx-auto max-w-5xl">
      <div className="flex items-center justify-between gap-3">
        <div><p className="text-xs tracking-widest text-muted">JAHIZ / PRIVATE</p><h1 className="tight mt-2 text-3xl">لوحة الإحصائيات</h1><p className="mt-2 text-sm text-muted">معلومات تشغيلية — الوصول مقيّد بحسابات الإدارة.</p></div>
        <Button variant="ghost" asChild><Link to="/"><ArrowRight size={16} /> العودة</Link></Button>
      </div>
      {error ? <div role="alert" className="panel mt-8 p-5 text-sm">{error}</div> : null}
      {!stats && !error ? <p className="mt-8 text-sm text-muted">يتم تحميل البيانات…</p> : null}
      {stats ? <>
        <div className="mt-8 grid gap-3 sm:grid-cols-3">{cards.map(({ label, value, icon: Icon }) => <article key={label} className="panel p-5"><Icon className="text-muted" size={20}/><p className="mt-5 text-sm text-muted">{label}</p><p className="tight mt-1 text-4xl tabular-nums">{value.toLocaleString("ar-EG")}</p></article>)}</div>
        <section className="panel mt-6 p-5"><div className="flex items-center gap-2"><Activity size={18}/><h2 className="font-semibold">أحدث النشاطات</h2></div>{stats.recent.length ? <ul className="mt-4 divide-y divide-line">{stats.recent.map((event, index) => <li key={`${event.at}-${index}`} className="flex flex-wrap justify-between gap-2 py-3 text-sm"><span>{event.type === "gallery_view" ? "زيارة المعرض" : event.type === "project_created" ? "إنشاء مشروع" : "تحديث مشروع"}</span><time className="text-muted" dir="ltr">{new Date(event.at).toLocaleString("ar-EG")}</time></li>)}</ul> : <p className="mt-4 text-sm text-muted">لا توجد نشاطات مسجلة بعد.</p>}</section>
      </> : null}
    </div>
  </main>;
}
