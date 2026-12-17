import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { classify } from "./mock-ai.mjs";
import { Status, topicLabels, isNonEmptyString } from "./shared.mjs";

const assets = new Map();
for (const [path, type] of [
  ["/index.html", "text/html"],
  ["/styles.css", "text/css"],
  ["/client.mjs", "text/javascript"],
  ["/shared.mjs", "text/javascript"],
]) {
  const body = await readFile(new URL("." + path, import.meta.url));
  assets.set(path === "/index.html" ? "/" : path, { type, body });
}

function json(response, status, body) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(body));
}

const MODEL_TIMEOUT_MS = 300;
const manualReview = { status: Status.MANUAL_REVIEW, topic: null, draft: null };

async function triage(text) {
  try {
    const signal = AbortSignal.timeout(MODEL_TIMEOUT_MS);
    const output = await classify(text, { signal });
    const result = JSON.parse(output);
    if (typeof result?.topic !== "string" ||
        !Object.hasOwn(topicLabels, result.topic) ||
        !isNonEmptyString(result.draft)) {
      return manualReview;
    }
    return { status: Status.READY, topic: result.topic, draft: result.draft.trim() };
  } catch {
    // Таймаут, ошибка модели или некорректный JSON от неё.
    return manualReview;
  }
}

async function handleTriage(request, response) {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);

  let input;
  try {
    input = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    return json(response, 400, { status: Status.INVALID_INPUT });
  }
  if (!isNonEmptyString(input?.text)) {
    return json(response, 400, { status: Status.INVALID_INPUT });
  }
  return json(response, 200, await triage(input.text));
}

export function createApp() {
  return createServer(handleRequest);
}

async function handleRequest(request, response) {
  const asset = assets.get(request.url.split("?")[0]);
  if (request.method === "GET" && asset) {
    response.writeHead(200, { "Content-Type": `${asset.type}; charset=utf-8` });
    response.end(asset.body);
    return;
  }
  if (request.method !== "POST" || request.url !== "/api/triage") {
    return json(response, 404, { status: Status.NOT_FOUND });
  }
  try {
    await handleTriage(request, response);
  } catch {
    json(response, 500, { status: Status.SERVER_ERROR });
  }
}
