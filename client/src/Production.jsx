import React, { useEffect, useRef, useState } from "react";
import { download, makeScript, workflow } from "./workflow-data";
import { paintFrame, renderAnimatic } from "./media";

export function WorkflowNotes({ name }) {
  const [flow, ai, review] = workflow[name];
  return <details className="panel workflow-notes"><summary>{name} workflow and review criteria</summary>
    <p><strong>Flow</strong> {flow}</p><p><strong>AI</strong> {ai}</p><p><strong>Human review</strong> {review}</p>
  </details>;
}

export function Heading({ title, description }) {
  return <div className="page-title-row"><div><h1>{title}</h1><p>{description}</p></div></div>;
}

function Review({ approved, onChange, children }) {
  return <label className="review-control"><input type="checkbox" checked={approved} onChange={e => onChange(e.target.checked)} />{children}</label>;
}

export function StaticCreative({ brief, concept, copy }) {
  const [headline, setHeadline] = useState(copy?.headline || concept?.hook || brief.name);
  const [body, setBody] = useState(brief.offer);
  const [color, setColor] = useState("#4931be");
  const [portrait, setPortrait] = useState(false);
  const [photo, setPhoto] = useState(null);
  const [error, setError] = useState("");
  const [approved, setApproved] = useState(false);
  const canvas = useRef(null);
  const imageVersion = useRef(0);
  useEffect(() => {
    paintFrame(canvas.current, { label: brief.client, headline, body, color, portrait, photo });
    setApproved(false);
  }, [brief.client, headline, body, color, portrait, photo]);

  function loadImage(event) {
    const version = ++imageVersion.current;
    const file = event.target.files[0];
    setError("");
    if (!file) { setPhoto(null); return; }
    const url = URL.createObjectURL(file);
    const image = new window.Image();
    image.onload = () => { URL.revokeObjectURL(url); if (version === imageVersion.current) setPhoto(image); };
    image.onerror = () => { URL.revokeObjectURL(url); if (version === imageVersion.current) setError("Choose a readable image."); };
    image.src = url;
  }

  return <><Heading title="Static Creative" description="Build an ad from a campaign angle and an optional approved photo." />
    <div className="generator-layout">
      <section className="panel tool-panel form-stack">
        <label className="field">Headline<input value={headline} maxLength={100} onChange={e => setHeadline(e.target.value)} /></label>
        <label className="field">Supporting copy<textarea value={body} maxLength={155} onChange={e => setBody(e.target.value)} /></label>
        <label className="field">Brand colour<input type="color" value={color} onChange={e => setColor(e.target.value)} /></label>
        <label className="field">Placement<select value={portrait ? "story" : "feed"} onChange={e => setPortrait(e.target.value === "story")}><option value="feed">Square feed</option><option value="story">Vertical story</option></select></label>
        <label className="field">Background photo<input type="file" accept="image/*" onChange={loadImage} /></label>
        {photo && <button className="button secondary" onClick={() => setPhoto(null)}>Remove photo</button>}
        {error && <p role="alert">{error}</p>}
        <Review approved={approved} onChange={setApproved}>I checked the text, contrast and image rights.</Review>
        <button className="button primary" disabled={!approved || !headline.trim()} onClick={() => canvas.current.toBlob(blob => { if (blob) download("cerealbox-static-ad.png", blob); })}>Export PNG</button>
      </section>
      <div className="media-preview"><canvas ref={canvas} aria-label="Static ad preview" /></div>
    </div><WorkflowNotes name="Static Creative" /></>;
}

export function ScriptWriter({ brief, concept, script, onSave, saving }) {
  const [duration, setDuration] = useState(15);
  const [scenes, setScenes] = useState(script || []);
  return <><Heading title="Script Writer" description="Draft a timed script, edit the dialogue, then approve it for production." />
    <section className="panel tool-panel form-stack">
      <label className="field">Target duration<select value={duration} onChange={e => setDuration(Number(e.target.value))}><option value="15">15 seconds</option><option value="30">30 seconds</option></select></label>
      <button className="button primary" onClick={() => { setScenes(makeScript(brief, concept?.hook, duration)); }}>Draft timed script</button>
      {scenes.map((scene, index) => <label className="field" key={scene.title}>{scene.title} · {scene.seconds}s
        <small>{scene.shot}</small>
        <textarea value={scene.line} maxLength={150} onChange={e => {
          setScenes(current => current.map((item, i) => i === index ? { ...item, line: e.target.value } : item));
         
        }} /></label>)}
      {scenes.length > 0 && <div className="action-row">
        <button className="button secondary" disabled={saving || scenes.some(scene => !scene.line.trim())} onClick={() => onSave(scenes)}>Approve and open UGC</button>
        <button className="button secondary" onClick={() => download("cerealbox-script.txt", scenes.map(scene => `${scene.title} (${scene.seconds}s)\n${scene.shot}\n${scene.line}`).join("\n\n"))}>Export script</button>
      </div>}
    </section><WorkflowNotes name="Script Writer" /></>;
}

