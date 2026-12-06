import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { listMine, moveProject, setProjectStatus } from "@/lib/wasl/api";
import type { Kind, StudioListItem } from "@/lib/wasl/types";
import { KIND_LABEL } from "@/lib/wasl/types";
import { errMsg } from "@/lib/wasl/validate";
import { useT } from "@/lib/jahez/i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { KindMark } from "@/components/wasl/bits";

export const Route = createFileRoute("/studio/")({
  component: StudioHome,
});

const ORDER: Kind[] = ["html", "python", "godot"];

function StudioHome() {
  const t = useT();
  const [items, setItems] = useState<StudioListItem[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<Kind | "all">("all");
  const [status, setStatus] = useState<"all" | "draft" | "published">("all");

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

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (items ?? []).filter((item) => {
      if (kind !== "all" && item.kind !== kind) return false;
      if (status !== "all" && item.status !== status) return false;
      if (!q) return true;
      return `${item.title} ${item.summary} ${item.snippet}`.toLowerCase().includes(q);
    });
  }, [items, kind, query, status]);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted">{t.allProjects}</p>
          <h1 className="tight mt-1 text-4xl">{t.projectsTitle}</h1>
        </div>
        <Button asChild>
          <Link to="/studio/new" search={{ kind: "html" }}>
            {t.newProject}
          </Link>
        </Button>
      </div>
      <div className="mt-6 flex flex-col gap-3">
        <Input value={query} placeholder={t.search} onChange={(event) => setQuery(event.target.value)} />
        <div className="flex flex-wrap gap-2">
          <Filter active={kind === "all"} onClick={() => setKind("all")}>
            {t.all}
          </Filter>
          {ORDER.map((item) => (
            <Filter key={item} active={kind === item} onClick={() => setKind(item)}>
              {KIND_LABEL[item]}
            </Filter>
          ))}
          <Filter active={status === "draft"} onClick={() => setStatus(status === "draft" ? "all" : "draft")}>
            {t.draft}
          </Filter>
          <Filter active={status === "published"} onClick={() => setStatus(status === "published" ? "all" : "published")}>
            {t.published}
          </Filter>
        </div>
      </div>
      {error ? <p className="mt-4 text-sm text-muted">{error}</p> : null}
      {items === null ? (
        <div className="mt-8 space-y-3">
          <div className="skeleton h-28 rounded-card" />
          <div className="skeleton h-28 rounded-card" />
        </div>
      ) : null}
      {items && filtered.length === 0 ? <p className="mt-8 text-sm text-muted">{t.empty}</p> : null}
      {ORDER.map((group) => {
        const rows = filtered.filter((item) => item.kind === group);
        if (!rows.length) return null;
        return (
          <section key={group} className="mt-8">
            <h2 className="flex items-center gap-2 text-sm text-muted">
              <KindMark kind={group} />
              <span dir="ltr">{KIND_LABEL[group]}</span>
              <span>{rows.length}</span>
            </h2>
            <ul className="mt-3 space-y-3">
              {rows.map((item) => {
                const index = items?.findIndex((row) => row.id === item.id) ?? 0;
                return (
                  <li key={item.id} className="panel p-4 md:p-5">
                    <div className="grid gap-4 lg:grid-cols-[1fr_220px]">
                      <div className="min-w-0">
                        <p className="text-xs text-muted">{item.status === "published" ? t.published : t.draft}</p>
                        <h3 className="tight mt-1 text-2xl">{item.title}</h3>
                        <p className="mt-1 line-clamp-2 text-sm text-muted">{item.summary}</p>
                      </div>
                      <pre dir="ltr" className="max-h-28 overflow-hidden rounded-control bg-bg p-3 text-left font-mono text-[11px] leading-5 text-muted">
                        {item.snippet || "—"}
                      </pre>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Button variant="quiet" asChild>
                        <Link to="/studio/$id" params={{ id: item.id }}>
                          {t.edit}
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
                        {item.status === "published" ? t.unpublish : t.publishNow}
                      </Button>
                      <Button
                        variant="ghost"
                        disabled={busy === item.id || index === 0}
                        onClick={() => void act(item.id, () => moveProject({ data: { id: item.id, direction: "up" } }))}
                      >
                        {t.up}
                      </Button>
                      <Button
                        variant="ghost"
                        disabled={busy === item.id || !items || index === items.length - 1}
                        onClick={() => void act(item.id, () => moveProject({ data: { id: item.id, direction: "down" } }))}
                      >
                        {t.down}
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function Filter({ active, children, onClick }: { active: boolean; children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        active
          ? "h-11 rounded-control bg-accent px-3 text-sm text-accent-fg"
          : "h-11 rounded-control border border-line px-3 text-sm text-muted"
      }
    >
      {children}
    </button>
  );
}
