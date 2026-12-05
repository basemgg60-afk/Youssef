import { useState } from "react";
import { updateMyProfile } from "@/lib/wasl/api";
import type { MyProfile, ProfileInput } from "@/lib/wasl/types";
import { LIMITS, errMsg } from "@/lib/wasl/validate";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/field";

export function SiteForm({ profile }: { profile: MyProfile }) {
  const [form, setForm] = useState<ProfileInput>({
    handle: profile.handle,
    displayName: profile.displayName,
    headline: profile.headline,
    bio: profile.bio,
    location: profile.location,
    statusLine: profile.statusLine,
    focus: profile.focus,
  });
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  function patch(partial: Partial<ProfileInput>) {
    setForm((current) => ({ ...current, ...partial }));
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setNote("");
    try {
      await updateMyProfile({ data: form });
      setNote("تم الحفظ. المعرض يعرض هذا النص الآن.");
    } catch (error) {
      setNote(errMsg(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={(event) => void onSubmit(event)} className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
      <div className="space-y-5">
        <div>
          <Label htmlFor="displayName">الاسم في المعرض</Label>
          <Input id="displayName" value={form.displayName} maxLength={LIMITS.displayName} onChange={(e) => patch({ displayName: e.target.value })} required />
        </div>
        <div>
          <Label htmlFor="headline">السطر الرئيسي</Label>
          <Textarea id="headline" value={form.headline} maxLength={LIMITS.headline} onChange={(e) => patch({ headline: e.target.value })} required />
        </div>
        <div>
          <Label htmlFor="bio">النبذة</Label>
          <Textarea id="bio" className="min-h-40" value={form.bio} maxLength={LIMITS.bio} onChange={(e) => patch({ bio: e.target.value })} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="statusLine">سطر الحالة</Label>
            <Input id="statusLine" value={form.statusLine} maxLength={LIMITS.statusLine} onChange={(e) => patch({ statusLine: e.target.value })} />
          </div>
          <div>
            <Label htmlFor="location">المكان</Label>
            <Input id="location" value={form.location} maxLength={LIMITS.location} onChange={(e) => patch({ location: e.target.value })} />
          </div>
        </div>
        <div>
          <Label htmlFor="focus">سطر التركيز</Label>
          <Input id="focus" value={form.focus} maxLength={LIMITS.focus} onChange={(e) => patch({ focus: e.target.value })} />
        </div>
        <div>
          <Label htmlFor="handle">رابط المعرض</Label>
          <Input
            id="handle"
            dir="ltr"
            className="text-left"
            value={form.handle}
            maxLength={24}
            onChange={(e) => patch({ handle: e.target.value.toLowerCase() })}
            required
          />
          <p className="mt-2 text-xs text-muted">
            {profile.isPrimary ? "معرضك هو الصفحة الرئيسية، وهذا الرابط نسخة منه." : "معرضك على هذا الرابط."} /u/{form.handle}
          </p>
        </div>
        <Button type="submit" disabled={saving}>
          {saving ? "يحفظ…" : "احفظ هوية المعرض"}
        </Button>
        {note ? <p className="text-sm text-muted">{note}</p> : null}
      </div>
      <aside className="lg:sticky lg:top-6 lg:self-start">
        <p className="mb-3 text-xs text-muted">كما سيظهر في المعرض</p>
        <div className="panel p-6">
          <p className="flex items-center gap-2 text-sm text-muted">
            <span className="size-1.5 rounded-full bg-accent" />
            {form.statusLine || "المعرض"}
          </p>
          <h2 className="tight mt-4 text-4xl">{form.displayName || "الاسم"}</h2>
          <p className="mt-4 text-muted">{form.headline || "السطر الرئيسي"}</p>
          {form.focus ? <p className="mt-4 text-sm text-muted">{form.focus}</p> : null}
        </div>
      </aside>
    </form>
  );
}
