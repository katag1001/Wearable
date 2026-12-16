// core/api/trends.js
//
// The current trends, for the web /trends page. Admins only: the server
// answers 403 for anyone else.

import { api } from "./client.js";

// { ok, trends } - every trend, newest first.
export const listTrends = async () => (await api.get("/trends")).data;

// `trend`: { label, plural, genders, pieces, until?, imageKey? }.
export const createTrend = async (trend) => (await api.post("/trends", trend)).data;

export const updateTrend = async (id, trend) => (await api.put(`/trends/${id}`, trend)).data;

export const deleteTrend = async (id) => (await api.delete(`/trends/${id}`)).data;

// TREND-IMAGE (new): uploads a trend's picture (a File / Blob from the
// page's picker) -> { ok, imageKey }, saved with the trend afterwards.
export const uploadTrendImage = async (file) =>
  (await api.post("/trends/image", file, { headers: { "Content-Type": file.type } })).data;

// TREND-IMAGE (new): a trend's picture as a Blob (the login token goes
// with the request), for the page to show.
export const fetchTrendImage = async (imageKey) =>
  (await api.get("/trends/image", { params: { key: imageKey }, responseType: "blob" })).data;

// `scope`: "expired" (the ended ones) or "all".
export const clearTrends = async (scope) =>
  (await api.delete("/trends", { params: { scope } })).data;
