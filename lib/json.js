export function safeJsonParse(payload) {
  if (typeof payload !== "string") return null;
  try {
    return JSON.parse(payload);
  } catch (_e) {
    return null;
  }
}

export function extractJsonSubstring(payload) {
  if (typeof payload !== "string") return null;
  let depth = 0;
  let start = -1;
  for (let i = 0; i < payload.length; i += 1) {
    const char = payload[i];
    if (char === "{") {
      if (depth === 0) start = i;
      depth += 1;
    } else if (char === "}") {
      depth -= 1;
      if (depth === 0 && start !== -1) {
        return payload.slice(start, i + 1);
      }
    }
  }
  return null;
}

