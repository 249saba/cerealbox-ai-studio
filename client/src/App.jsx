import React, { useEffect, useRef, useState } from "react";
import {
  Check, ChevronRight, Copy, Download, FileText, Image, LayoutDashboard, Lightbulb,
  Plus, RefreshCw, Save, Sparkles, Trash2, Video, X
} from "lucide-react";
import { apiRequest, fetchImageUrl } from "./api";
import { FORMATS, MUSIC, PALETTES, TEMPLATES, customPalette, download, drawPost, ensureFonts, loadImage, previewScene, renderVideo, slug, videoDuration } from "./media";

const TYPE_LABELS = { post: "Post copy", image: "Image", video: "Short video" };
const AI_TIMEOUT = 75000;

function App() {
  const [key, setKey] = useState(() => sessionStorage.getItem("cerealbox-access") || "");
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function unlock(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await apiRequest("/config", { key: draft.trim() });
      sessionStorage.setItem("cerealbox-access", draft.trim());
      setKey(draft.trim());
      setDraft("");
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }

  if (key) return <Studio accessKey={key} onSignOut={() => { sessionStorage.removeItem("cerealbox-access"); setKey(""); }} />;

  return <main className="page-wrap"><form className="panel tool-panel form-stack login-panel" onSubmit={unlock}>
    <div className="brand dark"><div className="brand-mark">cb</div><div><strong>cerealbox</strong><span>CONTENT STUDIO</span></div></div>
    <p>Enter your workspace access key to open the studio.</p>
    <Field label="Workspace access key"><input type="password" value={draft} onChange={event => setDraft(event.target.value)} autoComplete="current-password" required /></Field>
    {error && <p role="alert" className="error-text">{error}</p>}
    <button className="button primary" disabled={busy}>{busy ? "Connecting…" : "Open studio"}</button>
  </form></main>;
}

