export { metrics, recommendations } from "../../shared/analytics.mjs";

export const workflow = {
  "Idea Generator": ["Campaign brief → five angles → select a concept", "LLM proposes distinct angles, hooks and formats.", "Creative lead checks originality, audience fit and evidence."],
  "AI Copywriter": ["Brief and selected concept → headline, primary text, CTA and three variations", "LLM drafts platform-specific options from approved facts.", "Copy lead verifies claims, tone and platform limits."],
  "Static Creative": ["Concept and copy → template → PNG", "LLM can propose the layout and draft overlays. Canvas composes the demo asset.", "Designer checks hierarchy, readability, rights and brand fit."],
  "Script Writer": ["Brief and hook → timed script → review → UGC", "LLM can draft dialogue and shots. The demo uses a timed template.", "Producer checks pacing, factual claims and shoot feasibility."],
  "UGC Video": ["Approved script → storyboard → vertical animatic → export", "A future provider could generate voice and performer footage from an approved script.", "Producer signs off on talent consent, disclosure and final cut."],
  "Video Editor": ["Approved shots → pacing, captions and end card → video export", "A future transcription model could suggest caption timings and remove pauses.", "Editor checks caption accuracy, safe zones, audio mix and cuts."],
  "Landing Pages": ["Brief and approved copy → responsive preview → HTML export", "LLM can draft sections and CTA variants. A fixed template handles layout.", "Web lead tests mobile layout, accessibility and conversion tracking before release."],
  "Ads Agent": ["Toast evidence → recommendation → human decision → sandbox log", "Rules flag anomalies. An LLM could explain findings using the supplied metrics.", "Media buyer validates attribution and signs off on every change."],
  "Toast Analytics": ["Imported performance rows → client filter → daily trend and KPIs → CSV", "Metrics use deterministic aggregation. An LLM could summarize the verified results.", "Analyst checks currencies, date windows, attribution and event discrepancies."]
};

export function makeScript(brief, hook, duration) {
  return [
    { title: "Hook", seconds: Math.round(duration * 0.2), line: hook || `What could change with one simple action?`, shot: "Open on a close-up. Put the question on screen immediately." },
    { title: "Show the idea", seconds: Math.round(duration * 0.5), line: brief.offer, shot: "Cut to approved footage that illustrates the offer." },
    { title: "Call to action", seconds: duration - Math.round(duration * 0.2) - Math.round(duration * 0.5), line: `See how to get involved with ${brief.name}.`, shot: "End on the campaign name and a readable call to action." }
  ];
}

export function download(name, content, type = "text/plain") {
  const url = URL.createObjectURL(content instanceof Blob ? content : new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
