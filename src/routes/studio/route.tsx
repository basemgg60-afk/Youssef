import { useEffect, useState } from "react";
import { Link, Outlet, createFileRoute, useMatchRoute } from "@tanstack/react-router";
import { RedirectToSignIn, UserButton } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { ensureProfile } from "@/lib/wasl/api";
import { cn } from "@/lib/cn";
import { JahizBrand, DirectionToggle } from "@/components/brand/brand-experience";

export const Route = createFileRoute("/studio")({
  head: () => ({ meta: [{ title: "الاستوديو — جاهز" }] }),
  component: StudioLayout,
});

const LINKS = [
  { to: "/studio", label: "الأعمال", exact: true },
  { to: "/studio/site", label: "هوية المعرض", exact: false },
  { to: "/studio/new", label: "عمل جديد", exact: false },
] as const;

function StudioLayout() {
  const { user, isPending } = useCurrentUserState();
  const userId = user?.id ?? null;
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const match = useMatchRoute();

  useEffect(() => {
    if (!userId) return;
    let live = true;
    ensureProfile({ data: { displayName: "", handle: "" } })
      .then(() => {
        if (live) setReady(true);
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
    return <main className="grid min-h-screen place-items-center text-sm text-muted">يحضّر الاستوديو…</main>;
  }
  if (!user) return <RedirectToSignIn />;

  return (
    <div className="min-h-screen">
      <div className="mx-auto grid max-w-6xl md:grid-cols-[220px_1fr]">
        <aside className="border-b border-line px-4 py-4 md:min-h-screen md:border-b-0 md:border-e md:py-8">
          <div className="flex items-center justify-between gap-2"><JahizBrand /><DirectionToggle /></div>
          <p className="mt-1 flex items-center gap-2 text-xs text-muted">
            <span className="size-1.5 rounded-full bg-accent" />
            متصل بالمعرض
          </p>
          <nav className="mt-4 flex gap-2 overflow-x-auto md:mt-8 md:flex-col">
            {LINKS.map((link) => {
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
              شاهد المعرض
            </Link>
          </nav>
          <div className="mt-4 md:mt-10">
            <UserButton />
          </div>
        </aside>
        <div className="min-w-0 px-4 py-6 md:px-8 md:py-10">
          {error ? <p className="mb-4 text-sm text-muted">{error}</p> : null}
          {ready ? <Outlet /> : <p className="text-sm text-muted">يحضّر غرفتك…</p>}
        </div>
      </div>
    </div>
  );
}
