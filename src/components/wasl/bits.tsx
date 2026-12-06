import { useEffect, useState, type ReactNode, type RefObject } from "react";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { Link } from "@tanstack/react-router";
import { DirectionToggle, JahizBrand } from "@/components/brand/brand-experience";
import { Box, FileCode, Terminal } from "lucide-react";
import type { Kind, ProjectCard } from "@/lib/wasl/types";
import { KIND_LABEL } from "@/lib/wasl/types";
import { cn } from "@/lib/cn";
import { Eye } from "lucide-react";
import { ProjectViewer } from "./project-viewer";

export function CountUp({ value }: { value: number }) {
  const reduced = useReducedMotion();
  const [n, setN] = useState(reduced ? value : 0);

  useEffect(() => {
    if (reduced) {
      setN(value);
      return;
    }
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 640);
      const eased = 1 - (1 - t) ** 4;
      setN(Math.round(value * eased));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [reduced, value]);

  return <span>{n}</span>;
}

export function HeroMesh({ target }: { target: RefObject<HTMLElement | null> }) {
  const [live, setLive] = useState(false);
  useEffect(() => setLive(true), []);
  if (!live) return <div aria-hidden className="mesh" />;
  return <LiveMesh target={target} />;
}

function LiveMesh({ target }: { target: RefObject<HTMLElement | null> }) {
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target,
    offset: ["start start", "end start"],
  });
  const y = useTransform(scrollYProgress, [0, 1], [0, 90]);
  if (reduced) return <div aria-hidden className="mesh" />;
  return <motion.div aria-hidden className="mesh" style={{ y }} />;
}

export function Glyph({ seed, className }: { seed: string; className?: string }) {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) hash = (hash * 33 + seed.charCodeAt(i)) >>> 0;
  const bars = [0, 1, 2, 3, 4].map((i) => 12 + ((hash >> (i * 3)) & 7) * 4);
  return (
    <svg viewBox="0 0 108 40" className={className} aria-hidden>
      {bars.map((height, i) => (
        <rect key={i} x={4 + i * 22} y={40 - height} width="8" height={height} rx="1" fill="currentColor" />
      ))}
    </svg>
  );
}

const ICONS = { html: FileCode, python: Terminal, godot: Box } as const;

export function KindMark({ kind, className }: { kind: Kind; className?: string }) {
  const Icon = ICONS[kind];
  return <Icon className={className ?? "size-4"} aria-hidden />;
}

export function Paragraphs({ text, className }: { text: string; className?: string }) {
  const parts = text.split(/\n+/).map((part) => part.trim()).filter(Boolean);
  if (!parts.length) return null;
  return (
    <div className={cn("space-y-4 text-lg leading-relaxed", className)}>
      {parts.map((part, index) => (
        <p key={index}>{part}</p>
      ))}
    </div>
  );
}

export function TopBar({ action }: { action?: ReactNode }) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
        <JahizBrand />
        <nav className="flex items-center gap-2 text-sm">
          <DirectionToggle />
          <a href="#work" className="hidden h-11 items-center px-2 text-muted sm:inline-flex">
            الأعمال
          </a>
          <a href="#about" className="hidden h-11 items-center px-2 text-muted sm:inline-flex">
            عن المعرض
          </a>
          {action}
        </nav>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-8 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
        <p>جاهز · ارفع مشروعك واعرضه بثقة</p>
        <Link to="/studio" viewTransition className="text-fg">
          الاستوديو
        </Link>
      </div>
    </footer>
  );
}

export function ProjectGrid({ projects }: { projects: ProjectCard[] }) {
  const [selected, setSelected] = useState<string | null>(null);
  return (
    <>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-6">
        {projects.map((project, index) => (
          <article
            key={project.id}
            className={cn(
              "panel panel-hot group flex min-h-52 flex-col justify-between p-5",
              projects.length === 1
                ? "md:col-span-6"
                : index === 0
                  ? "md:col-span-4 md:min-h-72"
                  : "md:col-span-2",
            )}
          >
            <div className="flex items-start justify-between gap-3">
              <span className="nudge inline-flex items-center gap-2 text-xs text-muted">
                <KindMark kind={project.kind} />
                <span dir="ltr">{KIND_LABEL[project.kind]}</span>
              </span>
              <Glyph seed={project.slug} className="h-8 w-24 text-fg/20" />
            </div>
            <div>
              <h3 className="tight mt-8 text-2xl" style={{ viewTransitionName: `card-${project.slug}` }}>{project.title}</h3>
              <p className="mt-2 line-clamp-3 text-sm leading-6 text-muted">{project.summary}</p>
              <p className="mt-4 text-xs text-muted">{[project.year, project.roleLabel].filter(Boolean).join(" · ") || "عمل منشور"}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" onClick={() => setSelected(project.slug)} className="inline-flex h-10 items-center gap-2 rounded-control bg-accent px-4 text-sm font-medium text-black">
                  <Eye size={16} /> معاينة داخل الصفحة
                </button>
                <Link to="/work/$slug" params={{ slug: project.slug }} viewTransition className="inline-flex h-10 items-center rounded-control border border-line px-4 text-sm text-fg">التفاصيل</Link>
              </div>
            </div>
          </article>
        ))}
      </div>
      {selected ? <ProjectViewer slug={selected} onClose={() => setSelected(null)} /> : null}
    </>
  );
}
