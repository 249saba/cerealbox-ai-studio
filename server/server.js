import "dotenv/config";
import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import { createHash, timingSafeEqual } from "node:crypto";
import { createAiRoutes } from "./routes/ai.route.js";
import { Campaign, Performance, Decision } from "./models.js";
import { recommendations } from "../client/src/analytics.mjs";

const { MONGODB_URI, WORKSPACE_ACCESS_KEY, PORT = 5000 } = process.env;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || process.env.FRONTEND_URL;
if (!MONGODB_URI || !WORKSPACE_ACCESS_KEY || WORKSPACE_ACCESS_KEY.length < 24) {
  throw new Error("Set MONGODB_URI and a WORKSPACE_ACCESS_KEY of at least 24 characters.");
}

const { mode, router: aiRoutes } = createAiRoutes();
const app = express();
const digest = input => createHash("sha256").update(input).digest();
const accessDigest = digest(`Bearer ${WORKSPACE_ACCESS_KEY}`);
const wrap = handler => (req, res, next) => Promise.resolve(handler(req, res)).catch(next);
const text = (value, max = 2000) => typeof value === "string" && value.trim().length > 0 && value.length <= max;
const view = ({ _id, __v, ...data }) => ({ ...data, id: String(_id) });
const validId = id => mongoose.isObjectIdOrHexString(id);
const numberFields = ["spend", "impressions", "clicks", "conversions", "revenue"];

app.use(cors({ origin: (CLIENT_ORIGIN || "http://localhost:5173").split(",").map(origin => origin.trim()) }));
app.get("/api/health", (_req, res) => {
  const ready = mongoose.connection.readyState === 1;
  res.status(ready ? 200 : 503).json({ status: ready ? "ok" : "unavailable", aiMode: mode });
});
app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  if (!timingSafeEqual(digest(req.get("authorization") || ""), accessDigest)) {
    return res.status(401).json({ message: "Enter a valid workspace access key." });
  }
  next();
});
app.use(express.json({ limit: "1mb" }));
app.use("/api/ai", aiRoutes);

app.get("/api/campaigns", wrap(async (_req, res) => {
  res.json((await Campaign.find().sort({ createdAt: -1 }).lean()).map(view));
}));
app.post("/api/campaigns", wrap(async (req, res) => {
  const { name, client, audience, offer, objective = "Awareness" } = req.body || {};
  if (![name, client, audience, offer, objective].every(value => text(value))) {
    return res.status(400).json({ message: "Complete all campaign fields (up to 2,000 characters each)." });
  }
  const campaign = await Campaign.create({ name: name.trim(), client: client.trim(), audience: audience.trim(), offer: offer.trim(), objective: objective.trim() });
  res.status(201).json(view(campaign.toObject()));
}));
app.patch("/api/campaigns/:id", wrap(async (req, res) => {
  if (!validId(req.params.id)) return res.status(400).json({ message: "Invalid campaign ID." });
  const { concept, script } = req.body || {};
  const update = {};
  if (concept !== undefined) {
    const keys = ["title", "angle", "description", "hook", "format"];
    if (!keys.every(key => text(concept?.[key]))) return res.status(400).json({ message: "Invalid concept." });
    update.concept = Object.fromEntries(keys.map(key => [key, concept[key]]));
    update.copy = null;
    update.script = [];
  }
  if (script !== undefined) {
    if (!Array.isArray(script) || script.length > 10 || !script.every(scene =>
      text(scene?.title, 100) && text(scene.line) && text(scene.shot) && Number.isInteger(scene.seconds) && scene.seconds > 0 && scene.seconds <= 60
    )) return res.status(400).json({ message: "Invalid script scenes." });
    update.script = script.map(({ title, seconds, line, shot }) => ({ title, seconds, line, shot }));
  }
  if (!Object.keys(update).length) return res.status(400).json({ message: "No campaign changes provided." });
  const result = await Campaign.findByIdAndUpdate(req.params.id, { $set: update }, { returnDocument: "after" }).lean();
  if (!result) return res.status(404).json({ message: "Campaign not found." });
  res.json(view(result));
}));

app.get("/api/performance", wrap(async (_req, res) => {
  res.json((await Performance.find().sort({ date: 1, client: 1, ad: 1 }).lean()).map(view));
}));
app.post("/api/performance", wrap(async (req, res) => {
  const rows = req.body?.rows;
  if (!Array.isArray(rows) || !rows.length || rows.length > 2000) {
    return res.status(400).json({ message: "Import between 1 and 2,000 performance rows." });
  }
  const updates = new Map();
  for (const [index, row] of rows.entries()) {
    const date = row?.date;
    const parsed = new Date(date);
    if (!text(row?.client, 200) || !text(row.ad, 200) || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date ||
      !numberFields.every(field => Number.isFinite(row[field]) && row[field] >= 0)) {
      return res.status(400).json({ message: `Row ${index + 1} requires client, ad, a valid YYYY-MM-DD date and nonnegative numeric metrics.` });
    }
    const filter = { client: row.client.trim(), ad: row.ad.trim(), date };
    const values = Object.fromEntries(numberFields.map(field => [field, row[field]]));
    updates.set(JSON.stringify(filter), { updateOne: { filter, update: { $set: values }, upsert: true } });
  }
  await Performance.bulkWrite([...updates.values()]);
  res.json({ count: updates.size });
}));

app.get("/api/decisions", wrap(async (_req, res) => {
  const records = await Decision.find().lean();
  res.json(Object.fromEntries(records.map(record => [record.recommendationId, view(record)])));
}));
app.post("/api/decisions", wrap(async (req, res) => {
  const { id, status } = req.body || {};
  if (!text(id) || !["Approved for review", "Dismissed"].includes(status)) {
    return res.status(400).json({ message: "Invalid recommendation decision." });
  }
  const existing = await Decision.findOne({ recommendationId: id }).lean();
  if (existing) return res.json(view(existing));
  const item = recommendations(await Performance.find().lean()).find(entry => entry.id === id);
  if (!item) return res.status(409).json({ message: "This recommendation has changed. Refresh your analytics." });
  const record = await Decision.findOneAndUpdate({ recommendationId: id }, {
    $setOnInsert: { status, evidence: item.evidence, recommendation: item.action, date: new Date() }
  }, { upsert: true, returnDocument: "after" }).lean();
  res.json(view(record));
}));

app.use((error, _req, res, _next) => {
  if (error.status === 400 || error.status === 413) return res.status(error.status).json({ message: "Invalid or oversized JSON request." });
  console.error("API request failed:", error.name, error.code || "");
  res.status(500).json({ message: "The server could not complete this request." });
});

const server = app.listen(PORT, "0.0.0.0", () => console.log(`CerealBox API listening on port ${PORT}; connecting to MongoDB...`));
server.on("error", error => {
  console.error("HTTP server failed to start:", error.code || error.name);
  process.exit(1);
});

mongoose.connection.on("connected", () => console.log("MongoDB connected"));
mongoose.connection.on("disconnected", () => console.warn("MongoDB disconnected"));

async function connectDatabase(attempt = 1) {
  try {
    await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
    await Promise.all([Performance.init(), Decision.init()]);
    console.log("MongoDB ready: indexes checked");
  } catch (error) {
    console.error(`MongoDB connection attempt ${attempt} failed:`, error.name, error.code || "", error.reason?.type || "");
    await mongoose.disconnect().catch(() => {});
    setTimeout(() => connectDatabase(attempt + 1), Math.min(30000, 5000 * attempt));
  }
}
connectDatabase();
