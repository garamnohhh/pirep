import { useEffect, useState } from "react";
import { check, type DownloadEvent, type Update } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";

// One check per app launch, shared by every mount: the start screen, the shell
// (which remounts on every view change) and the fatal error screen all read the
// same answer. A failed check stays silent: nobody wants a network error on startup.
let pending: Promise<Update | null> | null = null;
export function checkOnce(): Promise<Update | null> {
  pending ??= check().catch(() => null); // offline, or the release has no updater assets
  return pending;
}

/** Download, install and restart; reports progress as text. */
export async function installUpdate(update: Update, onStatus: (s: string) => void) {
  let total = 0;
  let downloaded = 0;
  onStatus("Downloading… 0%");
  try {
    await update.downloadAndInstall((event: DownloadEvent) => {
      if (event.event === "Started") total = event.data.contentLength ?? 0;
      if (event.event === "Progress") downloaded += event.data.chunkLength;
      const percent = total ? Math.min(100, Math.round((downloaded / total) * 100)) : 0;
      onStatus(event.event === "Finished" ? "Installing… 100%" : `Downloading… ${percent}%`);
    });
    await relaunch();
  } catch (e) {
    onStatus(`Update failed: ${String(e)}`);
  }
}

export function UpdateBanner() {
  const [update, setUpdate] = useState<Update | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    let live = true;
    void checkOnce().then((next) => { if (live && next) setUpdate(next); });
    return () => { live = false; };
  }, []);

  if (!update || dismissed) return null;

  function install() {
    if (update) void installUpdate(update, setStatus);
  }

  return (
    <div className="update-banner" role="status">
      <span>Version {update.version} is available.</span>
      {status ? (
        <span className="update-banner-status">{status}</span>
      ) : (
        <>
          <button type="button" onClick={install}>Install and restart</button>
          <button type="button" className="update-banner-dismiss" onClick={() => setDismissed(true)}>
            Later
          </button>
        </>
      )}
    </div>
  );
}
