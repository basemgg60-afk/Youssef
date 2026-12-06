import { createFileRoute } from "@tanstack/react-router";
import type { Kind } from "@/lib/wasl/types";
import { ProjectForm, emptyProject } from "@/components/wasl/project-form";

type Search = { kind: Kind };

export const Route = createFileRoute("/studio/new")({
  validateSearch: (search: Record<string, unknown>): Search => ({
    kind: search.kind === "python" || search.kind === "godot" ? search.kind : "html",
  }),
  component: NewProject,
});

function NewProject() {
  const { kind } = Route.useSearch();
  return (
    <div>
      <p className="text-sm text-muted">عمل جديد</p>
      <h1 className="tight mt-1 mb-8 text-4xl">ارفعه، ثم انشره</h1>
      <ProjectForm key={kind} initial={emptyProject(kind)} />
    </div>
  );
}
