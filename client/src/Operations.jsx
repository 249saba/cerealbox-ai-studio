import React, { useState } from "react";
import { Heading, WorkflowNotes } from "./Production";
import { download, metrics, recommendations, workflow } from "./workflow-data";

function csvText(value) {
  const safe = /^[=+@\-\t\r\n]/.test(value) ? "'" + value : value;
  return '"' + safe.replaceAll('"', '""') + '"';
}

const money = value => value === null ? "—" : `$${value.toFixed(2)}`;

export function Operations({ name, client, setClient, decisions, performance, onImport, onDecision, navigate }) {
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [message, setMessage] = useState("");
  const clients = [...new Set(performance.map(row => row.client))].sort();
  const clientRows = performance.filter(row => !client || row.client === client);
  const rows = clientRows.filter(row => (!start || row.date >= start) && (!end || row.date <= end));
  const summary = metrics(rows);
  const dates = [...new Set(rows.map(row => row.date))];
  const suggestions = recommendations(clientRows);

  async function run(action, success) {
    setBusy(true);
    setNote("");
    setMessage("");
    try { await action(); setMessage(success); }
    catch (error) { setNote(error.message); }
    finally { setBusy(false); }
  }

  async function importFile(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const file = new FormData(form).get("report");
    await run(async () => {
      if (file.size > 900000) throw new Error("Select a JSON file smaller than 900 KB.");
      let data;
      try { data = JSON.parse(await file.text()); }
      catch { throw new Error("The selected file does not contain valid JSON."); }
      await onImport(data);
      form.reset();
    }, "Performance rows saved to MongoDB.");
  }

  function record(item, status) {
    return run(() => onDecision(item.id, status), "Decision recorded.");
  }

  if (name === "Ads Agent") {
    return <><Heading title={name} description="Review recommendations against the latest imported reporting dates." />
      <section className="panel tool-panel form-stack">
        <ClientFilter clients={clients} client={client} setClient={setClient} />
        {note && <p role="alert">{note}</p>}{message && <p role="status">{message}</p>}
        {suggestions.length === 0 && <p>{clientRows.length ? "No recommendations triggered for this client." : "Import performance data in Toast Analytics to review recommendations."}</p>}
        {suggestions.map(item => <article className="variation-card" key={item.id}>
          <strong>{item.ad}</strong><p>{item.client} · {item.evidence}</p><p>{item.action}</p>
          {decisions[item.id] ? <p className="status-pill">{decisions[item.id].status} · {new Date(decisions[item.id].date).toLocaleString()}</p>
            : <div className="action-row"><button className="button primary" disabled={busy} onClick={() => record(item, "Approved for review")}>Approve recommendation</button>
              <button className="button secondary" disabled={busy} onClick={() => record(item, "Dismissed")}>Dismiss</button></div>}
        </article>)}
        <div className="action-row">
          <button className="button secondary" onClick={() => navigate("Toast Analytics")}>Inspect Toast data</button>
          <button className="button secondary" disabled={!Object.keys(decisions).length} onClick={() => download("cerealbox-decision-log.json", JSON.stringify(decisions, null, 2), "application/json")}>Export decision log</button>
        </div>
      </section><WorkflowNotes name={name} /></>;
  }

  const cards = [
    ["Spend", money(summary.spend)], ["Conversions", summary.conversions],
    ["CTR", summary.ctr === null ? "—" : `${summary.ctr.toFixed(2)}%`],
    ["CPA", money(summary.cpa)], ["ROAS", summary.roas === null ? "—" : `${summary.roas.toFixed(2)}×`]
  ];
  return <><Heading title={name} description="Analyze uploaded ad performance in USD." />
    <form className="panel tool-panel form-stack" onSubmit={importFile}>
      <h3>Import performance data</h3>
      <p>Upload a JSON array from your reporting workflow. Each row needs client, ad, date, spend, impressions, clicks, conversions and revenue. Use USD and one row per client, ad and day.</p>
      <label className="field">Performance JSON<input name="report" type="file" accept=".json,application/json" required /></label>
      <button className="button primary" disabled={busy}>{busy ? "Importing…" : "Import to MongoDB"}</button>
      {note && <p role="alert">{note}</p>}{message && <p role="status">{message}</p>}
    </form>
    <div className="panel tool-panel action-row">
      <ClientFilter clients={clients} client={client} setClient={setClient} />
      <label className="field">From<input type="date" value={start} onChange={e => setStart(e.target.value)} /></label>
      <label className="field">To<input type="date" value={end} onChange={e => setEnd(e.target.value)} /></label>
    </div>
    <div className="stats-grid analytics-stats">{cards.map(([label, value]) => <div key={label} className="stat-card"><div className="stat-label">{label}</div><div className="stat-value">{value}</div></div>)}</div>
    <section className="panel tool-panel form-stack">
      <h3>Daily conversions</h3>
      {dates.map(date => {
        const count = metrics(rows.filter(row => row.date === date)).conversions;
        return <div className="trend-row" key={date}><span>{date.slice(5)}</span><meter aria-label={`Conversions on ${date}`} min="0" max={Math.max(1, ...dates.map(day => metrics(rows.filter(row => row.date === day)).conversions))} value={count} /><strong>{count}</strong></div>;
      })}
      {rows.length === 0 && <p>{start > end ? "Choose an end date on or after the start date." : "No rows in this date range."}</p>}
      {rows.length > 0 && <div className="table-scroll"><table><thead><tr><th>Date</th><th>Client</th><th>Ad</th><th>Spend</th><th>Impressions</th><th>Clicks</th><th>Conversions</th><th>Revenue</th></tr></thead>
        <tbody>{rows.map(row => <tr key={row.id}><td>{row.date}</td><td>{row.client}</td><td>{row.ad}</td><td>{money(row.spend)}</td><td>{row.impressions.toLocaleString()}</td><td>{row.clicks}</td><td>{row.conversions}</td><td>{money(row.revenue)}</td></tr>)}</tbody></table></div>}
      <div className="action-row">
        <button className="button secondary" disabled={!rows.length} onClick={() => download("cerealbox-performance.csv", [
          "date,client,ad,spend_usd,impressions,clicks,conversions,revenue_usd",
          ...rows.map(row => [row.date, row.client, row.ad, row.spend, row.impressions, row.clicks, row.conversions, row.revenue].map(value => typeof value === "string" ? csvText(value) : value).join(","))
        ].join("\n"), "text/csv")}>Export rows as CSV</button>
        <button className="button primary" onClick={() => navigate("Ads Agent")}>Open Ads Agent</button>
      </div>
    </section><WorkflowNotes name={name} /></>;
}