function Studio({ accessKey, onSignOut }) {
  const [config, setConfig] = useState(null);
  const [projects, setProjects] = useState([]);
  const [view, setView] = useState({ name: "home" });
  const [project, setProject] = useState(null);
  const [notice, setNotice] = useState("");
  const [working, setWorking] = useState("");
  const call = (path, options = {}) => apiRequest(path, { key: accessKey, ...options });

  async function refreshProjects() {
    setProjects(await call("/projects"));
  }

  useEffect(() => {
    Promise.all([call("/config"), call("/projects")])
      .then(([settings, list]) => { setConfig(settings); setProjects(list); })
      .catch(error => { if (error.status === 401) onSignOut(); else setNotice(error.message); });
  }, [accessKey]);

  async function openProject(id) {
    setNotice("");
    setWorking("Opening project…");
    try {
      setProject(await call(`/projects/${id}`));
      setView({ name: "project", id });
    } catch (error) { setNotice(error.message); }
    finally { setWorking(""); }
  }

  async function generateIdeas(id) {
    setNotice("");
    setWorking("Coming up with content ideas…");
    try {
      setProject(await call(`/projects/${id}/ideas`, { method: "POST", timeout: AI_TIMEOUT }));
      refreshProjects().catch(() => {});
    } catch (error) { setNotice(error.message); }
    finally { setWorking(""); }
  }

  async function createProject(brief) {
    setNotice("");
    setWorking("Saving your brief…");
    let created;
    try {
      created = await call("/projects", { method: "POST", body: brief });
      setProject(created);
      setView({ name: "project", id: created.id });
      refreshProjects().catch(() => {});
    } catch (error) { setNotice(error.message); setWorking(""); return; }
    await generateIdeas(created.id);
  }

  async function createContent(ideaIds) {
    setNotice("");
    setWorking("Saving your picks…");
    try {
      let current = await call(`/projects/${project.id}/selection`, { method: "PUT", body: { ideaIds } });
      setProject(current);
      const missing = ideaIds.filter(id => !current.contents.some(item => item.ideaId === id));
      for (const [index, ideaId] of missing.entries()) {
        const idea = current.ideas.find(item => item.id === ideaId);
        setWorking(`Writing content ${index + 1} of ${missing.length}: ${idea.title}`);
        const content = await call(`/projects/${project.id}/ideas/${ideaId}/content`, { method: "POST", timeout: AI_TIMEOUT });
        current = { ...current, contents: [...current.contents.filter(item => item.ideaId !== ideaId), content] };
        setProject(current);
      }
      refreshProjects().catch(() => {});
      return true;
    } catch (error) { setNotice(error.message); return false; }
    finally { setWorking(""); }
  }

  function replaceContent(content) {
    setProject(current => ({ ...current, contents: [...current.contents.filter(item => item.ideaId !== content.ideaId), content] }));
  }

  async function deleteProject(id) {
    if (!window.confirm("Delete this project and everything made for it?")) return;
    try {
      await call(`/projects/${id}`, { method: "DELETE" });
      if (project?.id === id) { setProject(null); setView({ name: "home" }); }
      await refreshProjects();
    } catch (error) { setNotice(error.message); }
  }

  const go = name => { setNotice(""); setView({ name }); };
  const title = view.name === "new" ? "New project" : view.name === "project" && project ? project.brief.brand : "Projects";

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark">cb</div><div><strong>cerealbox</strong><span>CONTENT STUDIO</span></div></div>
      <button className="button primary full new-project" disabled={Boolean(working)} onClick={() => go("new")}><Plus size={16} /><span>New content project</span></button>
      <p className="nav-heading">STUDIO</p>
      <nav>
        <button className={`nav-link ${view.name === "home" ? "active" : ""}`} disabled={Boolean(working)} onClick={() => go("home")}><LayoutDashboard size={17} /><span>All projects</span></button>
      </nav>
      {projects.length > 0 && <>
        <p className="nav-heading spaced">RECENT</p>
        <nav>{projects.slice(0, 8).map(item => <button key={item.id} disabled={Boolean(working)} className={`nav-link ${view.name === "project" && view.id === item.id ? "active" : ""}`} onClick={() => openProject(item.id)}>
          <span className="nav-initial">{item.brief.brand.slice(0, 1).toUpperCase()}</span><span>{item.brief.brand} · {item.brief.platform}</span>
        </button>)}</nav>
      </>}
    </aside>
    <main className="main-area">
      <header className="topbar">
        <div className="breadcrumb"><span>Studio</span><span>/</span><strong>{title}</strong></div>
        <div className="top-actions">
          <span className="environment"><span /> {config ? `${config.aiMode.toUpperCase()}${config.imagesEnabled ? " · AI PICTURES ON" : ""}` : "CONNECTING"}</span>
          <button className="button secondary" disabled={Boolean(working)} onClick={onSignOut}>Sign out</button>
        </div>
      </header>
      <div className="page-wrap">
        {notice && <div className="notice" role="alert"><span>{notice}</span><button aria-label="Dismiss message" onClick={() => setNotice("")}><X size={15} /></button></div>}
        {working && <div className="working" role="status"><span className="spinner" />{working}</div>}
        {view.name === "home" && <Home projects={projects} onNew={() => go("new")} onOpen={openProject} onDelete={deleteProject} busy={Boolean(working)} />}
        {view.name === "new" && config && <BriefForm config={config} busy={Boolean(working)} onSubmit={createProject} onCancel={() => go("home")} />}
        {view.name === "project" && project && config && <ProjectView key={project.id} project={project} config={config} accessKey={accessKey}
          busy={Boolean(working)} onGenerateIdeas={() => generateIdeas(project.id)} onCreateContent={createContent} onContent={replaceContent} onNotice={setNotice} />}
      </div>
    </main>
  </div>;
}

function Home({ projects, onNew, onOpen, onDelete, busy }) {
  return <>
    <div className="hero-panel studio-hero">
      <div className="hero-copy">
        <div className="hero-tag"><Sparkles size={14} /> AI CONTENT STUDIO</div>
        <h2>From one brief to <em>ready-to-post content.</em></h2>
        <p>Tell the studio about your brand and audience. It suggests content ideas, you pick the best ones, and it writes the post, designs the image and builds a short video for each.</p>
        <button className="button hero-button" disabled={busy} onClick={onNew}><Plus size={16} /> Start a new project</button>
      </div>
      <ol className="hero-steps">
        <li><span>1</span><div><strong>Fill in the brief</strong><small>Brand, audience, platform, goal and tone</small></div></li>
        <li><span>2</span><div><strong>Pick your ideas</strong><small>Six AI ideas, choose up to three</small></div></li>
        <li><span>3</span><div><strong>Get the content</strong><small>Caption, hashtags, image and video</small></div></li>
      </ol>
    </div>
    <div className="section-heading"><div><h2>Your projects</h2><p>Everything is saved, so you can come back and keep editing.</p></div></div>
    {projects.length ? <div className="campaign-grid">{projects.map(item => <article className="campaign-card project-card" key={item.id}>
      <div className="campaign-card-top"><div className="campaign-symbol large">{item.brief.brand.slice(0, 1).toUpperCase()}</div><span className="status-pill">{item.contentCount ? `${item.contentCount} ready` : item.ideaCount ? "Ideas ready" : "Brief"}</span></div>
      <h3>{item.brief.brand}</h3><p>{item.brief.product}</p>
      <div className="campaign-meta"><span>{item.brief.platform}</span><span>{item.brief.goal}</span><span>{new Date(item.updatedAt).toLocaleDateString()}</span></div>
      <div className="card-actions"><button className="button secondary" disabled={busy} onClick={() => onOpen(item.id)}>Open <ChevronRight size={14} /></button><button className="icon-button" aria-label={`Delete ${item.brief.brand}`} disabled={busy} onClick={() => onDelete(item.id)}><Trash2 size={16} /></button></div>
    </article>)}</div> : <div className="empty-results"><div className="empty-illustration"><Lightbulb size={28} /></div><h3>No projects yet</h3><p>Start with a short brief. It takes about a minute.</p><button className="button primary" onClick={onNew}><Plus size={16} /> New content project</button></div>}
  </>;
}

