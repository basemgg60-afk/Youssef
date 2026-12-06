import { useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import type { Counts, HomePayload, Kind, ProjectCard, PublicProfile, PublicWork } from "@/lib/wasl/types";
import { KIND_LABEL } from "@/lib/wasl/types";
import { useT } from "@/lib/jahez/i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { ProjectViewer } from "@/components/jahez/viewer";
import {
  CountUp,
  Footer,
  Glyph,
  HeroMesh,
  KindMark,
  Paragraphs,
  ProjectGrid,
  TopBar,
} from "./bits";

function Stats({ items }: { items: { value: number; label: string }[] }) {
  return (
    <dl className="mt-12 grid grid-cols-3 gap-3 border-t border-line pt-6">
      {items.map((item) => (
        <div key={item.label}>
          <dt className="text-sm text-muted">{item.label}</dt>
          <dd className="tight mt-2 text-3xl md:text-4xl">
            <CountUp value={item.value} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

function StudioLink() {
  const t = useT();
  return (
    <Button asChild>
      <Link to="/studio" viewTransition>
        {t.openStudio}
      </Link>
    </Button>
  );
}

export function Intro() {
  const t = useT();
  const heroRef = useRef<HTMLElement>(null);
  return (
    <div className="min-h-screen">
      <TopBar action={<StudioLink />} />
      <section ref={heroRef} className="relative overflow-hidden">
        <div className="grid-fade pointer-events-none absolute inset-0" />
        <HeroMesh target={heroRef} />
        <div className="relative mx-auto max-w-6xl px-4 pt-16 pb-14 md:pt-24 md:pb-20">
          <div className="stagger max-w-3xl">
            <p className="text-xs tracking-[0.35em] text-muted">{t.latin}</p>
            <h1 className="display shine mt-4">{t.brand}</h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted md:text-xl">{t.tagline}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <StudioLink />
              <Button variant="ghost" asChild>
                <a href="#work">{t.work}</a>
              </Button>
            </div>
          </div>
        </div>
      </section>

      <section id="work" className="bg-surface">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-3 px-4 py-16 md:grid-cols-6">
          <article className="panel p-6 md:col-span-4 md:p-8">
            <div className="flex items-center gap-3 text-sm">
              <span className="tight">الاستوديو</span>
              <span className="bridge" />
              <span className="tight">المعرض</span>
            </div>
            <h2 className="tight mt-6 text-3xl md:text-4xl">{t.tagline}</h2>
            <ul className="mt-8 divide-y divide-line border-y border-line">
              {(
                [
                  ["html", t.kindHtml],
                  ["python", t.kindPython],
                  ["godot", t.kindGodot],
                ] as const
              ).map(([kind, hint]) => (
                <li key={kind} className="group flex items-center gap-3 py-4">
                  <span className="nudge grid size-11 place-items-center rounded-control border border-line">
                    <KindMark kind={kind} />
                  </span>
                  <div>
                    <p className="tight text-base" dir="ltr">
                      {KIND_LABEL[kind]}
                    </p>
                    <p className="text-sm text-muted">{hint}</p>
                  </div>
                </li>
              ))}
            </ul>
          </article>

          <article className="panel flex flex-col justify-between p-6 md:col-span-2">
            <div>
              <p className="text-sm text-muted">{t.privateRoom}</p>
              <h2 className="tight mt-3 text-3xl">{t.locked}</h2>
              <p className="mt-3 text-sm leading-6 text-muted">
                اسم مستخدم وكلمة سر. المسودات لا يراها أحد. زر النشر هو الباب إلى المعرض.
              </p>
            </div>
            <div className="mt-8">
              <StudioLink />
            </div>
          </article>

          <article id="about" className="panel p-6 md:col-span-3">
            <p className="font-mono text-xs text-muted">01 — 03</p>
            <ol className="mt-4 space-y-4">
              {[
                ["ادخل الاستوديو", t.stepIn],
                ["ارفع العمل", t.stepBuild],
                ["انشر", t.stepShip],
              ].map(([title, body], index) => (
                <li key={title} className="flex gap-3">
                  <span className="font-mono text-xs text-muted">0{index + 1}</span>
                  <div>
                    <p className="tight">{title}</p>
                    <p className="text-sm text-muted">{body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </article>

          <article className="panel p-6 md:col-span-3">
            <h2 className="tight text-2xl">عدّل المعرض من الاستوديو</h2>
            <p className="mt-3 text-sm leading-6 text-muted">
              الاسم، السطر الرئيسي، النبذة، والحالة. تكتبها مرة في هوية المعرض، والصفحة العامة تتغير. من غير ملفات ومن غير نشر يدوي للواجهة.
            </p>
            <Glyph seed="wasl" className="mt-8 h-10 w-28 text-fg/25" />
          </article>
        </div>
      </section>
      <Footer />
    </div>
  );
}

function OwnerHint({ ownerId }: { ownerId: string }) {
  const { user, isPending } = useCurrentUserState();
  if (isPending || !user || user.id !== ownerId) return null;
  return (
    <div className="border-b border-line">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
        <p className="text-muted">أنت ترى المعرض كما يراه الناس.</p>
        <Link to="/studio" viewTransition className="text-fg">
          عدّل من الاستوديو
        </Link>
      </div>
    </div>
  );
}

export function Gallery({
  profile,
  projects,
  counts,
  others = [],
}: {
  profile: PublicProfile;
  projects: ProjectCard[];
  counts: Counts;
  others?: { handle: string; displayName: string }[];
}) {
  const t = useT();
  const heroRef = useRef<HTMLElement>(null);
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<Kind | "all">("all");
  const [openSlug, setOpenSlug] = useState<string | null>(null);
  const kinds = new Set(projects.map((project) => project.kind)).size;
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projects.filter((project) => {
      if (kind !== "all" && project.kind !== kind) return false;
      if (!q) return true;
      return `${project.title} ${project.summary}`.toLowerCase().includes(q);
    });
  }, [kind, projects, query]);
  return (
    <div className="min-h-screen">
      <TopBar
        action={
          <Button variant="ghost" asChild>
            <Link to="/studio" viewTransition>
              الاستوديو
            </Link>
          </Button>
        }
      />
      <OwnerHint ownerId={profile.userId} />
      <section ref={heroRef} className="relative overflow-hidden">
        <HeroMesh target={heroRef} />
        <div className="relative mx-auto max-w-6xl px-4 pt-16 pb-14 md:pt-24">
          <div className="stagger max-w-3xl">
            {profile.avatarUrl ? (
              <img src={profile.avatarUrl} alt="" className="mb-4 size-16 rounded-full object-cover" />
            ) : null}
            <p className="flex items-center gap-2 text-sm text-muted">
              <span className="size-1.5 rounded-full bg-accent" />
              {profile.statusLine || "المعرض"}
            </p>
            <h1 className="display shine mt-4">{profile.displayName}</h1>
            <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted md:text-xl">{profile.headline}</p>
            {profile.focus ? <p className="mt-4 text-sm text-muted">{profile.focus}</p> : null}
          </div>
          <Stats
            items={[
              { value: counts.published, label: "منشور" },
              { value: kinds, label: "أنواع" },
              { value: projects.filter((project) => project.featured).length, label: "مختار" },
            ]}
          />
        </div>
      </section>
      <section id="work" className="bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-16">
          <h2 className="tight mb-4 text-3xl">{t.projectsTitle}</h2>
          <p className="mb-6 max-w-xl text-sm text-muted">{t.projectsLead}</p>
          <Input value={query} placeholder={t.search} onChange={(event) => setQuery(event.target.value)} />
          <div className="mt-3 mb-8 flex flex-wrap gap-2">
            {(["all", "html", "python", "godot"] as const).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setKind(item)}
                className={
                  kind === item
                    ? "h-11 rounded-control bg-accent px-3 text-sm text-accent-fg"
                    : "h-11 rounded-control border border-line px-3 text-sm text-muted"
                }
              >
                {item === "all" ? t.all : KIND_LABEL[item]}
              </button>
            ))}
          </div>
          {visible.length ? (
            <ProjectGrid projects={visible} onOpen={setOpenSlug} />
          ) : (
            <div className="panel p-8">
              <p className="tight text-2xl">{projects.length ? t.empty : t.emptyPublished}</p>
            </div>
          )}
        </div>
      </section>
      <section id="about">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-16 md:grid-cols-[0.8fr_1.2fr]">
          <h2 className="tight text-3xl">عن المعرض</h2>
          <div>
            <Paragraphs text={profile.bio} />
            {profile.location ? <p className="mt-6 text-sm text-muted">{profile.location}</p> : null}
          </div>
        </div>
      </section>
      {others.length ? (
        <div className="mx-auto max-w-6xl px-4 pb-10 text-sm text-muted">
          معارض أخرى:{" "}
          {others.map((other) => (
            <Link
              key={other.handle}
              to="/u/$handle"
              params={{ handle: other.handle }}
              className="me-3 text-fg"
            >
              {other.displayName}
            </Link>
          ))}
        </div>
      ) : null}
      <Footer />
    </div>
  );
}

export function homeView(data: HomePayload) {
  if (data.mode === "intro") return <Intro />;
  return (
    <Gallery
      profile={data.profile}
      projects={data.projects}
      counts={data.counts}
      others={data.others}
    />
  );
}

export function WorkArticle({ work }: { work: PublicWork }) {
  return (
    <div className="min-h-screen">
      <TopBar
        action={
          <Button variant="ghost" asChild>
            <Link to="/" viewTransition>
              المعرض
            </Link>
          </Button>
        }
      />
      <article className="mx-auto max-w-6xl px-4 py-12 md:py-16">
        <p className="text-sm text-muted">
          <span dir="ltr">{KIND_LABEL[work.kind]}</span>
          {work.year ? ` · ${work.year}` : ""}
          {work.roleLabel ? ` · ${work.roleLabel}` : ""}
        </p>
        <h1 className="tight mt-3 text-4xl md:text-6xl" style={{ viewTransitionName: `card-${work.slug}` }}>
          {work.title}
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-muted">{work.summary}</p>
        <div className="mt-10">
          <ProjectViewer work={work} mode="inline" />
        </div>
        {work.body ? (
          <div className="mt-12 max-w-2xl">
            <Paragraphs text={work.body} />
          </div>
        ) : null}
        <p className="mt-12 text-sm text-muted">
          <Link to="/u/$handle" params={{ handle: work.handle }} className="text-fg">
            {work.author}
          </Link>
        </p>
      </article>
    </div>
  );
}
