import { useState } from "react";
import { Link, Navigate, createFileRoute } from "@tanstack/react-router";
import { authClient } from "@/lib/auth/client";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { ensureProfile } from "@/lib/wasl/api";
import { parseUsername, studioEmail } from "@/lib/wasl/validate";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/field";

export const Route = createFileRoute("/login")({
  head: () => ({ meta: [{ title: "دخول الاستوديو — وصل" }] }),
  component: LoginPage,
});

function translate(message: string | undefined, mode: "in" | "up") {
  const text = (message ?? "").toLowerCase();
  if (text.includes("password") && (text.includes("short") || text.includes("least") || text.includes("8"))) {
    return "كلمة السر من ٨ أحرف على الأقل.";
  }
  if (text.includes("exist") || text.includes("already")) {
    return "اسم المستخدم مستخدم. ادخل، أو اختر اسمًا آخر.";
  }
  if (text.includes("invalid") || text.includes("credential") || text.includes("password")) {
    return mode === "in" ? "اسم المستخدم أو كلمة السر غير صحيحة." : "تعذّر فتح الحساب. راجع البيانات.";
  }
  if (text.includes("origin")) return "المتصفح رفض الطلب. أعد المحاولة من هذه الصفحة.";
  return mode === "in" ? "تعذّر الدخول." : "تعذّر فتح الحساب.";
}

function LoginPage() {
  const { user, isPending } = useCurrentUserState();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (isPending) {
    return <main className="grid min-h-screen place-items-center bg-bg text-sm text-muted">يحضّر الدخول…</main>;
  }
  if (user) return <Navigate to="/studio" />;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const usernameError = parseUsername(username);
    if (usernameError) {
      setError(usernameError);
      return;
    }
    if (password.length < 8 || password.length > 128) {
      setError("كلمة السر من ٨ إلى ١٢٨ حرفًا.");
      return;
    }
    const name = username.trim().toLowerCase();
    const email = studioEmail(name);
    setBusy(true);
    setError("");
    try {
      if (mode === "up") {
        const created = await authClient.signUp.email({
          email,
          password,
          name: displayName.trim() || name,
        });
        if (created.error) {
          setError(translate(created.error.message, "up"));
          setBusy(false);
          return;
        }
        const session = await authClient.getSession();
        if (!session.data?.user) {
          const signed = await authClient.signIn.email({ email, password });
          if (signed.error) {
            setError("الحساب جاهز. ادخل بكلمة السر.");
            setMode("in");
            setBusy(false);
            return;
          }
        }
      } else {
        const signed = await authClient.signIn.email({ email, password });
        if (signed.error) {
          setError(translate(signed.error.message, "in"));
          setBusy(false);
          return;
        }
      }
      await ensureProfile({
        data: { displayName: displayName.trim(), handle: name },
      });
      window.location.assign("/studio");
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذّر الدخول.");
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-screen bg-bg lg:grid-cols-2">
      <section className="relative hidden overflow-hidden border-e border-line lg:block">
        <div className="mesh" />
        <div className="relative flex h-full flex-col justify-between p-10">
          <Link to="/" className="tight text-lg">
            وصل
          </Link>
          <div className="max-w-md">
            <p className="text-sm text-muted">الغرفة الثانية</p>
            <h1 className="tight mt-3 text-5xl">الاستوديو لا يراه الزوار.</h1>
            <p className="mt-4 text-muted">المعرض مفتوح. المسودات تبقى هنا إلى أن تضغط نشر.</p>
          </div>
          <p className="text-sm text-muted">HTML · Python · Godot</p>
        </div>
      </section>
      <section className="flex items-center justify-center px-4 py-16">
        <form onSubmit={(event) => void submit(event)} className="w-full max-w-sm">
          <Link to="/" className="tight text-lg lg:hidden">
            وصل
          </Link>
          <h2 className="tight mt-6 text-3xl">{mode === "in" ? "ادخل الاستوديو" : "حساب جديد"}</h2>
          <p className="mt-2 text-sm text-muted">اسم مستخدم وكلمة سر. هذا المفتاح لا يظهر في المعرض.</p>
          <div className="mt-8 space-y-4">
            <div>
              <Label htmlFor="username">اسم المستخدم</Label>
              <Input
                id="username"
                dir="ltr"
                className="text-left"
                autoComplete="username"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                required
              />
            </div>
            {mode === "up" ? (
              <div>
                <Label htmlFor="display">الاسم في المعرض</Label>
                <Input id="display" value={displayName} onChange={(event) => setDisplayName(event.target.value)} />
              </div>
            ) : null}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <Label htmlFor="password" className="mb-0">
                  كلمة السر
                </Label>
                <button type="button" className="text-xs text-muted" onClick={() => setShow((value) => !value)}>
                  {show ? "إخفاء" : "إظهار"}
                </button>
              </div>
              <Input
                id="password"
                dir="ltr"
                className="text-left"
                type={show ? "text" : "password"}
                autoComplete={mode === "up" ? "new-password" : "current-password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </div>
          </div>
          {error ? <p className="mt-4 text-sm text-fg">{error}</p> : null}
          <Button type="submit" className="mt-6 w-full" disabled={busy}>
            {busy ? "لحظة…" : mode === "in" ? "دخول" : "إنشاء الحساب"}
          </Button>
          <button
            type="button"
            className="mt-4 h-11 text-sm text-muted"
            onClick={() => {
              setMode((value) => (value === "in" ? "up" : "in"));
              setError("");
            }}
          >
            {mode === "in" ? "ما عندك حساب؟ أنشئ واحدًا" : "عندك حساب؟ ادخل"}
          </button>
        </form>
      </section>
    </main>
  );
}