function BriefForm({ config, busy, onSubmit, onCancel }) {
  const [form, setForm] = useState({
    brand: "", niche: "", product: "", audience: "", platform: config.platforms[0], goal: config.goals[0],
    tone: config.tones[0], language: "English", notes: "", contentTypes: [...config.contentTypes]
  });
  const set = (field, value) => setForm(current => ({ ...current, [field]: value }));
  const toggleType = type => set("contentTypes", form.contentTypes.includes(type) ? form.contentTypes.filter(item => item !== type) : [...form.contentTypes, type]);
  function submit(event) {
    event.preventDefault();
    onSubmit({ ...form, contentTypes: config.contentTypes.filter(type => form.contentTypes.includes(type)) });
  }
  return <>
    <div className="page-title-row"><div><div className="eyebrow">STEP 1 OF 3</div><h1>Content brief</h1><p>The more specific you are, the better the ideas.</p></div></div>
    <form className="panel tool-panel brief-form" onSubmit={submit}><fieldset className="form-stack form-fields" disabled={busy}>
      <div className="two-fields">
        <Field label="Brand or creator name *"><input value={form.brand} maxLength={120} onChange={e => set("brand", e.target.value)} placeholder="e.g. Crunchy Co" required /></Field>
        <Field label="Niche or industry"><input value={form.niche} maxLength={200} onChange={e => set("niche", e.target.value)} placeholder="e.g. Healthy breakfast foods" /></Field>
      </div>
      <Field label="What are you promoting? *"><textarea rows="3" value={form.product} maxLength={1000} onChange={e => set("product", e.target.value)} placeholder="The product, service, offer or message, with the key facts" required /></Field>
      <Field label="Who is it for? *"><input value={form.audience} maxLength={600} onChange={e => set("audience", e.target.value)} placeholder="e.g. Busy parents of school-age kids in Lahore" required /></Field>
      <div className="three-fields">
        <Field label="Platform *"><select value={form.platform} onChange={e => set("platform", e.target.value)}>{config.platforms.map(item => <option key={item}>{item}</option>)}</select></Field>
        <Field label="Goal *"><select value={form.goal} onChange={e => set("goal", e.target.value)}>{config.goals.map(item => <option key={item}>{item}</option>)}</select></Field>
        <Field label="Tone *"><select value={form.tone} onChange={e => set("tone", e.target.value)}>{config.tones.map(item => <option key={item}>{item}</option>)}</select></Field>
      </div>
      <div className="two-fields">
        <Field label="Language"><input value={form.language} maxLength={40} onChange={e => set("language", e.target.value)} placeholder="English" /></Field>
        <div className="field"><span>Content to create *</span><div className="chip-row">{config.contentTypes.map(type => <button type="button" key={type} className={`chip ${form.contentTypes.includes(type) ? "on" : ""}`} aria-pressed={form.contentTypes.includes(type)} onClick={() => toggleType(type)}>{form.contentTypes.includes(type) && <Check size={13} />}{TYPE_LABELS[type]}</button>)}</div></div>
      </div>
      <Field label="Anything else? (optional)"><textarea rows="3" value={form.notes} maxLength={1500} onChange={e => set("notes", e.target.value)} placeholder="Prices, dates, words to avoid, brand colours, what to mention…" /></Field>
      <div className="modal-actions">
        <button type="button" className="button secondary" onClick={onCancel}>Cancel</button>
        <button className="button primary" disabled={busy || !form.contentTypes.length}><Sparkles size={16} /> Save brief and get ideas</button>
      </div>
    </fieldset></form>
  </>;
}

