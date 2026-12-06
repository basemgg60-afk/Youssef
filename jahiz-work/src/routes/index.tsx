import { createFileRoute } from "@tanstack/react-router";
import { getPublicGallery } from "@/lib/wasl/api";
import { homeView } from "@/components/wasl/gallery";

export const Route = createFileRoute("/")({
  loader: () => getPublicGallery(),
  staleTime: 0,
  component: Home,
});

function Home() {
  const data = Route.useLoaderData();
  return homeView(data);
}
