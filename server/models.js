import mongoose from "mongoose";

const { Schema, model } = mongoose;
const campaign = new Schema({
  name: String, client: String, audience: String, offer: String, objective: String,
  ideas: [Schema.Types.Mixed], copy: Schema.Types.Mixed, concept: Schema.Types.Mixed,
  script: [Schema.Types.Mixed]
}, { timestamps: true });

const performance = new Schema({
  client: String, ad: String, date: String,
  spend: Number, impressions: Number, clicks: Number, conversions: Number, revenue: Number
}, { timestamps: true });
performance.index({ client: 1, ad: 1, date: 1 }, { unique: true });

const decision = new Schema({
  recommendationId: { type: String, unique: true },
  status: String, evidence: String, recommendation: String, date: Date
});

export const Campaign = model("Campaign", campaign);
export const Performance = model("Performance", performance);
export const Decision = model("Decision", decision);