function ProjectView({ project, config, accessKey, busy, onGenerateIdeas, onCreateContent, onContent, onNotice }) {
  const hasContent = project.contents.length > 0;
  const [step, setStep] = useState(hasContent ? 3 : 2);
  const [picks, setPicks] = useState(project.selectedIdeaIds || []);
  const brief = project.brief;
  useEffect(() => { setPicks(project.selectedIdeaIds || []); }, [project.ideas]);

  function toggle(id) {
    setPicks(current => current.includes(id) ? current.filter(item => item !== id) : current.length >= config.maxSelected ? current : [...current, id]);
  }
  async function create() {
    if (await onCreateContent(picks)) setStep(3);
  }
  function regenerate() {
    if (hasContent && !window.confirm("New ideas replace the current ideas and the content made from them. Continue?")) return;
    setStep(2);
    onGenerateIdeas();
  }

  return <>
    <div className="page-title-row"><div><div className="eyebrow">{brief.platform.toUpperCase()} · {brief.goal.toUpperCase()}</div><h1>{brief.brand}</h1><p>{brief.product}</p></div></div>
    <div className="stepper">
      <span className="step done"><Check size={13} /> Brief</span><ChevronRight size={14} />
      <button className={`step ${step === 2 ? "current" : project.ideas.length ? "done" : ""}`} disabled={busy} onClick={() => setStep(2)}>2 · Pick ideas</button><ChevronRight size={14} />
      <button className={`step ${step === 3 ? "current" : hasContent ? "done" : ""}`} disabled={busy || !hasContent} onClick={() => setStep(3)}>3 · Content</button>
    </div>
    <details className="panel brief-summary"><summary>Brief</summary><dl>
      <dt>Audience</dt><dd>{brief.audience}</dd><dt>Tone</dt><dd>{brief.tone}</dd><dt>Language</dt><dd>{brief.language}</dd>
      {brief.niche && <><dt>Niche</dt><dd>{brief.niche}</dd></>}<dt>Content</dt><dd>{brief.contentTypes.map(type => TYPE_LABELS[type]).join(", ")}</dd>
      {brief.notes && <><dt>Notes</dt><dd>{brief.notes}</dd></>}
    </dl></details>

    {step === 2 && <section>
      <div className="results-heading"><div><h3>Content ideas</h3><p>{project.ideas.length ? `Pick up to ${config.maxSelected} ideas to turn into content.` : "Generate ideas from your brief."}</p></div>
        <button className="button secondary" disabled={busy} onClick={regenerate}><RefreshCw size={14} /> {project.ideas.length ? "New ideas" : "Generate ideas"}</button></div>
      {project.ideas.length ? <div className="idea-grid">{project.ideas.map((idea, i) => {
        const on = picks.includes(idea.id);
        return <button type="button" key={idea.id} className={`idea-card pickable ${on ? "picked" : ""}`} aria-pressed={on} disabled={busy} onClick={() => toggle(idea.id)}>
          <div className="idea-card-top"><span className="idea-number">IDEA {i + 1}</span><span className="idea-angle">{idea.format}</span></div>
          <h3>{idea.title}</h3>
          <div className="idea-hook"><small>HOOK</small><strong>“{idea.hook}”</strong></div>
          <p>{idea.angle}</p><p className="why">{idea.whyItWorks}</p>
          <span className="pick-mark">{on ? <><Check size={14} /> Picked</> : "Pick this idea"}</span>
        </button>;
      })}</div> : <div className="empty-results"><div className="empty-illustration"><Lightbulb size={28} /></div><h3>No ideas yet</h3><p>Generate six ideas tailored to your brief.</p></div>}
      {project.ideas.length > 0 && <div className="sticky-actions"><span>{picks.length} of {config.maxSelected} picked</span>
        <button className="button primary" disabled={busy || !picks.length} onClick={create}><Sparkles size={16} /> Create content{picks.length ? ` for ${picks.length} ${picks.length === 1 ? "idea" : "ideas"}` : ""}</button></div>}
    </section>}

    {step === 3 && <ContentStudio project={project} config={config} accessKey={accessKey} busy={busy} onContent={onContent} onNotice={onNotice} />}
  </>;
}

