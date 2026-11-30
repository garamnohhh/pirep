import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "katex/dist/katex.min.css";
import "./index.css";
import { getHighlighter } from "./lib/shiki";
import { checkOnce, installUpdate } from "./components/layout/UpdateBanner";

// Warm up Shiki in background so first code block renders instantly
getHighlighter();

// Surface any runtime error on-screen — the Tauri WebView console isn't always
// reachable, so a blank window otherwise hides the cause.
function showFatal(msg: string) {
  const el = document.getElementById("root");
  if (!el) return;
  el.innerHTML = `<pre style="white-space:pre-wrap;padding:24px;font:13px monospace;color:var(--color-red)">${msg}</pre>`;
  // React is gone at this point, so the update banner is too. A newer release
  // may be the fix, so offer it here as plain DOM.
  void checkOnce().then((update) => {
    if (!update || !el.isConnected || el.querySelector(".update-banner")) return;
    const bar = document.createElement("div");
    bar.className = "update-banner";
    bar.setAttribute("role", "status");
    const text = document.createElement("span");
    text.textContent = `Version ${update.version} is available.`;
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "Install and restart";
    button.onclick = () => {
      button.disabled = true;
      void installUpdate(update, (s) => { text.textContent = s; });
    };
    bar.append(text, button);
    el.prepend(bar);
  });
}
// ponytail: dedupe across Vite HMR — main.tsx is the entry, a hot reload re-runs it
// and would stack a second (stale-closure) listener on top of the old one.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const _w = window as any;
if (_w.__pirepOnError) window.removeEventListener("error", _w.__pirepOnError);
if (_w.__pirepOnRej) window.removeEventListener("unhandledrejection", _w.__pirepOnRej);

_w.__pirepOnError = (e: ErrorEvent) => {
  showFatal(`[error] ${e.message}\n${e.error?.stack ?? ""}`);
};
_w.__pirepOnRej = (e: PromiseRejectionEvent) => {
  const msg = String(e.reason);
  showFatal(`[promise] ${msg}`);
};

window.addEventListener("error", _w.__pirepOnError);
window.addEventListener("unhandledrejection", _w.__pirepOnRej);

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (this.state.error)
      return (
        <pre className="whitespace-pre-wrap p-6 font-mono text-[13px] text-red">
          {this.state.error.message}
          {"\n"}
          {this.state.error.stack}
        </pre>
      );
    return this.props.children;
  }
}

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
);
