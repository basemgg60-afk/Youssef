import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { getMine } from "@/lib/wasl/api";
import type { StudioProject } from "@/lib/wasl/types";
import { errMsg } from "@/lib/wasl/validate";
import { ProjectForm } from "@/components/wasl/project-form";

export const Route = createFileRoute("/studio/$id")({
  component: EditProject,
});

function EditProject() {
  const { id } = Route.useParams();
  const [project, setProject] = useState<StudioProject | null>(null);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    getMine({ data: id })
      .then((row) => {
        if (!live) return;
        if (!row) setMissing(true);
        else setProject(row);
      })
      .catch((err: unknown) => {
        if (live) setError(errMsg(err));
      });
    return () => {
      live = false;
    };
  }, [id]);

  return (
    <div>
      <p className="text-sm text-muted">تعديل</p>
      <h1 className="tight mt-1 mb-8 text-4xl">{project?.title || "العمل"}</h1>
      {error ? <p className="text-sm text-muted">{error}</p> : null}
      {missing ? <p className="text-sm text-muted">هذا العمل غير موجود في استوديوك.</p> : null}
      {!project && !missing && !error ? <p className="text-sm text-muted">يحمّل العمل…</p> : null}
      {project ? (
        <ProjectForm
          projectId={project.id}
          slug={project.slug}
          initial={{
            title: project.title,
            summary: project.summary,
            body: project.body,
            kind: project.kind,
            status: project.status,
            featured: project.featured,
            source: project.source,
            embedUrl: project.embedUrl,
            year: project.year,
            roleLabel: project.roleLabel,
          }}
        />
      ) : null}
    </div>
  );
}
