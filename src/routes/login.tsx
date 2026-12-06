import { useEffect, useRef, useState } from "react";
import { Link, Navigate, createFileRoute } from "@tanstack/react-router";
import { authClient } from "@/lib/auth/client";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { ensureProfile } from "@/lib/wasl/api";
import { accountEmail, errMsg } from "@/lib/wasl/validate";
import { confirmEmailCode, getAccountState, requestEmailCode, touchSession } from "@/lib/jahez/api";
import { useT } from "@/lib/jahez/i18n";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/field";

export const Route = createFileRoute("/login")({
  head: () => ({ meta: [{ title: "دخول — جاهز" }] }),
  component: LoginPage,
});

function translate(message: string | undefined, mode: "in" | "up") {
  const text = (message ?? "").toLowerCase();
  if (text.includes("password") && (text.includes("short") || text.includes("least") || text.includes("8"))) {
    return "كلمة السر من ٨ أحرف على الأقل.";
  }
  if (text.includes("exist") || text.includes("already")) {
    return "هذا البريد مستخدم. ادخل، أو اختر بريدًا آخر.";
  }
  if (text.includes("invalid") || text.includes("credential") || text.includes("password")) {
    return mode === "in" ? "البريد أو كلمة السر غير صحيحة." : "تعذّر فتح الحساب. راجع البيانات.";
  }
  if (text.includes("origin")) return "المتصفح رفض الطلب. أعد المحاولة من هذه الصفحة.";
  return mode === "in" ? "تعذّر الدخول." : "تعذّر فتح الحساب.";
}

