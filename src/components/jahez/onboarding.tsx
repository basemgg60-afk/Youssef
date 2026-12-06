import { useState } from "react";
import { completeOnboarding, updateEnvironment, type AccountState } from "@/lib/jahez/api";
import { writePrefs } from "@/lib/jahez/prefs";
import { useT } from "@/lib/jahez/i18n";
import { errMsg } from "@/lib/wasl/validate";
import { Button } from "@/components/ui/button";

type Setup = {
  locale: "ar" | "en";
  theme: "dark" | "light";
  craft: "html" | "python" | "godot" | "mix";
  level: "starter" | "builder" | "shipping";
  tips: boolean;
};

export function Onboarding({
  initial,
  replay,
  onDone,
}: {
  initial?: Partial<Setup>;
  replay?: boolean;
  onDone: (state: AccountState) => void;
}) {
  const t = useT();
  const [form, setForm] = useState<Setup>({
    locale: initial?.locale ?? "ar",
    theme: initial?.theme ?? "dark",
    craft: initial?.craft ?? "mix",
    level: initial?.level ?? "starter",
    tips: initial?.tips ?? true,
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const saved = replay ? await updateEnvironment({ data: form }) : await completeOnboarding({ data: form });
      writePrefs({ locale: form.locale, theme: form.theme, tips: form.tips });
      onDone(saved);
    } catch (err) {
      setError(errMsg(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="mx-auto max-w-xl">
      <p className="text-sm text-muted">{t.studio}</p>
      <h1 className="tight mt-2 text-4xl">{replay ? t.envTitle : t.onboardingTitle}</h1>
      <p className="mt-3 text-sm leading-6 text-muted">{replay ? t.envLead : t.onboardingLead}</p>
      <fieldset className="mt-8">
        <legend className="text-sm text-muted">{t.qCraft}</legend>
        <div className="mt-3 flex flex-wrap gap-2">
          {(["html", "python", "godot", "mix"] as const).map((craft) => (
            <Choice key={craft} active={form.craft === craft} onClick={() => setForm({ ...form, craft })}>
              {craft === "mix" ? t.mix : craft.toUpperCase()}
            </Choice>
          ))}
        </div>
      </fieldset>
      <fieldset className="mt-6">
        <legend className="text-sm text-muted">{t.qLevel}</legend>
        <div className="mt-3 flex flex-wrap gap-2">
          {(["starter", "builder", "shipping"] as const).map((level) => (
            <Choice key={level} active={form.level === level} onClick={() => setForm({ ...form, level })}>
              {t[level]}
            </Choice>
          ))}
        </div>
      </fieldset>
      <fieldset className="mt-6">
        <legend className="text-sm text-muted">{t.qLang}</legend>
        <div className="mt-3 flex gap-2">
          <Choice active={form.locale === "ar"} onClick={() => setForm({ ...form, locale: "ar" })}>
            العربية
          </Choice>
          <Choice active={form.locale === "en"} onClick={() => setForm({ ...form, locale: "en" })}>
            English
          </Choice>
        </div>
      </fieldset>
      <fieldset className="mt-6">
        <legend className="text-sm text-muted">{t.qTheme}</legend>
        <div className="mt-3 flex gap-2">
          <Choice active={form.theme === "dark"} onClick={() => setForm({ ...form, theme: "dark" })}>
            {t.night}
          </Choice>
          <Choice active={form.theme === "light"} onClick={() => setForm({ ...form, theme: "light" })}>
            {t.day}
          </Choice>
        </div>
      </fieldset>
      <fieldset className="mt-6">
        <legend className="text-sm text-muted">{t.qTips}</legend>
        <div className="mt-3 flex gap-2">
          <Choice active={form.tips} onClick={() => setForm({ ...form, tips: true })}>
            {t.tipsOn}
          </Choice>
          <Choice active={!form.tips} onClick={() => setForm({ ...form, tips: false })}>
            {t.tipsOff}
          </Choice>
        </div>
      </fieldset>
      {error ? <p className="mt-4 text-sm">{error}</p> : null}
      <Button type="submit" className="mt-6" disabled={busy}>
        {busy ? t.busy : replay ? t.saveEnv : t.continue}
      </Button>
    </form>
  );
}

function Choice({ active, children, onClick }: { active: boolean; children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        active
          ? "press h-11 rounded-control bg-accent px-4 text-sm text-accent-fg"
          : "press h-11 rounded-control border border-line px-4 text-sm text-muted"
      }
    >
      {children}
    </button>
  );
}
