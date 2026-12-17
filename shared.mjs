export const Status = Object.freeze({
  READY: "ready",
  MANUAL_REVIEW: "manual_review",
  INVALID_INPUT: "invalid_input",
  NOT_FOUND: "not_found",
  SERVER_ERROR: "server_error",
});

export const topicLabels = Object.freeze({
  delivery: "Доставка",
  pricing: "Стоимость",
  other: "Другое",
});

export function isNonEmptyString(value) {
  return typeof value === "string" && value.trim() !== "";
}

export function isValidFormText(text) {
  return isNonEmptyString(text) && /\p{L}/u.test(text);
}
