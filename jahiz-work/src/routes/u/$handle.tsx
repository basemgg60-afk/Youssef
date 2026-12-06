import { createFileRoute, notFound } from "@tanstack/react-router";
import { getPublicByHandle } from "@/lib/wasl/api";
import { Gallery } from "@/components/wasl/gallery";

export const Route = createFileRoute("/u/$handle")({
  loader: async ({ params }) => {
    const data = await getPublicByHandle({ data: params.handle });
    if (!data) throw notFound();
    return data;
  },
  staleTime: 0,
  head: ({ loaderData }) => ({
    meta: [{ title: loaderData ? `${loaderData.profile.displayName} — جاهز` : "جاهز" }],
  }),
  component: HandlePage,
});

function HandlePage() {
  const data = Route.useLoaderData();
  return <Gallery profile={data.profile} projects={data.projects} counts={data.counts} />;
}