function ContentStudio({ project, config, accessKey, busy, onContent, onNotice }) {
  const ideas = project.selectedIdeaIds.map(id => project.ideas.find(idea => idea.id === id)).filter(Boolean);
  const [activeId, setActiveId] = useState(ideas[0]?.id);
  const types = project.brief.contentTypes;
  const [tab, setTab] = useState(types[0]);
  const [saving, setSaving] = useState("");
  const [look, setLook] = useLook(project.id);
  const idea = ideas.find(item => item.id === activeId) || ideas[0];
  if (!idea) return null;
  const content = project.contents.find(item => item.ideaId === idea.id);
  const call = (path, options = {}) => apiRequest(`/projects/${project.id}/ideas/${idea.id}${path}`, { key: accessKey, ...options });

  async function run(label, action) {
    setSaving(label);
    onNotice("");
    try { onContent(await action()); return true; }
    catch (error) { onNotice(error.message); return false; }
    finally { setSaving(""); }
  }
  const save = changes => run("Saving…", () => call("/content", { method: "PATCH", body: changes }));
  const write = () => run("Writing content…", () => call("/content", { method: "POST", timeout: AI_TIMEOUT }));
  const rewrite = () => window.confirm("Write new content for this idea? Your edits and picture for it will be replaced.") && write();
  const makeImage = aspectRatio => run("Creating the AI picture…", () => call("/image", { method: "POST", body: { aspectRatio }, timeout: AI_TIMEOUT }));

  const disabled = busy || Boolean(saving);
  return <section>
    <div className="idea-tabs" role="tablist">{ideas.map(item => <button key={item.id} role="tab" aria-selected={item.id === idea.id} className={item.id === idea.id ? "active" : ""} disabled={disabled} onClick={() => setActiveId(item.id)}>{item.title}</button>)}</div>
    {!content ? <div className="empty-results"><h3>No content yet for this idea</h3><p>Create it from your brief.</p><button className="button primary" disabled={disabled} onClick={write}><Sparkles size={16} /> Create content</button></div> : <>
      <div className="content-toolbar">
        <div className="type-tabs">{types.map(type => <button key={type} className={tab === type ? "active" : ""} disabled={disabled} onClick={() => setTab(type)}>{type === "post" ? <FileText size={15} /> : type === "image" ? <Image size={15} /> : <Video size={15} />}{TYPE_LABELS[type]}</button>)}</div>
        <div className="toolbar-right">{saving && <span className="saving"><span className="spinner" />{saving}</span>}<button className="button secondary" disabled={disabled} onClick={rewrite}><RefreshCw size={14} /> Rewrite</button></div>
      </div>
      {tab === "post" && <PostEditor key={`${idea.id}-${content.generatedAt}`} content={content} brief={project.brief} disabled={disabled} onSave={save} />}
      {tab === "image" && <ImageEditor key={`${idea.id}-${content.generatedAt}`} look={look} setLook={setLook} content={content} brief={project.brief} config={config} accessKey={accessKey} disabled={disabled} onSave={save} onGenerate={makeImage} onNotice={onNotice} />}
      {tab === "video" && <VideoEditor key={`${idea.id}-${content.generatedAt}`} look={look} setLook={setLook} content={content} brief={project.brief} idea={idea} accessKey={accessKey} disabled={disabled} onSave={save} onNotice={onNotice} />}
    </>}
  </section>;
}

