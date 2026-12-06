import { saveProject } from "@/lib/wasl/api";
import type { ProjectInput, Status } from "@/lib/wasl/types";
import { saveSourceChunk } from "./api";

const CHUNK = 20_000;

export async function persistProject(
  form: ProjectInput,
  projectId: string | undefined,
  onProgress: (ratio: number) => void,
) {
  const summary = form.summary || form.title;
  if (form.source.length <= CHUNK) {
    onProgress(0.35);
    const saved = await saveProject({ data: { ...form, summary, id: projectId } });
    onProgress(1);
    return saved;
  }
  let id = projectId;
  const total = form.source.length;
  let last: { id: string; slug: string; status: Status } = {
    id: id ?? "",
    slug: "",
    status: "draft",
  };
  for (let offset = 0; offset < total; offset += CHUNK) {
    const chunk = form.source.slice(offset, offset + CHUNK);
    const done = offset + chunk.length >= total;
    last = await saveSourceChunk({
      data: {
        id,
        offset,
        chunk,
        done,
        title: form.title,
        summary,
        body: form.body,
        kind: form.kind,
        status: form.status,
        featured: form.featured,
        embedUrl: form.embedUrl,
        year: form.year,
        roleLabel: form.roleLabel,
      },
    });
    id = last.id;
    onProgress((offset + chunk.length) / total);
  }
  return last;
}
