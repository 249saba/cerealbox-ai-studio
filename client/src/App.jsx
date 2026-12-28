import React, { useEffect, useMemo, useState } from "react";
import {
  Activity, ArrowUpRight, BarChart3, Bot, CheckCircle2, ChevronDown,
  CircleHelp, Clapperboard, FileText, Image, LayoutDashboard, Lightbulb,
  Plus, Search, Sparkles, Target, Video, WandSparkles,
  X
} from "lucide-react";

import { apiRequest } from "./api";
import { StaticCreative, ScriptWriter, VideoStudio, LandingPage, WorkflowNotes } from "./Production";
import { Operations, Walkthrough } from "./Operations";

const navItems = [
  { label: "Overview", icon: LayoutDashboard },
  { label: "Campaigns", icon: Target },
  { label: "Idea Generator", icon: Lightbulb },
  { label: "AI Copywriter", icon: FileText },
  { label: "Static Creative", icon: Image },
  { label: "Script Writer", icon: Clapperboard },
  { label: "UGC Video", icon: Video },
  { label: "Video Editor", icon: WandSparkles },
  { label: "Ads Agent", icon: Bot },
  { label: "Landing Pages", icon: LayoutDashboard },
  { label: "Toast Analytics", icon: BarChart3 },
  { label: "Portfolio Walkthrough", icon: CircleHelp }
];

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
      await apiRequest("/campaigns", { key: draft.trim() });
      sessionStorage.setItem("cerealbox-access", draft.trim());
      setKey(draft.trim());
      setDraft("");
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }

  if (key) return <Workspace accessKey={key} onSignOut={() => {
    sessionStorage.removeItem("cerealbox-access");
    setKey("");
  }} />;

  return <main className="page-wrap"><form className="panel tool-panel form-stack login-panel" onSubmit={unlock}>
    <h1>CerealBox AI Studio</h1>
    <p>Enter the access key for your agency workspace.</p>
    <Field label="Workspace access key"><input type="password" value={draft} onChange={event => setDraft(event.target.value)} autoComplete="current-password" required /></Field>
    {error && <p role="alert">{error}</p>}
    <button className="button primary" disabled={busy}>{busy ? "Connecting…" : "Open workspace"}</button>
  </form></main>;
}

const initialBrief = { campaignName: "", audience: "", offer: "" };

