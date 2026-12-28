export function metrics(rows) {
  const sum = key => rows.reduce((total, row) => total + row[key], 0);
  const spend = sum("spend");
  const impressions = sum("impressions");
  const clicks = sum("clicks");
  const conversions = sum("conversions");
  return { spend, impressions, clicks, conversions, ctr: impressions ? clicks / impressions * 100 : null,
    cpa: conversions ? spend / conversions : null, roas: spend ? sum("revenue") / spend : null };
}

export function recommendations(rows) {
  const groups = new Map();
  for (const row of rows) {
    const key = JSON.stringify([row.client, row.ad]);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  return [...groups.values()].flatMap(group => {
    const history = group.sort((a, b) => a.date.localeCompare(b.date)).slice(-4);
    if (history.length < 2) return [];
    const { ad, client } = history[0];
    const recent = metrics(history.slice(-2));
    const baseline = metrics(history.slice(0, -2));
    const evidence = recent.conversions === 0 && recent.spend >= 50
      ? `$${recent.spend} in spend and zero conversions over the last two reporting dates.`
      : recent.cpa && history.length === 4 && baseline.cpa && recent.cpa >= baseline.cpa * 1.3
        ? `CPA rose from $${baseline.cpa.toFixed(2)} to $${recent.cpa.toFixed(2)} versus the previous two reporting dates.` : null;
    return evidence ? [{ id: JSON.stringify([client, ad, history.at(-1).date, evidence]), ad, client, evidence,
      action: recent.conversions ? "Review creative fatigue and test a fresh hook." : "Check event tracking and the landing page before changing spend." }] : [];
  });
}

