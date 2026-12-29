import mongoose from "mongoose";

const { Schema, model } = mongoose;

// One content project: the brief, the AI ideas, which ideas were picked and the content made for them.
const project = new Schema({
  brief: {
    brand: String, niche: String, product: String, audience: String, platform: String,
    goal: String, tone: String, language: String, notes: String, contentTypes: [String]
  },
  ideas: [Schema.Types.Mixed],
  selectedIdeaIds: [String],
  contents: [Schema.Types.Mixed]
}, { timestamps: true, minimize: false });

// Generated images live apart from projects so project documents stay small.
const asset = new Schema({
  projectId: { type: Schema.Types.ObjectId, index: true },
  ideaId: String,
  mimeType: String,
  data: Buffer,
  model: String
}, { timestamps: true });

export const Project = model("Project", project);
export const Asset = model("Asset", asset);
