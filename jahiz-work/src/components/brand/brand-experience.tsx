import { useEffect, useState } from "react";
import { ArrowUpRight, Languages, X } from "lucide-react";
import { Link } from "@tanstack/react-router";

const INTRO_KEY = "jahiz-intro-seen-v1";

/** Lightweight, client-only brand intro. It never blocks the app when storage is unavailable. */
export function BrandIntro() {
  const [visible, setVisible] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    try {
      if (!sessionStorage.getItem(INTRO_KEY)) setVisible(true);
    } catch {
      // Storage can be disabled; the intro remains dismissible.
      setVisible(true);
    }
    setReady(true);
    if (reduced) setVisible(false);
  }, []);

  function dismiss() {
    try { sessionStorage.setItem(INTRO_KEY, "1"); } catch { /* ignore */ }
    setVisible(false);
  }

  if (!ready || !visible) return null;
  return (
    <div className="jahiz-intro" role="dialog" aria-label="مقدمة جاهز">
      <div className="jahiz-intro-glow" />
      <button className="jahiz-intro-skip" onClick={dismiss} type="button">تخطي <span aria-hidden>↗</span></button>
      <div className="jahiz-intro-content">
        <div className="jahiz-mark jahiz-mark-large" aria-hidden="true"><span>ج</span><i /></div>
        <p className="jahiz-intro-kicker">مساحة واحدة لكل أفكارك</p>
        <h1>جاهز<span>.</span></h1>
        <p>ارفع مشاريعك، اعرضها، وافحص أدق تفاصيلها.</p>
        <button className="jahiz-intro-continue" onClick={dismiss} type="button">ابدأ الآن <ArrowUpRight size={17} /></button>
      </div>
      <div className="jahiz-intro-bottom">CREATE · SHARE · EXPLORE</div>
    </div>
  );
}

export function JahizAssistant() {
  const [open, setOpen] = useState(false);
  const [hint, setHint] = useState("أهلاً بك! أنا رفيقك في جاهز. أقدر أساعدك تبدأ وترفع أول مشروع.");
  const [wave, setWave] = useState(true);
  useEffect(() => {
    const timer = window.setTimeout(() => setWave(false), 2400);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <aside className="jahiz-assistant" aria-label="مساعد جاهز">
      {open && <div className="jahiz-assistant-card" role="status">
        <button type="button" aria-label="إغلاق المساعدة" onClick={() => setOpen(false)}><X size={15}/></button>
        <strong>مساعد جاهز</strong>
        <p>{hint}</p>
        <div className="jahiz-hints">
          <button onClick={() => setHint("من الاستوديو اختر «عمل جديد»، ثم حدّد نوع المشروع وأضف الملفات أو المحتوى.")}>كيف أرفع مشروعاً؟</button>
          <button onClick={() => setHint("افتح بطاقة المشروع لمشاهدة تفاصيله. يمكنك استخدام أدوات المتصفح للتكبير، وسنضيف عارضاً متقدماً للمعاينة التفاعلية.")}>كيف أفحص التفاصيل؟</button>
        </div>
      </div>}
      <button type="button" className={`jahiz-avatar ${wave ? "is-waving" : ""}`} onClick={() => setOpen(v => !v)} aria-label={open ? "إغلاق المساعد" : "افتح مساعد جاهز"}>
        <span className="avatar-shadow"/><span className="avatar-body"><i className="avatar-eye eye-one"/><i className="avatar-eye eye-two"/><i className="avatar-smile"/></span><span className="avatar-arm"/><span className="avatar-spark">✦</span>
      </button>
    </aside>
  );
}

/** Toggles page direction and language metadata; existing product copy stays Arabic until translated. */
export function DirectionToggle() {
  const [english, setEnglish] = useState(false);
  useEffect(() => {
    setEnglish(document.documentElement.dir === "ltr");
  }, []);
  function toggle() {
    const next = !english;
    setEnglish(next);
    document.documentElement.lang = next ? "en" : "ar";
    document.documentElement.dir = next ? "ltr" : "rtl";
    document.documentElement.dataset.locale = next ? "en" : "ar";
  }
  return <button type="button" className="jahiz-language-toggle" onClick={toggle} aria-label="تغيير اتجاه الصفحة / Switch page direction"><Languages size={15}/>{english ? "العربية" : "English"}</button>;
}

export function JahizBrand({ compact = false }: { compact?: boolean }) {
  return <Link to="/" className={`jahiz-brand ${compact ? "is-compact" : ""}`} aria-label="جاهز - الصفحة الرئيسية"><span className="jahiz-mark"><span>ج</span><i/></span><span>جاهز</span></Link>;
}