function PostEditor({ content, brief, disabled, onSave }) {
  const [caption, setCaption] = useState(content.caption);
  const [cta, setCta] = useState(content.cta);
  const [tags, setTags] = useState(content.hashtags.map(tag => `#${tag}`).join(" "));
  const [copied, setCopied] = useState(false);
  const hashtags = tags.split(/[\s,]+/).map(tag => tag.replace(/^#+/, "")).filter(Boolean);
  const full = `${caption}\n\n${cta}\n\n${hashtags.map(tag => `#${tag}`).join(" ")}`.trim();
  const changed = caption !== content.caption || cta !== content.cta || hashtags.join(" ") !== content.hashtags.join(" ");
  async function copy() {
    try { await navigator.clipboard.writeText(full); setCopied(true); setTimeout(() => setCopied(false), 1500); }
    catch { download(`${slug(brief.brand)}-post.txt`, full); }
  }
  return <div className="generator-layout">
    <section className="panel tool-panel form-stack">
      <Field label="Caption"><textarea rows="9" value={caption} maxLength={4000} onChange={e => setCaption(e.target.value)} /></Field>
      <Field label="Call to action"><input value={cta} maxLength={300} onChange={e => setCta(e.target.value)} /></Field>
      <Field label="Hashtags"><textarea rows="2" value={tags} onChange={e => setTags(e.target.value)} /></Field>
      <div className="action-row">
        <button className="button primary" disabled={disabled || !changed || !caption.trim() || !cta.trim()} onClick={() => onSave({ caption, cta, hashtags })}><Save size={15} /> Save changes</button>
        <button className="button secondary" onClick={copy}>{copied ? <Check size={15} /> : <Copy size={15} />}{copied ? "Copied" : "Copy post"}</button>
        <button className="button secondary" onClick={() => download(`${slug(brief.brand)}-post.txt`, full)}><Download size={15} /> Download</button>
      </div>
    </section>
    <div className="post-preview"><div className="post-head"><span className="post-avatar">{brief.brand.slice(0, 1).toUpperCase()}</span><strong>{brief.brand}</strong><small>{brief.platform}</small></div>
      <p className="post-text">{caption}</p><p className="post-cta">{cta}</p><p className="post-tags">{hashtags.map(tag => `#${tag}`).join(" ")}</p>
      <small className="char-count">{full.length} characters</small></div>
  </div>;
}

function usePhoto(assetId, accessKey, onNotice) {
  const [photo, setPhoto] = useState(null);
  useEffect(() => {
    if (!assetId) { setPhoto(null); return undefined; }
    let url;
    let cancelled = false;
    fetchImageUrl(assetId, accessKey).then(objectUrl => { url = objectUrl; return loadImage(objectUrl); })
      .then(image => { if (!cancelled) setPhoto(image); })
      .catch(error => { if (!cancelled) onNotice(error.message); });
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url); };
  }, [assetId, accessKey]);
  return photo;
}

// The chosen template and colours are shared by the image and video, and remembered per project.
function useLook(projectId) {
  const storageKey = `cerealbox-look-${projectId}`;
  const [look, setLookState] = useState(() => {
    try { return { template: "bold", palette: "royal", color: "#4931be", ...JSON.parse(localStorage.getItem(storageKey) || "{}") }; }
    catch { return { template: "bold", palette: "royal", color: "#4931be" }; }
  });
  const setLook = changes => setLookState(current => {
    const next = { ...current, ...changes };
    try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* storage full or blocked */ }
    return next;
  });
  return [look, setLook];
}

const paletteOf = look => look.palette === "brand" ? customPalette(look.color) : PALETTES[look.palette] || PALETTES.royal;

function useFontsReady() {
  const [ready, setReady] = useState(false);
  useEffect(() => { ensureFonts().then(() => setReady(true)); }, []);
  return ready;
}

function LookPicker({ look, setLook }) {
  return <>
    <div className="field"><span>Design</span><div className="template-row">{Object.entries(TEMPLATES).map(([key, item]) =>
      <button type="button" key={key} className={`template-chip ${look.template === key ? "on" : ""}`} aria-pressed={look.template === key} onClick={() => setLook({ template: key })}>
        <span className={`template-thumb ${key}`} />{item.label}</button>)}</div></div>
    <div className="field"><span>Colours</span><div className="swatch-row">
      {Object.entries(PALETTES).map(([key, item]) => <button type="button" key={key} title={item.label} aria-label={item.label} aria-pressed={look.palette === key}
        className={`swatch ${look.palette === key ? "on" : ""}`} style={{ background: `linear-gradient(135deg, ${item.from}, ${item.to})` }} onClick={() => setLook({ palette: key })} />)}
      <label className={`swatch custom ${look.palette === "brand" ? "on" : ""}`} title="Your brand colour" style={{ background: look.color }}>
        <input type="color" aria-label="Your brand colour" value={look.color} onChange={e => setLook({ palette: "brand", color: e.target.value })} /></label>
    </div></div>
  </>;
}

