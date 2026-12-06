import { useEffect, type ReactNode } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { recordVisit } from "@/lib/jahez/api";
import { PrefsProvider } from "@/lib/jahez/i18n";
import { Assistant } from "./assistant";
import { IntroOverlay } from "./intro";

export function JahezShell({ children }: { children: ReactNode }) {
  return (
    <PrefsProvider>
      <IntroOverlay />
      <GuestGate />
      <VisitPing />
      <Assistant />
      {children}
    </PrefsProvider>
  );
}

function VisitPing() {
  useEffect(() => {
    const key = "jahez-visit";
    let id = "";
    try {
      id = sessionStorage.getItem(key) || crypto.randomUUID();
      sessionStorage.setItem(key, id);
    } catch {
      return;
    }
    void recordVisit({ data: id }).catch(() => undefined);
  }, []);
  return null;
}

function GuestGate() {
  const navigate = useNavigate();
  const path = useRouterState({ select: (state) => state.location.pathname });
  const { user, isPending } = useCurrentUserState();

  useEffect(() => {
    if (isPending || user) return;
    if (path !== "/") return;
    const go = () => {
      try {
        if (sessionStorage.getItem("jahez-intro") !== "1") return;
      } catch {
        return;
      }
      void navigate({ to: "/login" });
    };
    go();
    window.addEventListener("jahez-intro-done", go);
    return () => window.removeEventListener("jahez-intro-done", go);
  }, [isPending, navigate, path, user]);

  return null;
}
