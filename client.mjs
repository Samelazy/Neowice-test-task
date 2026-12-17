import { Status, topicLabels, isValidFormText } from "./shared.mjs";

const form = document.querySelector("form");
const message = document.querySelector("#message");
const button = document.querySelector("button");
const notice = document.querySelector("#notice");
const result = document.querySelector("#result");
const topic = document.querySelector("#topic");
const draft = document.querySelector("#draft");

function clearResult() {
  result.hidden = true;
  topic.textContent = "";
  draft.textContent = "";
  notice.textContent = "";
  message.removeAttribute("aria-invalid");
}

function showInputError() {
  notice.textContent = "В заявке должна быть хотя бы одна буква.";
  message.setAttribute("aria-invalid", "true");
  message.focus();
}

function setLoading(loading) {
  button.disabled = loading;
  message.readOnly = loading;
  button.textContent = loading ? "Разбираем…" : "Разобрать заявку";
}

function showResult(data) {
  switch (data.status) {
    case Status.READY:
      topic.textContent = topicLabels[data.topic];
      draft.textContent = data.draft;
      result.hidden = false;
      break;
    case Status.MANUAL_REVIEW:
      notice.textContent = "Не удалось подготовить ответ. Разберите заявку вручную.";
      break;
    case Status.INVALID_INPUT:
      showInputError();
      break;
    default:
      throw new Error("Неизвестный статус ответа");
  }
}

async function submitRequest(event) {
  event.preventDefault();
  clearResult();
  const text = message.value.trim();
  if (!isValidFormText(text)) {
    showInputError();
    return;
  }

  setLoading(true);
  try {
    const reply = await fetch("/api/triage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    if (!reply.ok && reply.status !== 400) {
      throw new Error(`HTTP ${reply.status}`);
    }
    showResult(await reply.json());
  } catch {
    notice.textContent = "Не удалось получить ответ сервера. Повторите попытку.";
  } finally {
    setLoading(false);
  }
}

message.addEventListener("input", clearResult);
form.addEventListener("submit", submitRequest);
