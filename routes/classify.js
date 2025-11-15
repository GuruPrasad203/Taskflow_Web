import express from "express";
import { buildPrompt } from "../lib/prompt.js";
import { callClassifierLLM, CLASSIFIER_MODEL } from "../lib/llmClient.js";
import { safeJsonParse, extractJsonSubstring } from "../lib/json.js";
import { validateAndNormalize } from "../lib/validator.js";
import TaskParse from "../models/TaskParse.js";

const router = express.Router();

function resolveUserId(req) {
  return req.body?.userId || req.query?.userId || req.header("x-user-id");
}

function normalizeTimezone(value) {
  if (typeof value !== "string" || !value.trim()) return "UTC";
  return value.trim();
}

router.post("/", async (req, res) => {
  const started = Date.now();
  try {
    const userId = resolveUserId(req);
    if (!userId) {
      return res.status(400).json({ error: "userId required" });
    }

    const { text } = req.body || {};
    if (!text || typeof text !== "string" || !text.trim()) {
      return res.status(400).json({ error: "text is required" });
    }

    const timezone = normalizeTimezone(req.body?.timezone || req.body?.userTimezone || "UTC");
    const nowIso = new Date().toISOString();

    const promptOverrideRaw = req.body?.prompt ?? req.body?.promptOverride ?? null;
    const promptOverride =
      typeof promptOverrideRaw === "string" && promptOverrideRaw.trim().length
        ? promptOverrideRaw.trim()
        : null;

    let promptSnapshot = null;
    let llmContent = null;
    let classifierError = null;
    let llmModel = CLASSIFIER_MODEL;

    try {
      const defaultPrompt = buildPrompt({ text, timezone, nowIso });
      promptSnapshot = promptOverride ? `${promptOverride}\n\n${defaultPrompt}` : defaultPrompt;
      const response = await callClassifierLLM({ prompt: promptSnapshot });
      llmContent = response.content;
      llmModel = response.model || CLASSIFIER_MODEL;
    } catch (err) {
      classifierError = err instanceof Error ? err.message : "LLM unavailable";
    }

    const parsedCandidate =
      safeJsonParse(llmContent) ?? safeJsonParse(extractJsonSubstring(llmContent));

    const { tasks, issues, usedFallback } = validateAndNormalize(parsedCandidate, {
      text,
      timezone,
      nowIso,
      modelVersion: llmModel
    });

    const latencyMs = Date.now() - started;
    const issueSummary = [
      classifierError ? `llm-error:${classifierError}` : null,
      issues?.length ? `validation:${issues.join("|")}` : null
    ]
      .filter(Boolean)
      .join("; ") || null;

    await TaskParse.create({
      userId,
      sourceText: text,
      timezone,
      llmResponse: llmContent,
      normalizedTasks: tasks,
      confidence: tasks?.[0]?.confidence ?? null,
      modelVersion: tasks?.[0]?.model_version ?? llmModel,
      issues: issueSummary,
      latencyMs,
      classifierError,
      promptSnapshot,
      usedFallback
    });

    return res.json({
      tasks,
      meta: {
        latencyMs,
        model: tasks?.[0]?.model_version || llmModel,
        issues,
        fallbackUsed: usedFallback,
        classifierError: classifierError ? "classifier_unavailable" : null
      }
    });
  } catch (err) {
    console.error("Classify endpoint error:", err);
    return res.status(500).json({ error: "Failed to classify task" });
  }
});

export default router;