function ImageEditor({ look, setLook, content, brief, config, accessKey, disabled, onSave, onGenerate, onNotice }) {
  const defaultFormat = ["TikTok", "YouTube Shorts"].includes(brief.platform) ? "story" : brief.platform === "Instagram" ? "portrait" : "square";
  const [format, setFormat] = useState(defaultFormat);
  const [headline, setHeadline] = useState(content.imageHeadline);
  const [cta, setCta] = useState(content.cta);
  const [prompt, setPrompt] = useState(content.imagePrompt);
  const [usePicture, setUsePicture] = useState(true);
  const fontsReady = useFontsReady();
  const photo = usePhoto(content.imageAssetId, accessKey, onNotice);
  const canvas = useRef(null);
  const palette = paletteOf(look);
  useEffect(() => {
    drawPost(canvas.current, { format, template: look.template, palette, photo: usePicture ? photo : null, brand: brief.brand, headline, cta });
  }, [format, look, photo, usePicture, headline, cta, brief.brand, fontsReady]);
  const changed = headline !== content.imageHeadline || prompt !== content.imagePrompt;
  const saveText = () => onSave({ imageHeadline: headline, imagePrompt: prompt });
  async function generate() {
    if (changed && !(await saveText())) return;
    onGenerate(FORMATS[format].aspectRatio);
  }
  return <div className="generator-layout">
    <section className="panel tool-panel form-stack">
      <LookPicker look={look} setLook={setLook} />
      <Field label="Size"><select value={format} onChange={e => setFormat(e.target.value)}>{Object.entries(FORMATS).map(([value, item]) => <option key={value} value={value}>{item.label}</option>)}</select></Field>
      <Field label="Headline on the image"><input value={headline} maxLength={90} onChange={e => setHeadline(e.target.value)} /></Field>
      <Field label="Button text"><input value={cta} maxLength={40} onChange={e => setCta(e.target.value)} /></Field>
      {photo && <label className="review-control"><input type="checkbox" checked={usePicture} onChange={e => setUsePicture(e.target.checked)} />Use the AI picture in the design</label>}
      <Field label="Picture description for the AI"><textarea rows="4" value={prompt} maxLength={2000} onChange={e => setPrompt(e.target.value)} /></Field>
      {config.imagesEnabled
        ? <button className="button primary" disabled={disabled || !prompt.trim() || !headline.trim()} onClick={generate}><Sparkles size={15} /> {photo ? "Create a new AI picture" : "Create AI picture"}</button>
        : <p className="helper-note">AI pictures are off, so the design uses shapes and colours instead of a photo. To turn them on, add GEMINI_IMAGE_MODEL in Render. Gemini charges for each picture.</p>}
      <div className="action-row">
        <button className="button secondary" disabled={disabled || !changed || !headline.trim() || !prompt.trim()} onClick={saveText}><Save size={15} /> Save text</button>
        <button className="button primary" onClick={() => canvas.current.toBlob(blob => blob && download(`${slug(brief.brand)}-${look.template}-${format}.png`, blob), "image/png")}><Download size={15} /> Download PNG</button>
      </div>
      {content.imageModel && <small className="muted">Picture made with {content.imageModel}. Check it before posting.</small>}
    </section>
    <div className="media-preview"><canvas ref={canvas} aria-label="Image preview" /></div>
  </div>;
}

