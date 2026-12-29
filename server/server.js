import "dotenv/config";
import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import { createHash, timingSafeEqual } from "node:crypto";
import { createStudioRoutes } from "./routes/studio.route.js";
import { Project, Asset } from "./models.js";

const { MONGODB_URI, WORKSPACE_ACCESS_KEY, PORT = 5000 } = process.env;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || process.env.FRONTEND_URL;
if (!MONGODB_URI || !WORKSPACE_ACCESS_KEY || WORKSPACE_ACCESS_KEY.length < 24) {
  throw new Error("Set MONGODB_URI and a WORKSPACE_ACCESS_KEY of at least 24 characters.");
}

const { mode, router: studioRoutes } = createStudioRoutes();
const app = express();
const digest = input => createHash("sha256").update(input).digest();
const accessDigest = digest(`Bearer ${WORKSPACE_ACCESS_KEY}`);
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
app.use("/api", studioRoutes);
app.use("/api", (_req, res) => res.status(404).json({ message: "This API route doesn't exist." }));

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
    await Promise.all([Project.init(), Asset.init()]);
    console.log("MongoDB ready: indexes checked");
  } catch (error) {
    console.error(`MongoDB connection attempt ${attempt} failed:`, error.name, error.code || "", error.reason?.type || "");
    await mongoose.disconnect().catch(() => {});
    setTimeout(() => connectDatabase(attempt + 1), Math.min(30000, 5000 * attempt));
  }
}
connectDatabase();