function ClientFilter({ clients, client, setClient }) {
  return <label className="field">Client account<select value={client} onChange={e => setClient(e.target.value)}><option value="">All imported accounts</option>{clients.map(name => <option key={name}>{name}</option>)}</select></label>;
}

const milestones = [
  ["First 2 weeks", "Brief, Idea Generator, Copywriter", "Build these first so every creative tool has an approved angle and reusable copy. Agree on a review rubric and collect 10 anonymized briefs.", "Five distinct concepts per brief. At least 8 of 10 briefs yield one reviewer-approved idea. Record baseline review time."],
  ["Day 30", "Static Creative, Script Writer, Landing Pages", "Use approved ideas and copy with brand templates. Add exports, layout checks and versioned reviewer feedback.", "Produce and review one PNG, one timed script and one mobile-tested page for each of three briefs."],
  ["Day 60", "UGC Video, Video Editing, Toast Analytics", "Pilot consented footage and compare a video provider with the template workflow. Add a read-only Meta test adapter after agreeing attribution rules.", "Deliver three approved vertical cuts. Reconcile spend and conversions with expected fixture totals across all sample accounts."],
  ["Day 90", "Ads Agent and multi-client pilot", "Require reconciled Toast data, named approvers and a rollback procedure. Pilot recommendations in shadow mode before approving any test write.", "Review 20 recommendations for usefulness. Log every decision and verify every attempted test write requires approval."]
];

export function Walkthrough({ navigate }) {
  return <><Heading title="Portfolio Walkthrough" description="CerealBox candidate challenge prototype · Saba Areej" />
    <section className="panel tool-panel form-stack"><h3>Screen-share walkthrough</h3>
      <ol className="walkthrough-list">
        <li>Pick <strong>a saved campaign</strong> and generate ideas. Use an angle in the Copywriter.</li>
        <li>Open Static Creative and Landing Pages to see the draft copy inherited from the campaign.</li>
        <li>Approve a script, open UGC, then adjust pacing and captions in Video Editor.</li>
        <li>Import a performance report in Toast and review the evidence in the Ads Agent.</li>
      </ol>
      <button className="button primary" onClick={() => navigate("Idea Generator")}>Start with Idea Generator</button>
    </section>
    <section className="panel tool-panel form-stack"><h3>Workflow map</h3>
      {Object.keys(workflow).map(name => <WorkflowNotes key={name} name={name} />)}
    </section>
    <section className="panel tool-panel form-stack"><h3>Implementation roadmap</h3>
      {milestones.map(([time, title, dependencies, success]) => <article className="variation-card" key={time}><small>{time}</small><h3>{title}</h3><p>{dependencies}</p><p><strong>Completion criteria</strong> {success}</p></article>)}
    </section>
    <section className="panel tool-panel form-stack"><h3>Operating the workflows</h3>
      <p><strong>Architecture</strong> React manages the brief and review screens. Express keeps provider credentials on the server. Route text generation through Gemini or OpenAI. Use Canvas for static previews and browser recording for the animatic.</p>
      <p><strong>Quality controls</strong> Pass approved facts into prompts, validate output shape and record the brief, model version and reviewer decision. Re-run a fixed set of briefs on prompt changes and track distinct ideas, rejected claims and approval time.</p>
      <p><strong>Maintenance</strong> Alert on provider errors, stale reporting and rising rejection rates. Retry transient failures with a cap, queue renders and retain the last successful import for reconciliation.</p>
      <p><strong>Scale and cost</strong> Use tenant-scoped storage and roles, object storage for assets and per-client quotas. Track token usage, provider video seconds, render retries and storage. Cache drafts and require approval before expensive renders.</p>
      <p><strong>Next step</strong> Pilot the idea-to-static flow with anonymized briefs and compare review time and approval rate with the current process. Add real video or ad adapters after the review and data controls are in place.</p>
    </section></>;
}
