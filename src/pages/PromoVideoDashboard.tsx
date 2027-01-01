import { useEffect, useState, type FormEvent } from "react";
import { upload } from "@vercel/blob/client";

function PromoVideoManager() {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [version, setVersion] = useState(0);
  async function publish() {
    if (!file) return;
    if (file.type !== "video/mp4") { setMessage("Please choose an MP4 video file."); return; }
    if (file.size > 250 * 1024 * 1024) { setMessage("The video must be 250 MB or smaller."); return; }
    setBusy(true); setMessage("");
    try {
      await upload("plugmarket/promo.mp4", file, {
        access: "public",
        handleUploadUrl: "/api/blob-upload",
        contentType: "video/mp4",
      });
      setVersion(Date.now());
      setMessage("Your PlugMarket video has been uploaded. The public homepage player is now using it.");
      setFile(null);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Upload failed. Please try again.");
    } finally { setBusy(false); }
  }
  return <section className="pm-video-manager" id="pm-promo-video-manager">
    <div><span className="pm-admin-eyebrow">WEBSITE CONTENT</span><h2>Homepage promotional video</h2><p>Upload or replace the MP4 shown to visitors on the PlugMarket homepage.</p></div>
    <label className="pm-video-file">Choose MP4 video<input type="file" accept="video/mp4,.mp4" onChange={event => { setFile(event.target.files?.[0] || null); setMessage(""); }} /></label>
    {file && <p className="pm-video-file-name">{file.name} · {(file.size / (1024 * 1024)).toFixed(1)} MB</p>}
    <button className="pm-video-upload" onClick={() => void publish()} disabled={!file || busy}>{busy ? "Uploading video…" : "Upload homepage video"}</button>
    {message && <p className="pm-video-message" role="status">{message}</p>}
    <video key={version} className="pm-video-preview" controls playsInline preload="metadata" src={"/api/promo-video" + (version ? "?v=" + version : "")}>Your browser does not support video playback.</video>
    <small>MP4 only · Maximum 250 MB · Public playback, admin-only upload.</small>
  </section>;
}


export default function PromoVideoDashboard() {
  const [allowed, setAllowed] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    void fetch("/api/admin-login", { method: "GET", credentials: "same-origin" }).then(response => { if (active && response.ok) setAllowed(true); }).catch(() => undefined);
    return () => { active = false; };
  }, []);
  async function unlock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const response = await fetch("/api/admin-login", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }) });
      if (!response.ok) throw new Error("Incorrect password. Try again.");
      setAllowed(true); setPassword("");
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to sign in. Try again."); }
    finally { setBusy(false); }
  }
  if (!allowed) return <main className="pm-admin-page"><section className="pm-admin-login"><div className="pm-admin-logo">P</div><span className="pm-admin-eyebrow">PLUGMARKET MEDIA</span><h1>Video manager</h1><p>Sign in to upload or replace the homepage promotional video.</p><form onSubmit={unlock}><label htmlFor="pm-video-admin-password">Admin password</label><input id="pm-video-admin-password" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Enter your admin password" required/><button type="submit" disabled={busy || !password}>{busy ? "Checking…" : "Open video manager"}</button></form>{error && <div className="pm-admin-error" role="alert">{error}</div>}<small>Private media workspace</small></section></main>;
  return <main className="pm-admin-page"><header className="pm-admin-header"><a href="/admin" className="pm-admin-brand" style={{textDecoration:"none",color:"inherit"}}><span className="pm-admin-logo">P</span><span>plug<strong>market</strong><small>MEDIA MANAGER</small></span></a><div style={{display:"flex",gap:10,alignItems:"center"}}><a href="/admin" className="pm-admin-logout">Main admin</a><button className="pm-admin-logout" onClick={async () => { await fetch("/api/admin-login", { method:"DELETE", credentials:"same-origin" }); setAllowed(false); }}>Log out</button></div></header><section className="pm-admin-welcome"><div><span className="pm-admin-eyebrow">WEBSITE CONTENT</span><h1>Promotional video</h1><p>A separate, simple workspace for managing the video shown on your PlugMarket homepage.</p></div><div className="pm-admin-orb">▶</div></section><PromoVideoManager /><footer className="pm-admin-footer"><span>PLUGMARKET · MEDIA</span><span>Secure upload workspace</span></footer></main>;
}
