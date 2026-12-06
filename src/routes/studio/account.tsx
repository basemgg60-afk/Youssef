import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { authClient } from "@/lib/auth/client";
import { getAccountState, setAvatar, type AccountState } from "@/lib/jahez/api";
import { useT } from "@/lib/jahez/i18n";
import { errMsg } from "@/lib/wasl/validate";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/field";
import { Onboarding } from "@/components/jahez/onboarding";

export const Route = createFileRoute("/studio/account")({
  component: AccountPage,
});

function AccountPage() {
  const t = useT();
  const [account, setAccount] = useState<AccountState | null>(null);
  const [replay, setReplay] = useState(false);
  const [note, setNote] = useState("");
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    getAccountState()
      .then((row) => {
        if (live) setAccount(row);
      })
      .catch((err: unknown) => {
        if (live) setNote(errMsg(err));
      });
    return () => {
      live = false;
    };
  }, []);

  async function onAvatar(file: File) {
    setBusy(true);
    setNote("");
    try {
      const dataUrl = await shrinkImage(file);
      await setAvatar({ data: { dataUrl } });
      setAccount((row) => (row ? { ...row, avatarUrl: dataUrl } : row));
    } catch (err) {
      setNote(errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  async function clearAvatar() {
    setBusy(true);
    try {
      await setAvatar({ data: { dataUrl: "" } });
      setAccount((row) => (row ? { ...row, avatarUrl: "" } : row));
    } catch (err) {
      setNote(errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  async function changePassword(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setNote("");
    try {
      const client = authClient as {
        changePassword?: (input: {
          currentPassword: string;
          newPassword: string;
          revokeOtherSessions: boolean;
        }) => Promise<{ error?: { message?: string } | null }>;
      };
      if (!client.changePassword) throw new Error("تغيير كلمة السر غير متاح الآن.");
      const result = await client.changePassword({
        currentPassword: current,
        newPassword: next,
        revokeOtherSessions: false,
      });
      if (result.error) throw new Error(result.error.message || "تعذّر التغيير.");
      setCurrent("");
      setNext("");
      setNote(t.passwordChanged);
    } catch (err) {
      setNote(errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  if (!account) return <p className="text-sm text-muted">{t.loading}</p>;

  return (
    <div className="space-y-10">
      <div>
        <p className="text-sm text-muted">{t.account}</p>
        <h1 className="tight mt-1 text-4xl">{account.displayName}</h1>
        <p className="mt-2 text-sm text-muted" dir="ltr">
          {account.email}
        </p>
      </div>
      <section className="panel p-5">
        <h2 className="tight text-2xl">{t.avatar}</h2>
        <p className="mt-2 text-sm text-muted">{t.avatarHint}</p>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          {account.avatarUrl ? (
            <img src={account.avatarUrl} alt="" className="size-16 rounded-full object-cover" />
          ) : (
            <span className="grid size-16 place-items-center rounded-full border border-line text-sm text-muted">
              {account.displayName.slice(0, 1)}
            </span>
          )}
          <label className="press inline-flex h-11 cursor-pointer items-center rounded-control border border-line px-4 text-sm">
            {t.chooseFile}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void onAvatar(file);
              }}
            />
          </label>
          {account.avatarUrl ? (
            <Button variant="ghost" disabled={busy} onClick={() => void clearAvatar()}>
              {t.removeAvatar}
            </Button>
          ) : null}
        </div>
      </section>
      {replay ? (
        <Onboarding
          replay
          initial={account}
          onDone={(state) => {
            setAccount(state);
            setReplay(false);
          }}
        />
      ) : (
        <Button variant="quiet" onClick={() => setReplay(true)}>
          {t.replay}
        </Button>
      )}
      <form onSubmit={(event) => void changePassword(event)} className="panel max-w-md space-y-4 p-5">
        <h2 className="tight text-2xl">{t.security}</h2>
        <div>
          <Label htmlFor="current">{t.currentPassword}</Label>
          <Input id="current" type="password" dir="ltr" value={current} onChange={(event) => setCurrent(event.target.value)} required />
        </div>
        <div>
          <Label htmlFor="next">{t.newPassword}</Label>
          <Input id="next" type="password" dir="ltr" value={next} minLength={8} onChange={(event) => setNext(event.target.value)} required />
        </div>
        <Button type="submit" disabled={busy}>
          {t.changePassword}
        </Button>
      </form>
      {note ? <p className="text-sm text-muted">{note}</p> : null}
    </div>
  );
}

async function shrinkImage(file: File) {
  if (!file.type.startsWith("image/")) throw new Error("استخدم صورة.");
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 512 / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("تعذّر تجهيز الصورة.");
  ctx.drawImage(bitmap, 0, 0, width, height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
  if (!blob) throw new Error("تعذّر تجهيز الصورة.");
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("تعذّر قراءة الصورة."));
    reader.readAsDataURL(blob);
  });
  if (dataUrl.length > 180_000) throw new Error("الصورة أكبر من اللازم.");
  return dataUrl;
}
