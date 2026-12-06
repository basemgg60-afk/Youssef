import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { unlockVault, vaultDeleteProject, vaultStats, type VaultStats } from "@/lib/jahez/api";
import { useT } from "@/lib/jahez/i18n";
import { errMsg } from "@/lib/wasl/validate";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/field";

const TOKEN_KEY = "jahez-vault";

export const Route = createFileRoute("/vault-stats-9x")({
  head: () => ({ meta: [{ title: "جاهز" }] }),
  component: VaultPage,
});

function VaultPage() {
  const t = useT();
  const [token, setToken] = useState(() => {
    try {
      return sessionStorage.getItem(TOKEN_KEY) || "";
    } catch {
      return "";
    }
  });
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [stats, setStats] = useState<VaultStats | null>(null);

  useEffect(() => {
    if (!token) return;
    let live = true;
    vaultStats({ data: token })
      .then((data) => {
        if (live) setStats(data);
      })
      .catch(() => {
        if (!live) return;
        setToken("");
        sessionStorage.removeItem(TOKEN_KEY);
      });
    return () => {
      live = false;
    };
  }, [token]);

  async function load(nextToken: string) {
    const data = await vaultStats({ data: nextToken });
    setStats(data);
  }

  async function unlock(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const opened = await unlockVault({ data: { name, password } });
      sessionStorage.setItem(TOKEN_KEY, opened.token);
      setToken(opened.token);
      setPassword("");
      await load(opened.token);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  async function refresh() {
    if (!token) return;
    setBusy(true);
    setError("");
    try {
      await load(token);
    } catch (err) {
      setError(errMsg(err));
      setToken("");
      sessionStorage.removeItem(TOKEN_KEY);
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (!token) return;
    setBusy(true);
    setError("");
    try {
      await vaultDeleteProject({ data: { token, id } });
      await load(token);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-bg px-4 py-10">
      <div className="mx-auto max-w-5xl">
        <p className="text-xs tracking-[0.28em] text-muted">{t.latin}</p>
        <h1 className="tight mt-2 text-4xl">{t.vaultTitle}</h1>
        <p className="mt-3 max-w-xl text-sm leading-6 text-muted">{t.vaultLead}</p>
        {!token ? (
          <form onSubmit={(event) => void unlock(event)} className="panel mt-8 max-w-md space-y-4 p-5">
            <div>
              <Label htmlFor="vault-name">{t.vaultName}</Label>
              <Input id="vault-name" value={name} autoComplete="username" onChange={(event) => setName(event.target.value)} required />
            </div>
            <div>
              <Label htmlFor="vault-pass">{t.password}</Label>
              <Input
                id="vault-pass"
                type="password"
                dir="ltr"
                value={password}
                autoComplete="current-password"
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </div>
            {error ? <p className="text-sm">{error}</p> : null}
            <Button type="submit" disabled={busy}>
              {busy ? t.busy : t.vaultUnlock}
            </Button>
          </form>
        ) : (
          <div className="mt-8">
            <div className="flex flex-wrap gap-2">
              <Button variant="quiet" disabled={busy} onClick={() => void refresh()}>
                {stats ? t.activity : t.vaultUnlock}
              </Button>
            </div>
            {error ? <p className="mt-4 text-sm">{error}</p> : null}
            {!stats ? <p className="mt-6 text-sm text-muted">{t.loading}</p> : null}
            {stats ? (
              <>
                <dl className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-5">
                  <Stat label={t.visitors} value={stats.visitors} />
                  <Stat label={t.accounts} value={stats.accounts} />
                  <Stat label={t.verifiedUsers} value={stats.verified} />
                  <Stat label={t.projectCount} value={stats.projects} />
                  <Stat label={t.publishedCount} value={stats.published} />
                </dl>
                <section className="mt-8">
                  <h2 className="tight text-2xl">{t.activity}</h2>
                  {stats.activity.length === 0 ? <p className="mt-3 text-sm text-muted">{t.noActivity}</p> : null}
                  <ul className="mt-4 divide-y divide-line border-y border-line">
                    {stats.activity.map((item) => (
                      <li key={item.id} className="flex flex-wrap items-baseline justify-between gap-2 py-3 text-sm">
                        <span>
                          <span className="text-fg">{item.kind}</span>
                          <span className="text-muted"> · {item.detail}</span>
                        </span>
                        <time className="text-xs text-muted" dir="ltr">
                          {item.createdAt.replace("T", " ").slice(0, 16)}
                        </time>
                      </li>
                    ))}
                  </ul>
                </section>
                <section className="mt-10">
                  <h2 className="tight text-2xl">{t.projectsTitle}</h2>
                  <ul className="mt-4 space-y-3">
                    {stats.projectsList.map((project) => (
                      <li key={project.id} className="panel flex flex-wrap items-center justify-between gap-3 p-4">
                        <div>
                          <p className="tight text-lg">{project.title}</p>
                          <p className="mt-1 text-xs text-muted">
                            {project.kind} · {project.status} · {project.author || project.handle}
                          </p>
                        </div>
                        <Button variant="ghost" disabled={busy} onClick={() => void remove(project.id)}>
                          {t.delete}
                        </Button>
                      </li>
                    ))}
                  </ul>
                </section>
              </>
            ) : null}
          </div>
        )}
      </div>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="panel p-4">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="tight mt-2 text-3xl">{value}</dd>
    </div>
  );
}
