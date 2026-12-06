import { createFileRoute, notFound } from "@tanstack/react-router";
import { getPublicWork } from "@/lib/wasl/api";
import { WorkArticle } from "@/components/wasl/gallery";

export const Route = createFileRoute("/work/$slug")({
  loader: async ({ params }) => {
    const work = await getPublicWork({ data: params.slug });
    if (!work) throw notFound();
    return work;
  },
  staleTime: 0,
  head: ({ loaderData }) => ({
    meta: [{ title: loaderData ? `${loaderData.title} — جاهز` : "جاهز" }],
  }),
  component: WorkPage,
});

function WorkPage() {
  const work = Route.useLoaderData();
  return <WorkArticle work={work} />;
}