function VideoEditor({ look, setLook, content, brief, idea, accessKey, disabled, onSave, onNotice }) {
  const [scenes, setScenes] = useState(content.scenes);
  const [index, setIndex] = useState(0);
  const [captions, setCaptions] = useState(true);
  const [endCard, setEndCard] = useState(true);
  const [music, setMusic] = useState("upbeat");
  const [transition, setTransition] = useState("slide");
  const [rendering, setRendering] = useState(false);
  const [video, setVideo] = useState(null);
  const fontsReady = useFontsReady();
  const photo = usePhoto(content.imageAssetId, accessKey, onNotice);
  const canvas = useRef(null);
  const valid = scenes.length > 0 && scenes.every(scene => scene.title.trim() && scene.voiceover.trim() && Number.isInteger(scene.seconds) && scene.seconds >= 1 && scene.seconds <= 15);
  const total = valid ? videoDuration(scenes, endCard) : scenes.reduce((sum, scene) => sum + (Number(scene.seconds) || 0), 0);
  const changed = JSON.stringify(scenes) !== JSON.stringify(content.scenes);
  const options = { photo, palette: paletteOf(look), style: look.template, brand: brief.brand, cta: content.cta, captions, endCard, music, transition };

  useEffect(() => { if (scenes[index] && valid) previewScene(canvas.current, scenes, index, options); }, [scenes, index, photo, look, captions, fontsReady]);
  useEffect(() => () => { if (video) URL.revokeObjectURL(video.url); }, [video]);
  useEffect(() => { setVideo(null); }, [scenes, photo, look, captions, endCard, music, transition]);

  const update = (i, field, value) => setScenes(current => current.map((scene, n) => n === i ? { ...scene, [field]: value } : scene));
  async function render() {
    setRendering(true);
    onNotice("");
    try { const blob = await renderVideo(scenes, options); setVideo({ blob, url: URL.createObjectURL(blob) }); }
    catch (error) { onNotice(error.message); }
    finally { setRendering(false); }
  }
  const script = [`${brief.brand}: ${idea.title}`, `Hook: ${idea.hook}`, ...scenes.map((scene, i) => `${i + 1}. ${scene.title} (${scene.seconds}s)\nShot: ${scene.visual}\nOn screen: ${scene.onScreenText}\nVoiceover: ${scene.voiceover}`)].join("\n\n");

  return <div className="generator-layout">
    <section className="panel tool-panel form-stack">
      <LookPicker look={look} setLook={setLook} />
      <div className="two-fields">
        <Field label="Music"><select value={music} onChange={e => setMusic(e.target.value)}>{Object.entries(MUSIC).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></Field>
        <Field label="Transitions"><select value={transition} onChange={e => setTransition(e.target.value)}><option value="slide">Slide</option><option value="zoom">Zoom</option><option value="fade">Fade</option></select></Field>
      </div>
      <label className="review-control"><input type="checkbox" checked={captions} onChange={e => setCaptions(e.target.checked)} />Show voiceover as captions</label>
      <label className="review-control"><input type="checkbox" checked={endCard} onChange={e => setEndCard(e.target.checked)} />Finish with a brand end card</label>
      <div className="panel-heading"><div><h3>Video script</h3><p>{scenes.length} scenes · {Math.round(total)} seconds in total</p></div></div>
      {scenes.map((scene, i) => <div className={`scene-editor ${i === index ? "current" : ""}`} key={i} onFocus={() => setIndex(i)}>
        <div className="scene-top"><input aria-label="Scene title" value={scene.title} maxLength={100} onChange={e => update(i, "title", e.target.value)} />
          <input aria-label="Seconds" type="number" min="1" max="15" value={scene.seconds} onChange={e => update(i, "seconds", Number(e.target.value))} /><span>sec</span>
          <button className="icon-button" aria-label="Remove scene" disabled={scenes.length < 2} onClick={() => { setScenes(scenes.filter((_, n) => n !== i)); setIndex(0); }}><Trash2 size={14} /></button></div>
        <label><small>On-screen text</small><input value={scene.onScreenText} maxLength={80} onChange={e => update(i, "onScreenText", e.target.value)} /></label>
        <label><small>Voiceover</small><textarea rows="2" value={scene.voiceover} maxLength={600} onChange={e => update(i, "voiceover", e.target.value)} /></label>
        <label><small>Shot (what the camera shows)</small><textarea rows="2" value={scene.visual} maxLength={600} onChange={e => update(i, "visual", e.target.value)} /></label>
      </div>)}
      {scenes.length < 8 && <button className="button secondary" onClick={() => setScenes([...scenes, { title: "New scene", seconds: 3, visual: "", voiceover: "", onScreenText: "" }])}><Plus size={14} /> Add scene</button>}
      <div className="action-row">
        <button className="button secondary" disabled={disabled || !changed || !valid} onClick={() => onSave({ scenes })}><Save size={15} /> Save script</button>
        <button className="button secondary" onClick={() => download(`${slug(brief.brand)}-video-script.txt`, script)}><Download size={15} /> Script</button>
      </div>
      <button className="button primary" disabled={disabled || rendering || !valid} onClick={render}>{rendering ? <><span className="spinner" /> Recording {Math.round(total)}s video…</> : <><Video size={15} /> Make the video</>}</button>
      {video && <button className="button secondary" onClick={() => download(`${slug(brief.brand)}-video.webm`, video.blob)}><Download size={15} /> Download video (WebM)</button>}
      <small className="muted">{photo ? "The video uses your AI picture as its background." : "Create an AI picture on the Image tab to use it as the video background."} Music is made in your browser, so there are no licence worries. Add your voiceover in any video app.</small>
    </section>
    <div className="media-preview video-preview">
      <canvas ref={canvas} aria-label="Video frame preview" hidden={Boolean(video)} />
      {video && <video controls playsInline autoPlay src={video.url} />}
      <div className="scene-dots">{scenes.map((scene, i) => <button key={i} className={i === index ? "active" : ""} aria-label={`Preview scene ${i + 1}`} onClick={() => { setVideo(null); setIndex(i); }}>{i + 1}</button>)}</div>
    </div>
  </div>;
}

function Field({ label, children }) { return <label className="field"><span>{label}</span>{children}</label>; }

export default App;
