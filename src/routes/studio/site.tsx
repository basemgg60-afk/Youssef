import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { getMyProfile } from "@/lib/wasl/api";
import type { MyProfile } from "@/lib/wasl/types";
import { errMsg } from "@/lib/wasl/validate";
import { SiteForm } from "@/components/wasl/site-form";

export const Route = createFileRoute("/studio/site")({
  component: SitePage,
});

function SitePage() {
  const [profile, setProfile] = useState<MyProfile | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    getMyProfile()
      .then((row) => {
        if (live) setProfile(row);
      })
      .catch((err: unknown) => {
        if (live) setError(errMsg(err));
      });
    return () => {
      live = false;
    };
  }, []);

  return (
    <div>
      <p className="text-sm text-muted">هوية المعرض</p>
      <h1 className="tight mt-1 mb-8 text-4xl">النص الذي يراه الناس</h1>
      {error ? <p className="text-sm text-muted">{error}</p> : null}
      {profile ? <SiteForm profile={profile} /> : <p className="text-sm text-muted">يحمّل الهوية…</p>}
    </div>
  );
}