export function VideoStudio({ name, brief, script, onNext }) {
  const editor = name === "Video Editor";
  const source = script;
  const [pace, setPace] = useState(1);
  const [captions, setCaptions] = useState(true);
  const [endCard, setEndCard] = useState(true);
  const [cutHook, setCutHook] = useState(false);
  const [color, setColor] = useState("#4931be");
  const [approved, setApproved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [video, setVideo] = useState(null);
  const [shotIndex, setShotIndex] = useState(0);
  const canvas = useRef(null);
  const timeline = editor && cutHook ? source.slice(1) : source;
  const scenes = timeline.map(scene => ({ ...scene, seconds: editor ? scene.seconds / pace : scene.seconds }));
  if (editor && endCard) scenes.push({ title: "Get involved", line: brief.offer, seconds: 2 });
  const shot = scenes[shotIndex] || scenes[0];

  useEffect(() => {
    paintFrame(canvas.current, { label: brief.name, headline: shot.title, body: captions ? shot.line : "", color, portrait: true });
  }, [brief.name, shot.title, shot.line, captions, color]);

  useEffect(() => {
    setApproved(false);
    setVideo(null);
  }, [pace, captions, endCard, color, cutHook]);

  useEffect(() => {
    if (!video) return;
    return () => URL.revokeObjectURL(video.url);
  }, [video]);

  async function render() {
    setError("");
    setBusy(true);
    setVideo(null);
    try {
      const blob = await renderAnimatic(document.createElement("canvas"), scenes, brief, { captions, color });
      setVideo({ blob, url: URL.createObjectURL(blob) });
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }

  return <><Heading title={name} description={editor ? "Adjust pacing, captions and branding, then render a vertical cut." : "Review a storyboard and export a captioned vertical animatic."} />
    <div className="generator-layout">
      <section className="panel tool-panel form-stack">
        <p className="helper-text">Approved campaign script · Silent storyboard animation</p>
        {editor && <>
          <label className="field">Playback pace<select disabled={busy} value={pace} onChange={e => setPace(Number(e.target.value))}><option value="1">Natural</option><option value="1.5">Faster cut (1.5×)</option></select></label>
          <label className="review-control"><input type="checkbox" checked={captions} disabled={busy} onChange={e => setCaptions(e.target.checked)} />Burn in captions</label>
          <label className="review-control"><input type="checkbox" checked={cutHook} disabled={busy} onChange={e => { setCutHook(e.target.checked); setShotIndex(0); }} />Cut opening shot</label>
          <label className="review-control"><input type="checkbox" checked={endCard} disabled={busy} onChange={e => { setEndCard(e.target.checked); setShotIndex(0); }} />Add campaign end card</label>
          <label className="field">Brand colour<input type="color" value={color} disabled={busy} onChange={e => setColor(e.target.value)} /></label>
        </>}
        {scenes.map((scene, index) => <button className="button secondary scene-button" key={scene.title} disabled={busy} aria-pressed={shotIndex === index} onClick={() => setShotIndex(index)}>{scene.title} · {Number(scene.seconds.toFixed(1))}s</button>)}
        <Review approved={approved} onChange={setApproved}>I reviewed the storyboard and caption text.</Review>
        <button className="button primary" disabled={busy || !approved} onClick={render}>{busy ? "Rendering in real time…" : "Render WebM"}</button>
        {error && <p role="alert">{error}</p>}
        {video && <button className="button secondary" disabled={!approved} onClick={() => download("cerealbox-vertical-cut.webm", video.blob)}>Download WebM</button>}
        {!editor && <button className="button secondary" disabled={busy} onClick={onNext}>Open Video Editor</button>}
      </section>
      <div className="media-preview video-preview"><canvas ref={canvas} aria-label="Storyboard frame" />{video && <video controls playsInline src={video.url} />}</div>
    </div><WorkflowNotes name={name} /></>;
}

const escapeHtml = value => value.replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

export function LandingPage({ brief, copy, concept }) {
  const [headline, setHeadline] = useState(copy?.headline || concept?.hook || brief.name);
  const [intro, setIntro] = useState(copy?.primaryText || brief.offer);
  const [cta, setCta] = useState(copy?.cta || "See how to help");
  const [mobile, setMobile] = useState(false);
  const [approved, setApproved] = useState(false);
  const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(brief.name)}</title><style>
    *{box-sizing:border-box}body{margin:0;font:16px system-ui;color:#1d1732;background:#faf8ff}header,section{padding:clamp(28px,7vw,72px)}header{background:#302175;color:white}header p{max-width:52ch;white-space:pre-line;line-height:1.6}h1{font-size:clamp(32px,7vw,64px);line-height:1.06}a{display:inline-block;padding:12px 20px;background:#fff;color:#302175;border-radius:8px;font-weight:bold}section p{line-height:1.65}</style>
    <main><header><strong>${escapeHtml(brief.client)}</strong><h1>${escapeHtml(headline)}</h1><p>${escapeHtml(intro)}</p><a href="#next">${escapeHtml(cta)}</a></header><section id="next"><h2>About the campaign</h2><p>${escapeHtml(brief.offer)}</p></section></main></html>`;
  const fields = [["Headline", headline, setHeadline], ["Introduction", intro, setIntro], ["CTA label", cta, setCta]];
  return <><Heading title="Landing Pages" description="Turn campaign copy into an editable, responsive page." />
    <div className="generator-layout">
      <section className="panel tool-panel form-stack">
        {fields.map(([label, value, setter]) => <label key={label} className="field">{label}<textarea value={value} onChange={e => { setter(e.target.value); setApproved(false); }} /></label>)}
        <button className="button secondary" onClick={() => setMobile(!mobile)}>{mobile ? "Show desktop preview" : "Show mobile preview"}</button>
        <Review approved={approved} onChange={setApproved}>I checked the page and call to action.</Review>
        <button className="button primary" disabled={!approved || fields.some(([, value]) => !value.trim())} onClick={() => download("cerealbox-landing.html", html, "text/html")}>Export HTML</button>
      </section>
      <iframe className={`landing-preview ${mobile ? "mobile" : ""}`} title="Landing page preview" sandbox="" srcDoc={html} />
    </div><WorkflowNotes name="Landing Pages" /></>;
}