function LoginPage() {
  const t = useT();
  const { user, isPending } = useCurrentUserState();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [emailInput, setEmailInput] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState<"form" | "otp" | "go">("form");
  const [sentTo, setSentTo] = useState("");
  const [previewCode, setPreviewCode] = useState("");
  const [otp, setOtp] = useState("");
  const [wait, setWait] = useState(0);
  const owning = useRef(false);

  useEffect(() => {
    if (!user || owning.current) return;
    let live = true;
    ensureProfile({ data: { displayName: "", handle: "" } })
      .then(() => getAccountState())
      .then(async (state) => {
        if (!live) return;
        if (state.emailVerified) {
          setPhase("go");
          return;
        }
        setSentTo(state.email);
        setPhase("otp");
        const sent = await requestEmailCode();
        if (!live) return;
        setPreviewCode(sent.previewCode);
        setSentTo(sent.email || state.email);
        setWait(45);
      })
      .catch((err: unknown) => {
        if (live) setError(errMsg(err));
      });
    return () => {
      live = false;
    };
  }, [user]);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = window.setTimeout(() => setWait((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [wait]);

  if (isPending) {
    return <main className="grid min-h-screen place-items-center text-sm text-muted">{t.loading}</main>;
  }
  if (user && phase === "go") return <Navigate to="/studio" />;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const email = accountEmail(emailInput);
    if (!email) {
      setError(t.emailHint);
      return;
    }
    if (password.length < 8 || password.length > 128) {
      setError("كلمة السر من ٨ إلى ١٢٨ حرفًا.");
      return;
    }
    owning.current = true;
    setBusy(true);
    setError("");
    try {
      if (mode === "up") {
        const created = await authClient.signUp.email({
          email,
          password,
          name: displayName.trim() || email.split("@")[0] || "jahez",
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
            setError(translate(signed.error.message, "in"));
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
      const local = email.split("@")[0]?.replace(/[^a-z0-9_]/g, "") ?? "";
      await ensureProfile({
        data: { displayName: displayName.trim(), handle: local.length >= 3 ? local.slice(0, 24) : "" },
      });
      await touchSession().catch(() => undefined);
      const state = await getAccountState();
      if (state.emailVerified) {
        window.location.assign("/studio");
        return;
      }
      const sent = await requestEmailCode();
      setSentTo(sent.email || email);
      setPreviewCode(sent.previewCode);
      setWait(45);
      setPhase("otp");
      setBusy(false);
    } catch (err) {
      setError(errMsg(err));
      setBusy(false);
    }
  }

  async function confirm(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await confirmEmailCode({ data: { code: otp } });
      setPhase("go");
    } catch (err) {
      setError(errMsg(err));
      setBusy(false);
    }
  }

  async function resend() {
    if (wait > 0) return;
    setError("");
    try {
      const sent = await requestEmailCode();
      setPreviewCode(sent.previewCode);
      setWait(45);
    } catch (err) {
      setError(errMsg(err));
    }
  }

  return (
    <main className="grid min-h-screen bg-bg lg:grid-cols-2">
      <section className="relative hidden overflow-hidden border-e border-line lg:block">
        <div className="grid-fade absolute inset-0" />
        <div className="relative flex h-full flex-col justify-between p-10">
          <Link to="/" className="flex items-center gap-3">
            <img src="/brand/jahez-mark.jpg" alt="" className="size-12 rounded-control object-cover" />
            <span>
              <span className="tight block text-lg">{t.brand}</span>
              <span className="text-xs tracking-[0.28em] text-muted">{t.latin}</span>
            </span>
          </Link>
          <div className="max-w-md">
            <p className="text-sm text-muted">{t.privateRoom}</p>
            <h1 className="tight mt-3 text-5xl">{t.tagline}</h1>
            <p className="mt-4 text-muted">{t.rooms}</p>
          </div>
          <p className="text-sm text-muted">HTML · Python · Godot</p>
        </div>
      </section>
      <section className="flex items-center justify-center px-4 py-16">
        {phase === "otp" ? (
          <form onSubmit={(event) => void confirm(event)} className="w-full max-w-sm">
            <h2 className="tight text-3xl">{t.otpTitle}</h2>
            <p className="mt-2 text-sm text-muted">{t.otpHint}</p>
            <p className="mt-4 text-sm">
              {t.otpSent} <span dir="ltr">{sentTo}</span>
            </p>
            <OtpInput value={otp} onChange={setOtp} />
            {previewCode ? (
              <p className="mt-4 rounded-control border border-line bg-surface p-3 text-sm leading-6 text-muted">
                {t.otpPreview}
                <span dir="ltr" className="mt-2 block font-mono text-lg text-fg">
                  {previewCode}
                </span>
              </p>
            ) : null}
            {error ? <p className="mt-4 text-sm">{error}</p> : null}
            <Button type="submit" className="mt-6 w-full" disabled={busy || otp.length !== 6}>
              {busy ? t.busy : t.otpConfirm}
            </Button>
            <button type="button" className="mt-4 h-11 text-sm text-muted" onClick={() => void resend()} disabled={wait > 0}>
              {wait > 0 ? `${t.otpResend} · ${wait}` : t.otpResend}
            </button>
          </form>
        ) : (
          <form onSubmit={(event) => void submit(event)} className="w-full max-w-sm">
            <Link to="/" className="tight text-lg lg:hidden">
              {t.brand}
            </Link>
            <h2 className="tight mt-6 text-3xl">{mode === "in" ? t.signInTitle : t.signUpTitle}</h2>
            <p className="mt-2 text-sm text-muted">{t.signInLead}</p>
            <div className="mt-8 space-y-4">
              <div>
                <Label htmlFor="email">{t.email}</Label>
                <Input
                  id="email"
                  dir="ltr"
                  className="text-left"
                  autoComplete="username"
                  value={emailInput}
                  onChange={(event) => setEmailInput(event.target.value)}
                  required
                />
                <p className="mt-2 text-xs text-muted">{t.emailHint}</p>
              </div>
              {mode === "up" ? (
                <div>
                  <Label htmlFor="display">{t.displayName}</Label>
                  <Input id="display" value={displayName} onChange={(event) => setDisplayName(event.target.value)} />
                </div>
              ) : null}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <Label htmlFor="password" className="mb-0">
                    {t.password}
                  </Label>
                  <button type="button" className="text-xs text-muted" onClick={() => setShow((value) => !value)}>
                    {show ? t.hide : t.show}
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
            {error ? <p className="mt-4 text-sm">{error}</p> : null}
            <Button type="submit" className="mt-6 w-full" disabled={busy}>
              {busy ? t.busy : mode === "in" ? t.enter : t.create}
            </Button>
            <button
              type="button"
              className="mt-4 h-11 text-sm text-muted"
              onClick={() => {
                setMode((value) => (value === "in" ? "up" : "in"));
                setError("");
              }}
            >
              {mode === "in" ? t.needAccount : t.haveAccount}
            </button>
          </form>
        )}
      </section>
    </main>
  );
}

function OtpInput({ value, onChange }: { value: string; onChange: (next: string) => void }) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length: 6 }, (_, index) => value[index] ?? "");

  function write(next: string) {
    onChange(next.replace(/\D/g, "").slice(0, 6));
  }

  return (
    <div className="mt-6 flex justify-between gap-2" dir="ltr">
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(node) => {
            refs.current[index] = node;
          }}
          inputMode="numeric"
          autoComplete={index === 0 ? "one-time-code" : "off"}
          maxLength={1}
          value={digit}
          aria-label={`digit ${index + 1}`}
          className="h-12 w-11 rounded-control border border-line bg-bg text-center font-mono text-lg"
          onChange={(event) => {
            const char = event.target.value.replace(/\D/g, "").slice(-1);
            const next = digits.map((item, itemIndex) => (itemIndex === index ? char : item)).join("");
            write(next);
            if (char) refs.current[index + 1]?.focus();
          }}
          onKeyDown={(event) => {
            if (event.key === "Backspace" && !digits[index]) refs.current[index - 1]?.focus();
          }}
          onPaste={(event) => {
            event.preventDefault();
            write(event.clipboardData.getData("text"));
            refs.current[5]?.focus();
          }}
        />
      ))}
    </div>
  );
}
