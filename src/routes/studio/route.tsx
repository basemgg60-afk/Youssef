import { useEffect, useState } from "react";
import { Link, Navigate, Outlet, createFileRoute, useMatchRoute } from "@tanstack/react-router";
import { RedirectToSignIn, UserButton } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { ensureProfile } from "@/lib/wasl/api";
import { getAccountState, type AccountState } from "@/lib/jahez/api";
import { writePrefs } from "@/lib/jahez/prefs";
import { useT } from "@/lib/jahez/i18n";
import { cn } from "@/lib/cn";
import { Onboarding } from "@/components/jahez/onboarding";

export const Route = createFileRoute("/studio")({
  head: () => ({ meta: [{ title: "الاستوديو — جاهز" }] }),
  component: StudioLayout,
});

function StudioLayout() {
  const t = useT();
  const { user, isPending } = useCurrentUserState();
  const userId = user?.id ?? null;
  const [account, setAccount] = useState<AccountState | null>(null);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const match = useMatchRoute();
  const links = [
    { to: "/studio", label: t.work, exact: true },
    { to: "/studio/new", label: t.newProject, exact: false },
    { to: "/studio/site", label: t.identity, exact: false },
    { to: "/studio/account", label: t.account, exact: false },
  ] as const;

  useEffect(() => {
    if (!userId) return;
    let live = true;
    ensureProfile({ data: { displayName: "", handle: "" } })
      .then(() => getAccountState())
      .then((state) => {
        if (!live) return;
        writePrefs({ locale: state.locale, theme: state.theme, tips: state.tips });
        setAccount(state);
        setReady(true);
      })
      .catch((err: unknown) => {
        if (!live) return;
        setError(err instanceof Error ? err.message : "تعذّر فتح الاستوديو.");
        setReady(true);
      });
    return () => {
      live = false;
    };
  }, [userId]);

  if (isPending) {
    return <main className="grid min-h-screen place-items-center text-sm text-muted">{t.loading}</main>;
  }
  if (!user) return <RedirectToSignIn />;
  if (ready && account && !account.emailVerified) return <Navigate to="/login" />;

  return (
    <div className="min-h-screen">
      <div className="mx-auto grid max-w-6xl md:grid-cols-[220px_1fr]">
        <aside className="border-b border-line px-4 py-4 md:min-h-screen md:border-b-0 md:border-e md:py-8">
          <Link to="/" viewTransition className="flex items-center gap-2">
            <img src="/brand/jahez-mark.jpg" alt="" className="size-9 rounded-control object-cover" />
            <span className="tight text-lg">{t.brand}</span>
          </Link>
          <p className="mt-2 flex items-center gap-2 text-xs text-muted">
            <span className="size-1.5 rounded-full bg-accent" />
            {t.connected}
          </p>
          <nav className="mt-4 flex gap-2 overflow-x-auto md:mt-8 md:flex-col">
            {links.map((link) => {
              const active = match({ to: link.to, fuzzy: !link.exact });
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  viewTransition
                  className={cn(
                    "inline-flex h-11 shrink-0 items-center rounded-control px-3 text-sm",
                    active ? "bg-raised text-fg" : "text-muted",
                  )}
                >
                  {link.label}
                </Link>
              );
            })}
            <Link to="/" viewTransition className="inline-flex h-11 shrink-0 items-center px-3 text-sm text-muted">
              {t.watch}
            </Link>
          </nav>
          <div className="mt-4 md:mt-10">
            <UserButton />
          </div>
        </aside>
        <div className="min-w-0 px-4 py-6 md:px-8 md:py-10">
          {error ? <p className="mb-4 text-sm text-muted">{error}</p> : null}
          {!ready || !account ? <p className="text-sm text-muted">{t.loading}</p> : null}
          {account && !account.onboarded ? (
            <Onboarding initial={account} onDone={setAccount} />
          ) : null}
          {account?.onboarded ? <Outlet /> : null}
        </div>
      </div>
    </div>
  );
}