function Workspace({ accessKey, onSignOut }) {
  const [active, setActive] = useState("Overview");
  const [campaigns, setCampaigns] = useState([]);
  const [selected, setSelected] = useState("");
  const [mode, setMode] = useState("");
  const [concept, setConcept] = useState(null);
  const [ideasMode, setIdeasMode] = useState("");
  const [script, setScript] = useState(null);
  const [account, setAccount] = useState("");
  const [decisions, setDecisions] = useState({});
  const [performance, setPerformance] = useState([]);
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const campaign = campaigns.find(item => item.id === selected);
  const brief = campaign;
  const [notice, setNotice] = useState("");
  const [showCampaignForm, setShowCampaignForm] = useState(false);
  const [search, setSearch] = useState("");
  const [ideaForm, setIdeaForm] = useState({
    ...initialBrief, objective: "Donations", tone: "Hopeful"
  });
  const [ideas, setIdeas] = useState([]);
  const [ideasLoading, setIdeasLoading] = useState(false);
  const [copyForm, setCopyForm] = useState({
    ...initialBrief, platform: "Meta Ads", tone: "Persuasive"
  });
  const [copy, setCopy] = useState(null);
  const [copyLoading, setCopyLoading] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const options = { key: accessKey, signal: AbortSignal.any([controller.signal, AbortSignal.timeout(40000)]) };
    const requests = [
      ["/health", data => setMode(data.aiMode)],
      ["/campaigns", data => { setCampaigns(data); if (data[0]) selectBrief(data[0]); }],
      ["/performance", setPerformance],
      ["/decisions", setDecisions]
    ];
    for (const [path, setter] of requests) {
      apiRequest(path, options).then(setter).catch(error => {
        if (!controller.signal.aborted) setNotice(error.message);
      });
    }
    return () => controller.abort();
  }, [accessKey]);

  function selectBrief(campaign) {
    const fields = { campaignName: campaign.name, audience: campaign.audience, offer: campaign.offer };
    setSelected(campaign.id);
    setIdeaForm(current => ({ ...current, ...fields, objective: campaign.objective }));
    setCopyForm(current => ({ ...current, ...fields }));
    setIdeas(campaign.ideas || []);
    setConcept(campaign.concept || null);
    setCopy(campaign.copy || null);
    setScript(campaign.script?.length ? campaign.script : null);
  }

  function cacheCampaign(id, fields) {
    setCampaigns(current => current.map(item => item.id === id ? { ...item, ...fields } : item));
  }

  async function useConcept(idea) {
    setSaving(true);
    try {
      const updated = await apiRequest(`/campaigns/${selected}`, { key: accessKey, method: "PATCH", body: { concept: idea } });
      cacheCampaign(selected, updated);
      setConcept(idea);
      setScript(null);
      setCopy(null);
      setCopyForm(current => ({ ...current, campaignName: ideaForm.campaignName, audience: ideaForm.audience, offer: ideaForm.offer }));
      setActive("AI Copywriter");
    } catch (error) { setNotice(error.message); }
    finally { setSaving(false); }
  }

  async function saveScript(scenes) {
    if (!scenes) return;
    setSaving(true);
    try {
      const updated = await apiRequest(`/campaigns/${selected}`, { key: accessKey, method: "PATCH", body: { script: scenes } });
      cacheCampaign(selected, updated);
      setScript(updated.script);
      setActive("UGC Video");
    } catch (error) { setNotice(error.message); }
    finally { setSaving(false); }
  }

  async function requestGeneration(kind, form) {
    return apiRequest(`/ai/${kind}`, { key: accessKey, method: "POST", body: { ...form, campaignId: selected } });
  }

  async function importRows(rows) {
    await apiRequest("/performance", { key: accessKey, method: "POST", body: { rows } });
    setPerformance(await apiRequest("/performance", { key: accessKey }));
  }

  async function recordDecision(id, status) {
    const record = await apiRequest("/decisions", { key: accessKey, method: "POST", body: { id, status } });
    setDecisions(current => ({ ...current, [id]: record }));
  }

  const filteredCampaigns = useMemo(() => {
    const term = search.toLowerCase();
    return campaigns.filter((campaign) =>
      campaign.name.toLowerCase().includes(term) ||
      campaign.client.toLowerCase().includes(term)
    );
  }, [campaigns, search]);

  async function createCampaign(event) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const payload = {
      name: form.get("name").trim(),
      client: form.get("client").trim(),
      objective: form.get("objective"),
      audience: form.get("audience").trim(),
      offer: form.get("offer").trim()
    };
    if (!payload.name || !payload.client || !payload.audience || !payload.offer) {
      setNotice("Complete all required campaign fields.");
      return;
    }
    setCreating(true);
    try {
      const campaign = await apiRequest("/campaigns", { key: accessKey, method: "POST", body: payload });
      setCampaigns(current => [campaign, ...current.filter(item => item.id !== campaign.id)]);
      selectBrief(campaign);
      setShowCampaignForm(false);
      setActive("Idea Generator");
      setNotice("Campaign created.");
    } catch (error) { setNotice(error.message); }
    finally { setCreating(false); }
  }

  async function generateIdeas(event) {
    event.preventDefault();
    setIdeasLoading(true);
    setNotice("");
    try {
      const data = await requestGeneration("ideas", ideaForm);
      setIdeas(data.ideas);
      cacheCampaign(selected, { ideas: data.ideas });
      setIdeasMode(data.mode);
    } catch (error) {
      setNotice(error.message);
    } finally {
      setIdeasLoading(false);
    }
  }

  async function generateCopy(event) {
    event.preventDefault();
    setCopyLoading(true);
    setNotice("");
    try {
      const result = await requestGeneration("copy", { ...copyForm, concept });
      setCopy(result);
      cacheCampaign(selected, { copy: result, script: [] });
      setScript(null);
    } catch (error) {
      setNotice(error.message);
    } finally {
      setCopyLoading(false);
    }
  }

  const stats = [
    { label: "Total campaigns", value: campaigns.length.toString(), change: "Saved in MongoDB", icon: Target, color: "purple" },
    { label: "AI ideas generated", value: ideas.length.toString(), change: "Latest generation", icon: Lightbulb, color: "orange" },
    { label: "Copy variations", value: copy ? "3" : "0", change: "Latest generation", icon: FileText, color: "blue" },
    { label: "Workflow status", value: "Ready", change: mode || "Connecting", icon: Activity, color: "green" }
  ];

  const creative = ["Idea Generator", "AI Copywriter", "Static Creative", "Script Writer", "UGC Video", "Video Editor", "Landing Pages"];
  const busy = ideasLoading || copyLoading || saving || creating;

  function renderContent() {
    if (creative.includes(active) && !brief) return <EmptyState title="Create a campaign first" text="Save a brief to start producing creative." action="New campaign" onClick={() => setShowCampaignForm(true)} />;
    if (["UGC Video", "Video Editor"].includes(active) && !script) return <EmptyState title="Approve a script first" text="Open Script Writer and approve the scenes you want to render." action="Open Script Writer" onClick={() => setActive("Script Writer")} />;
    if (active === "Campaigns") {
      return <CampaignsPage campaigns={filteredCampaigns} loading={false} search={search}
        setSearch={setSearch} onCreate={() => setShowCampaignForm(true)} />;
    }
    if (active === "Idea Generator") {
      return <IdeaPage form={ideaForm} setForm={setIdeaForm} onSubmit={generateIdeas}
        ideas={ideas} loading={ideasLoading || saving} mode={ideasMode || mode} onUse={useConcept} />;
    }
    if (active === "AI Copywriter") {
      return <CopyPage form={copyForm} setForm={setCopyForm} onSubmit={generateCopy}
        result={copy} loading={copyLoading} concept={concept} />;
    }
    if (active === "Static Creative") return <StaticCreative key={selected} brief={brief} concept={concept} copy={copy} />;
    if (active === "Script Writer") return <ScriptWriter key={selected} brief={brief} concept={concept} script={script} onSave={saveScript} saving={saving} />;
    if (active === "UGC Video" || active === "Video Editor") return <VideoStudio key={selected + active} name={active} brief={brief} script={script} onNext={() => setActive("Video Editor")} />;
    if (active === "Landing Pages") return <LandingPage key={selected} brief={brief} copy={copy} concept={concept} />;
    if (active === "Toast Analytics" || active === "Ads Agent") return <Operations key={active} name={active} client={account} setClient={setAccount} decisions={decisions} performance={performance} onImport={importRows} onDecision={recordDecision} navigate={setActive} />;
    if (active === "Portfolio Walkthrough") return <Walkthrough navigate={setActive} />;
    return <Overview campaigns={campaigns} stats={stats} onCreate={() => setShowCampaignForm(true)}
      setActive={setActive} />;
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">cb</div>
          <div><strong>cerealbox</strong><span>AI STUDIO</span></div>
        </div>
        <div className="workspace-switch">
          <div className="workspace-avatar">CB</div>
          <div><strong>Agency workspace</strong><small>Connected workspace</small></div>
          <ChevronDown size={15} />
        </div>
        <p className="nav-heading">WORKSPACE</p>
        <nav>
          {navItems.map(({ label, icon: Icon }) => (
            <button key={label} className={`nav-link ${active === label ? "active" : ""}`}
              disabled={busy} onClick={() => { setNotice(""); setActive(label); }}>
              <Icon size={17} strokeWidth={1.8} /><span>{label}</span>
              {label === "Idea Generator" && <span className="nav-dot" />}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="profile">
            <div className="profile-avatar">U</div>
            <div><strong>Saba Areej</strong><small>Campaign studio</small></div>
            <MoreDots />
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb"><span>Workspace</span><span>/</span><strong>{active}</strong></div>
          <div className="top-actions">
            <span className="environment"><span /> {mode ? mode.toUpperCase() : "CONNECTING"}</span>
            <button className="button secondary" disabled={busy} onClick={onSignOut}>Sign out</button>
          </div>
        </header>
        <div className="page-wrap">
          {notice && <div className="notice" role="status"><span>{notice}</span><button aria-label="Dismiss message" onClick={() => setNotice("")}><X size={15}/></button></div>}
          {creative.includes(active) && campaigns.length > 0
            && <label className="field campaign-picker">Campaign brief<select value={selected} disabled={busy} onChange={e => selectBrief(campaigns.find(item => item.id === e.target.value))}>
              {campaigns.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select></label>}
          {renderContent()}
        </div>
      </main>

      {showCampaignForm && <Modal title="Create a campaign" onClose={() => setShowCampaignForm(false)}>
        <form className="form-stack" onSubmit={createCampaign}>
          <Field label="Campaign name"><input name="name" placeholder="e.g. Education for Every Child" required /></Field>
          <Field label="Client name"><input name="client" placeholder="e.g. Bright Future Foundation" required /></Field>
          <Field label="Campaign objective"><select name="objective"><option>Donations</option><option>Lead generation</option><option>Sales</option><option>Awareness</option><option>Traffic</option></select></Field>
          <Field label="Target audience"><input name="audience" placeholder="e.g. Parents and education supporters" required /></Field>
          <Field label="Offer / key message"><textarea name="offer" placeholder="What are you asking people to do?" rows="3" required /></Field>
          <div className="modal-actions"><button type="button" className="button secondary" onClick={() => setShowCampaignForm(false)}>Cancel</button><button className="button primary" type="submit" disabled={creating}><Plus size={16}/>{creating ? "Saving…" : "Create campaign"}</button></div>
        </form>
      </Modal>}
    </div>
  );
}

function Overview({ campaigns, stats, onCreate, setActive }) {
  return <>
    <div className="welcome-row">
      <div><h1>CerealBox AI Studio</h1><p>Here's what's happening across your creative workspace.</p></div>
      <button className="button primary" onClick={onCreate}><Plus size={17}/>New campaign</button>
    </div>
    <div className="hero-panel">
      <div className="hero-copy"><div className="hero-tag"><Sparkles size={14}/> YOUR AI CREATIVE WORKSPACE</div>
        <h2>Turn campaign ideas<br/>into <em>creative that works.</em></h2>
        <p>Generate campaign concepts, write compelling copy and build creative workflows — all in one place.</p>
        <button className="button hero-button" onClick={() => setActive("Idea Generator")}>Explore idea generator <ArrowUpRight size={16}/></button>
      </div>
      <div className="hero-art"><div className="orb orb-one"/><div className="orb orb-two"/><div className="floating-card card-a"><Lightbulb size={18}/><span>Fresh ideas</span><strong>10 concepts</strong></div><div className="floating-card card-b"><FileText size={18}/><span>Copy variations</span><strong>Ready to review</strong></div><div className="hero-spark">✳</div></div>
    </div>
    <div className="section-heading"><div><h2>Workspace overview</h2><p>Your creative activity at a glance.</p></div><span className="period-label">All time <ChevronDown size={14}/></span></div>
    <div className="stats-grid">{stats.map(({label,value,change,icon:Icon,color}) => <div className="stat-card" key={label}><div className={`stat-icon ${color}`}><Icon size={19}/></div><div className="stat-label">{label}</div><div className="stat-value">{value}</div><div className="stat-change">{change}</div></div>)}</div>
    <div className="content-grid">
      <section className="panel campaign-panel"><div className="panel-heading"><div><h3>Recent campaigns</h3><p>Your latest campaign projects.</p></div><button className="text-button" onClick={() => setActive("Campaigns")}>View all <ArrowUpRight size={14}/></button></div>
        {campaigns.length ? <div className="recent-list">{campaigns.slice(0,4).map(c => <div className="recent-item" key={c.id}><div className="campaign-symbol">{c.name.slice(0,1).toUpperCase()}</div><div className="recent-info"><strong>{c.name}</strong><small>{c.client} · {c.objective}</small></div><span className="status-pill">Draft</span></div>)}</div> : <EmptyState title="No campaigns yet" text="Create your first campaign to start building creative workflows." action="Create campaign" onClick={onCreate}/>}
      </section>
      <section className="panel quick-panel"><div className="panel-heading"><div><h3>Quick actions</h3><p>Start creating with AI.</p></div><Sparkles size={19} className="muted-icon"/></div>
        <QuickAction icon={Lightbulb} title="Generate campaign ideas" text="Explore new creative directions" onClick={() => setActive("Idea Generator")}/>
        <QuickAction icon={FileText} title="Write ad copy" text="Create headlines and variations" onClick={() => setActive("AI Copywriter")}/>
        <QuickAction icon={Target} title="Create a campaign" text="Set up a new campaign brief" onClick={onCreate}/>
      </section>
    </div>
    <div className="footnote"><CheckCircle2 size={15}/> Prototype environment · No live client accounts connected</div>
  </>;
}

function CampaignsPage({ campaigns, loading, search, setSearch, onCreate }) {
  return <><div className="page-title-row"><div><div className="eyebrow">WORKSPACE</div><h1>Campaigns</h1><p>Manage your client campaigns and creative briefs.</p></div><button className="button primary" onClick={onCreate}><Plus size={17}/>New campaign</button></div>
    <div className="toolbar"><div className="search-box"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search campaigns or clients..." /></div><span className="result-count">{campaigns.length} campaigns</span></div>
    {loading ? <p className="muted">Loading campaigns...</p> : campaigns.length ? <div className="campaign-grid">{campaigns.map(c=><div className="campaign-card" key={c.id}><div className="campaign-card-top"><div className="campaign-symbol large">{c.name.slice(0,1).toUpperCase()}</div><span className="status-pill">Draft</span></div><h3>{c.name}</h3><p>{c.client}</p><div className="campaign-meta"><span>{c.objective}</span><span>{new Date(c.createdAt).toLocaleDateString()}</span></div><div className="campaign-audience"><small>TARGET AUDIENCE</small><p>{c.audience}</p></div></div>)}</div> : <EmptyState title="No matching campaigns" text="Create a campaign or change your search." action="New campaign" onClick={onCreate}/>}
  </>;
}

function IdeaPage({ form, setForm, onSubmit, ideas, loading, mode, onUse }) {
  const update = (key, value) => setForm(current => ({...current,[key]:value}));
  return <><div className="page-title-row"><div><div className="eyebrow">AI CREATIVE TOOLS</div><h1>Idea Generator <span className="new-pill">BETA</span></h1><p>Find fresh campaign angles and creative directions.</p></div></div>
    <div className="generator-layout"><section className="panel generator-form"><div className="panel-heading"><div><h3>Campaign brief</h3><p>Give the generator some context.</p></div><Lightbulb className="muted-icon"/></div>
      <form className="form-stack" onSubmit={onSubmit}><fieldset className="form-stack form-fields" disabled={loading}>
        <Field label="Campaign / product name"><input value={form.campaignName} readOnly placeholder="e.g. Education for Every Child" required /></Field>
        <Field label="Target audience"><input value={form.audience} readOnly placeholder="Who do you want to reach?" required /></Field>
        <Field label="Offer / key message"><textarea value={form.offer} readOnly placeholder="What is the campaign asking people to do?" rows="3" required /></Field>
        <div className="two-fields"><Field label="Objective"><select value={form.objective} onChange={e=>update("objective",e.target.value)}><option>Donations</option><option>Sales</option><option>Leads</option><option>Awareness</option><option>Traffic</option></select></Field><Field label="Tone"><select value={form.tone} onChange={e=>update("tone",e.target.value)}><option>Hopeful</option><option>Urgent</option><option>Emotional</option><option>Playful</option><option>Professional</option></select></Field></div>
        <button className="button primary full" disabled={loading}>{loading ? <span className="spinner"/> : <Sparkles size={16}/>} {loading ? "Generating ideas..." : "Generate campaign ideas"}</button>

      </fieldset></form>
    </section><section className="results-area"><div className="results-heading"><div><h3>Generated concepts</h3><p>{ideas.length ? `${ideas.length} concepts generated` : "Your campaign ideas will appear here."}</p></div><span className="ai-chip"><Sparkles size={13}/> {mode ? mode.toUpperCase() : "AI OUTPUT"}</span></div>
      {ideas.length ? <div className="idea-list">{ideas.map((idea,i)=><article className="idea-card" key={i}><div className="idea-card-top"><span className="idea-number">CONCEPT 0{i+1}</span><span className="idea-angle">{idea.angle}</span></div><h3>{idea.title}</h3><p>{idea.description}</p><div className="idea-hook"><small>HOOK</small><strong>“{idea.hook}”</strong></div><div className="idea-footer"><span><Target size={14}/> {idea.format}</span><button className="text-button" onClick={()=>navigator.clipboard?.writeText(`${idea.title}\n${idea.description}\nHook: ${idea.hook}`)}>Copy concept</button><button className="text-button" disabled={loading} onClick={() => onUse(idea)}>Use in Copywriter</button></div></article>)}</div> : <div className="empty-results"><div className="empty-illustration"><Lightbulb size={29}/></div><h3>Ideas start here</h3><p>Complete the campaign brief and generate concepts tailored to your audience and objective.</p></div>}
    </section></div><WorkflowNotes name="Idea Generator" />
  </>;
}

function CopyPage({ form, setForm, onSubmit, result, loading, concept }) {
  const update=(key,value)=>setForm(current=>({...current,[key]:value}));
  return <><div className="page-title-row"><div><div className="eyebrow">AI CREATIVE TOOLS</div><h1>AI Copywriter</h1><p>Generate campaign-ready messaging and copy variations.</p></div></div>
    <div className="generator-layout"><section className="panel generator-form"><div className="panel-heading"><div><h3>Copy brief</h3><p>{concept ? `Selected concept · ${concept.title}` : "Describe what you’re advertising."}</p></div><FileText className="muted-icon"/></div>
      <form className="form-stack" onSubmit={onSubmit}><fieldset className="form-stack form-fields" disabled={loading}>
        <Field label="Campaign / product name"><input value={form.campaignName} readOnly placeholder="Campaign name" required /></Field>
        <Field label="Target audience"><input value={form.audience} readOnly placeholder="Target audience" required /></Field>
        <Field label="Offer / key message"><textarea value={form.offer} readOnly placeholder="Main benefit or message" rows="3" required /></Field>
        <div className="two-fields"><Field label="Platform"><select value={form.platform} onChange={e=>update("platform",e.target.value)}><option>Meta Ads</option><option>Instagram</option><option>Facebook</option><option>TikTok</option></select></Field><Field label="Tone"><select value={form.tone} onChange={e=>update("tone",e.target.value)}><option>Persuasive</option><option>Emotional</option><option>Friendly</option><option>Urgent</option><option>Professional</option></select></Field></div>
        <button className="button primary full" disabled={loading}>{loading ? <span className="spinner"/> : <Sparkles size={16}/>} {loading ? "Writing copy..." : "Generate ad copy"}</button>
      </fieldset></form>
    </section><section className="results-area"><div className="results-heading"><div><h3>Copy variations</h3><p>{result ? "Review and refine the generated messaging." : "Your generated ad copy will appear here."}</p></div><span className="ai-chip"><Sparkles size={13}/> {result ? result.mode.toUpperCase() : "DRAFT"}</span></div>
      {result ? <div className="copy-results"><div className="copy-primary"><small>PRIMARY TEXT</small><p>{result.primaryText}</p><button className="text-button" onClick={()=>navigator.clipboard?.writeText(result.primaryText)}>Copy text</button></div><div className="copy-two"><div className="copy-box"><small>HEADLINE</small><strong>{result.headline}</strong></div><div className="copy-box"><small>CALL TO ACTION</small><strong>{result.cta}</strong></div></div>{result.variations.map((v,i)=><div className="variation-card" key={i}><small>VARIATION {i+1}</small><p>{v}</p><button className="text-button" onClick={()=>navigator.clipboard?.writeText(v)}>Copy variation</button></div>)}</div> : <div className="empty-results"><div className="empty-illustration"><FileText size={29}/></div><h3>Words that move people</h3><p>Enter your brief to generate primary text, headlines, calls to action and alternative messaging.</p></div>}
    </section></div><WorkflowNotes name="AI Copywriter" />
  </>;
}

function Field({label,children}) { return <label className="field"><span>{label}</span>{children}</label>; }
function QuickAction({icon:Icon,title,text,onClick}) { return <button className="quick-action" onClick={onClick}><span className="quick-icon"><Icon size={18}/></span><span><strong>{title}</strong><small>{text}</small></span><ArrowUpRight size={16}/></button>; }
function EmptyState({title,text,action,onClick}) { return <div className="empty-state"><div className="empty-illustration"><Target size={26}/></div><h3>{title}</h3><p>{text}</p><button className="button secondary" onClick={onClick}>{action}</button></div>; }
function Modal({title,onClose,children}) { return <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}><div className="modal"><div className="modal-heading"><h2>{title}</h2><button className="icon-button" onClick={onClose}><X size={18}/></button></div>{children}</div></div>; }
function MoreDots() { return <span className="more-dots">···</span>; }

export default App;
