import { useState } from "react";
import { Play } from "lucide-react";
import type { Kind } from "@/lib/wasl/types";
import { Button } from "@/components/ui/button";

type Pyodide = {
  runPythonAsync: (code: string) => Promise<unknown>;
};

declare global {
  interface Window {
    loadPyodide?: (opts: { indexURL: string; stdout?: (text: string) => void; stderr?: (text: string) => void }) => Promise<Pyodide>;
  }
}

const PY_INDEX = "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/";
const holders = { out: (_text: string) => {} };
let pyodidePromise: Promise<Pyodide> | null = null;

function loadEngine() {
  if (pyodidePromise) return pyodidePromise;
  pyodidePromise = new Promise<Pyodide>((resolve, reject) => {
    const boot = () => {
      if (!window.loadPyodide) {
        reject(new Error("missing"));
        return;
      }
      resolve(
        window.loadPyodide({
          indexURL: PY_INDEX,
          stdout: (text) => holders.out(text),
          stderr: (text) => holders.out(text),
        }),
      );
    };
    if (window.loadPyodide) {
      boot();
      return;
    }
    const script = document.createElement("script");
    script.src = `${PY_INDEX}pyodide.js`;
    script.async = true;
    script.onload = () => boot();
    script.onerror = () => reject(new Error("network"));
    document.head.appendChild(script);
  }).catch((error: unknown) => {
    pyodidePromise = null;
    throw error;
  });
  return pyodidePromise;
}

function toSrcDoc(source: string) {
  const trimmed = source.trim();
  if (/<!doctype html/i.test(trimmed) || /<html[\s>]/i.test(trimmed)) return trimmed;
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body>${trimmed}</body></html>`;
}

function Chrome({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="panel overflow-hidden">
      <div className="flex h-11 items-center gap-2 border-b border-line px-4">
        <span className="size-1.5 rounded-full bg-fg/20" />
        <span className="size-1.5 rounded-full bg-fg/15" />
        <span className="size-1.5 rounded-full bg-fg/10" />
        <span dir="ltr" className="ms-3 truncate text-xs text-muted">
          {label}
        </span>
      </div>
      {children}
    </div>
  );
}

function CodeView({ code, view }: { code: string; view?: StageView }) {
  const lines = code.split("\n");
  const fontSize = view?.fontSize ?? 12;
  return (
    <pre
      dir="ltr"
      className="max-h-[480px] overflow-auto bg-bg p-4 text-left font-mono leading-6 text-fg"
      style={{
        fontSize,
        whiteSpace: view?.wrap === false ? "pre" : "pre-wrap",
        background: view?.canvas === "light" ? "#f4f7fb" : undefined,
        color: view?.canvas === "light" ? "#101828" : undefined,
      }}
    >
      <code>
        {view?.lineNumbers
          ? lines.map((line, index) => (
              <span key={index} className="block">
                <span className="me-3 inline-block w-8 text-muted">{index + 1}</span>
                {line || " "}
              </span>
            ))
          : code}
      </code>
    </pre>
  );
}

export type StageView = {
  wrap: boolean;
  lineNumbers: boolean;
  fontSize: number;
  canvas: "dark" | "light";
};

export function Stage({
  kind,
  title,
  source,
  embedUrl,
  slug,
  view,
}: {
  kind: Kind;
  title: string;
  source: string;
  embedUrl: string;
  slug: string;
  view?: StageView;
}) {
  if (kind === "html") {
    if (!source.trim()) {
      return <p className="text-sm text-muted">لا يوجد كود للعرض بعد.</p>;
    }
    return (
      <Chrome label={slug}>
        <iframe
          title={title}
          sandbox="allow-scripts allow-forms"
          srcDoc={toSrcDoc(source)}
          className="h-80 w-full md:h-[480px]"
          style={{ background: view?.canvas === "light" ? "#f4f7fb" : "#ffffff" }}
        />
      </Chrome>
    );
  }

  if (kind === "godot") {
    return (
      <div className="space-y-3">
        {embedUrl ? (
          <Chrome label={embedUrl}>
            <iframe
              title={title}
              src={embedUrl}
              sandbox="allow-scripts allow-same-origin allow-pointer-lock"
              allow="autoplay; fullscreen; gamepad"
              className="h-80 w-full bg-black md:h-[480px]"
            />
          </Chrome>
        ) : (
          <p className="text-sm text-muted">لا يوجد رابط تشغيل. السكربت منشور للقراءة.</p>
        )}
        {source.trim() ? <CodeView code={source} view={view} /> : null}
      </div>
    );
  }

  return <PythonStage title={title} source={source} view={view} />;
}

function PythonStage({ title, source, view }: { title: string; source: string; view?: StageView }) {
  const [output, setOutput] = useState("");
  const [running, setRunning] = useState(false);

  async function run() {
    if (!source.trim() || running) return;
    setRunning(true);
    setOutput("يحمّل محرك بايثون… أول مرة قد تأخذ وقتًا.");
    let acc = "";
    holders.out = (text) => {
      acc += `${text}\n`;
    };
    try {
      const engine = await loadEngine();
      await engine.runPythonAsync(source);
      setOutput(acc.trim() || "اشتغل الكود من غير ناتج مطبوع.");
    } catch (error) {
      const detail = error instanceof Error ? error.message : "";
      setOutput(
        acc.trim() ||
          (detail && detail !== "network" && detail !== "missing"
            ? detail
            : "تعذّر التشغيل. الكود يبقى مقروءًا هنا."),
      );
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="space-y-3">
      <Chrome label={title}>
        <CodeView code={source || "# لا يوجد سكربت بعد"} view={view} />
      </Chrome>
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={() => void run()} disabled={running || !source.trim()}>
          <Play className="size-4" />
          {running ? "يشغّل…" : "تشغيل"}
        </Button>
        <p className="text-xs text-muted">يشتغل في متصفحك. تجنّب الحلقات التي لا تنتهي.</p>
      </div>
      <pre
        dir="ltr"
        className="panel min-h-24 overflow-auto p-4 text-left font-mono text-xs leading-6 text-fg"
      >
        {output || "الناتج يظهر هنا"}
      </pre>
    </div>
  );
}
