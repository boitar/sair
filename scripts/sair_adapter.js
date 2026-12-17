/**
 * SAIR (国行 Apple 智能大模型重写模组)
 * Universal Multi-Client Rewrite Script for Apple Intelligence (iOS 27.3+)
 * Compatible with Surge, Loon, Stash, Shadowrocket, Quantumult X, and Egern.
 * Repository: https://github.com/boitar/sair
 * License: MIT
 */

// =========================================================================
// 1. Configuration & Argument Parsing
// =========================================================================

function detectClient() {
  if (typeof $task !== "undefined") return "Quantumult X";
  if (typeof $loon !== "undefined") return "Loon";
  if (typeof ctx !== "undefined") return "Egern";
  if (typeof $environment !== "undefined" && $environment["surge-version"]) return "Surge";
  if (typeof $stash !== "undefined") return "Stash";
  if (typeof $rocket !== "undefined") return "Shadowrocket";
  if (typeof $prefs !== "undefined") return "Quantumult X";
  if (typeof $persistentStore !== "undefined") return "Surge / Loon / Stash / Shadowrocket";
  return "Unknown Client";
}

function getArgumentMap() {
  let rawArg = (typeof $argument !== "undefined" && $argument !== null) ? $argument : null;
  if (!rawArg && typeof ctx !== "undefined" && ctx && ctx.argument) {
    rawArg = ctx.argument;
  }
  if (!rawArg) return {};

  // Loon and Egern expose arguments as objects, while Surge/Stash/Shadowrocket
  // pass URL-style query strings.
  if (typeof rawArg === "object") return rawArg;
  if (typeof rawArg !== "string" || !rawArg.trim()) return {};

  const result = {};
  for (const pair of rawArg.split("&")) {
    const [rawKey, ...valueParts] = pair.split("=");
    if (!rawKey) continue;
    const key = rawKey.trim();
    if (!key) continue;
    const rawValue = valueParts.join("=").trim();
    try {
      result[key] = decodeURIComponent(rawValue.replace(/\+/g, " "));
    } catch (e) {
      result[key] = rawValue.replace(/\+/g, " ");
    }
  }
  return result;
}

function readPersistent(key) {
  if (typeof $persistentStore !== "undefined" && $persistentStore && typeof $persistentStore.read === "function") {
    try {
      const val = $persistentStore.read(key);
      if (val !== null && typeof val !== "undefined" && val !== "") return val;
    } catch (e) {}
  }
  if (typeof $prefs !== "undefined" && $prefs && typeof $prefs.valueForKey === "function") {
    try {
      const val = $prefs.valueForKey(key);
      if (val !== null && typeof val !== "undefined" && val !== "") return val;
    } catch (e) {}
  }
  if (typeof ctx !== "undefined" && ctx && ctx.storage && typeof ctx.storage.get === "function") {
    try {
      const val = ctx.storage.get(key);
      if (val !== null && typeof val !== "undefined" && val !== "") return val;
    } catch (e) {}
  }
  return null;
}

function writePersistent(value, key) {
  const strVal = String(value);
  let written = false;
  if (typeof $persistentStore !== "undefined" && $persistentStore && typeof $persistentStore.write === "function") {
    try {
      written = $persistentStore.write(strVal, key) || written;
    } catch (e) {}
  }
  if (typeof $prefs !== "undefined" && $prefs && typeof $prefs.setValueForKey === "function") {
    try {
      written = $prefs.setValueForKey(strVal, key) || written;
    } catch (e) {}
  }
  if (typeof ctx !== "undefined" && ctx && ctx.storage && typeof ctx.storage.set === "function") {
    try {
      ctx.storage.set(key, strVal);
      written = true;
    } catch (e) {}
  }
  return written;
}

function isResponsePhase() {
  if (typeof $response !== "undefined" && $response !== null) return true;
  if (typeof ctx !== "undefined" && ctx && ctx.response) return true;
  return false;
}

function getRequestUrl() {
  if (typeof $request !== "undefined" && $request && $request.url) return $request.url;
  if (typeof ctx !== "undefined" && ctx && ctx.request && ctx.request.url) return ctx.request.url;
  return "";
}

function getRequestHeaders() {
  if (typeof $request !== "undefined" && $request && $request.headers) return $request.headers;
  if (typeof ctx !== "undefined" && ctx && ctx.request && ctx.request.headers) return ctx.request.headers;
  return {};
}

function normalizeBodyToString(body) {
  if (!body) return "";
  if (typeof body === "string") return body;
  if (typeof TextDecoder !== "undefined" && (body instanceof ArrayBuffer || ArrayBuffer.isView(body))) {
    try {
      return new TextDecoder("utf-8").decode(body);
    } catch (e) {}
  }
  try {
    return String(body);
  } catch (e) {
    return "";
  }
}

function getRequestBody() {
  let raw = "";
  if (typeof $request !== "undefined" && $request && typeof $request.body !== "undefined") {
    raw = $request.body;
  } else if (typeof ctx !== "undefined" && ctx && ctx.request && typeof ctx.request.body !== "undefined") {
    raw = ctx.request.body;
  }
  return normalizeBodyToString(raw);
}

function getResponseBody() {
  let raw = "";
  if (typeof $response !== "undefined" && $response && typeof $response.body !== "undefined") {
    raw = $response.body;
  } else if (typeof ctx !== "undefined" && ctx && ctx.response && typeof ctx.response.body !== "undefined") {
    raw = ctx.response.body;
  }
  return normalizeBodyToString(raw);
}

function done(result) {
  if (typeof $done === "function") {
    $done(result || {});
  } else if (typeof ctx !== "undefined" && ctx && typeof ctx.done === "function") {
    ctx.done(result || {});
  }
}

function doneWithResponse(response) {
  const status = response.status || 200;
  const headers = response.headers || { "Content-Type": "application/json; charset=utf-8" };
  const body = response.body || "";

  const isQX = typeof $task !== "undefined" || (typeof $prefs !== "undefined" && typeof $httpClient === "undefined");

  if (isResponsePhase()) {
    if (typeof $done === "function") {
      $done({ status: status, headers: headers, body: body });
    } else if (typeof ctx !== "undefined" && ctx && typeof ctx.done === "function") {
      ctx.done({ status: status, headers: headers, body: body });
    }
    return;
  }

  // Request phase mock response
  if (isQX) {
    let statusText = "OK";
    if (status === 502) statusText = "Bad Gateway";
    else if (status === 504) statusText = "Gateway Timeout";
    else if (status >= 400) statusText = "Error";
    if (typeof $done === "function") {
      $done({
        status: `HTTP/1.1 ${status} ${statusText}`,
        headers: headers,
        body: body
      });
    }
    return;
  }

  if (typeof $done === "function") {
    $done({ response: { status: status, headers: headers, body: body } });
  } else if (typeof ctx !== "undefined" && ctx && typeof ctx.done === "function") {
    ctx.done({ response: { status: status, headers: headers, body: body } });
  }
}

function isTruthy(val) {
  if (val === true || val === 1) return true;
  if (!val) return false;
  const s = String(val).trim().toLowerCase();
  return s === "true" || s === "1" || s === "on" || s === "yes" || s === "enabled";
}

function isValidArg(val) {
  if (val === null || typeof val === "undefined") return false;
  const str = String(val).trim();
  if (!str) return false;
  if (str.startsWith("{{{") && str.endsWith("}}}")) return false;
  if (str.startsWith("${") && str.endsWith("}")) return false;
  return true;
}

function parsePositiveInt(val, fallback) {
  const n = parseInt(val, 10);
  return (Number.isFinite(n) && n > 0) ? n : fallback;
}

function normalizeReasoningEffort(val) {
  if (val === null || typeof val === "undefined") return "";
  const s = String(val).trim().toLowerCase();
  const allowed = ["omit", "none", "minimal", "low", "medium", "high", "xhigh", "max"];
  return allowed.indexOf(s) !== -1 ? s : "";
}

function normalizeMaxTokensParam(val) {
  if (val === null || typeof val === "undefined") return "";
  const s = String(val).trim().toLowerCase();
  const allowed = ["auto", "max_tokens", "max_completion_tokens", "omit"];
  return allowed.indexOf(s) !== -1 ? s : "";
}

function isOpenAINewGenModel(model) {
  if (!model || typeof model !== "string") return false;
  const normalized = model.trim().toLowerCase();
  if (!normalized) return false;
  const slashIdx = normalized.lastIndexOf("/");
  const baseName = slashIdx !== -1 ? normalized.slice(slashIdx + 1).trim() : normalized;
  if (!baseName) return false;
  return /^(?:o[134](?:$|[-._:])|gpt-[5-9](?:$|[-._:]))/.test(baseName);
}

function resolveTokenLimitField(config) {
  const mode = normalizeMaxTokensParam(config && config.max_tokens_param) || "auto";
  if (mode === "omit") return "";
  if (mode === "max_tokens" || mode === "max_completion_tokens") return mode;
  return isOpenAINewGenModel(config && config.model) ? "max_completion_tokens" : "max_tokens";
}

function extractNumericHttpStatus(val) {
  if (typeof val === "number" && Number.isInteger(val) && val >= 100 && val <= 599) {
    return val;
  }
  if (typeof val === "string") {
    const trimmed = val.trim().toLowerCase();
    const m = trimmed.match(/^(?:(?:http|status|err)[_\s-]*)?(\d{3})$/);
    if (m) {
      const num = parseInt(m[1], 10);
      if (num >= 100 && num <= 599) return num;
    }
  }
  return 0;
}

function isExtraFieldTag(tag) {
  const s = String(tag || "").trim().toLowerCase();
  return s === "extra_forbidden" || s === "value_error.extra" || /(?:^|[._:-])extra_forbidden$/.test(s);
}

function extractUpstreamErrorInfo(resObj, bodyText) {
  const messages = [];
  const params = [];
  const codes = [];
  const types = [];
  const statuses = [];

  function collectErrorIdentifiers(obj) {
    if (!obj || typeof obj !== "object") return;
    const statusCandidates = [
      obj.status,
      obj.status_code,
      obj.statusCode,
      obj.http_status,
      obj.code,
      obj.error_code,
      obj.errorCode,
      obj.err_code
    ];
    for (let i = 0; i < statusCandidates.length; i++) {
      const st = extractNumericHttpStatus(statusCandidates[i]);
      if (st) statuses.push(st);
    }

    const codeCandidates = [obj.code, obj.status, obj.error_code, obj.errorCode, obj.err_code];
    for (let i = 0; i < codeCandidates.length; i++) {
      const val = codeCandidates[i];
      if (typeof val === "string") {
        const trimmed = val.trim();
        if (trimmed && !extractNumericHttpStatus(trimmed)) {
          codes.push(trimmed.toLowerCase());
        }
      }
    }

    if (typeof obj.type === "string" && obj.type.trim()) {
      const trimmedType = obj.type.trim();
      const typeStatus = extractNumericHttpStatus(trimmedType);
      if (typeStatus) statuses.push(typeStatus);
      else types.push(trimmedType.toLowerCase());
    }
  }

  function collectErrorNode(node) {
    if (!node) return;
    if (typeof node === "string") {
      const s = node.trim();
      if (s) messages.push(s);
      return;
    }
    if (typeof node !== "object") return;

    collectErrorIdentifiers(node);

    if (typeof node.message === "string" && node.message.trim()) {
      messages.push(node.message.trim());
    } else if (typeof node.msg === "string" && node.msg.trim()) {
      messages.push(node.msg.trim());
    } else if (typeof node.detail === "string" && node.detail.trim()) {
      messages.push(node.detail.trim());
    }

    if (typeof node.param === "string" && node.param.trim()) {
      params.push(node.param.trim().toLowerCase());
    } else if (typeof node.parameter === "string" && node.parameter.trim()) {
      params.push(node.parameter.trim().toLowerCase());
    }
  }

  if (resObj && typeof resObj === "object") {
    collectErrorIdentifiers(resObj);

    if (resObj.error) {
      collectErrorNode(resObj.error);
      if (typeof resObj.error === "object" && resObj.error.metadata && resObj.error.metadata.raw) {
        const rawMeta = resObj.error.metadata.raw;
        if (typeof rawMeta === "string") {
          try {
            const nested = JSON.parse(rawMeta);
            if (nested && typeof nested === "object") {
              collectErrorIdentifiers(nested);
              if (nested.error) collectErrorNode(nested.error);
              else collectErrorNode(nested);
            } else if (rawMeta.trim()) {
              messages.push(rawMeta.trim());
            }
          } catch (ignore) {
            if (rawMeta.trim()) messages.push(rawMeta.trim());
          }
        } else if (typeof rawMeta === "object") {
          collectErrorIdentifiers(rawMeta);
          if (rawMeta.error) collectErrorNode(rawMeta.error);
          else collectErrorNode(rawMeta);
        }
      }
    } else if (typeof resObj.detail === "string" && resObj.detail.trim()) {
      messages.push(resObj.detail.trim());
    } else if (Array.isArray(resObj.detail)) {
      for (let i = 0; i < resObj.detail.length; i++) {
        const item = resObj.detail[i];
        if (!item || typeof item !== "object") continue;
        if (typeof item.msg === "string" && item.msg.trim()) messages.push(item.msg.trim());
        if (typeof item.type === "string" && item.type.trim()) codes.push(item.type.trim().toLowerCase());
        if (Array.isArray(item.loc) && item.loc.length > 0) {
          const lastLoc = String(item.loc[item.loc.length - 1] || "").trim().toLowerCase();
          if (lastLoc) params.push(lastLoc);
        }
      }
    } else if (typeof resObj.message === "string" && resObj.message.trim()) {
      messages.push(resObj.message.trim());
    }
  } else if (bodyText) {
    const trimmedBody = String(bodyText).trim();
    if (trimmedBody) messages.push(trimmedBody);
  }

  return {
    rawMessage: messages[0] || (bodyText ? String(bodyText) : ""),
    message: messages.join(" ").toLowerCase(),
    param: params[params.length - 1] || "",
    params: params,
    code: codes[codes.length - 1] || "",
    codes: codes,
    types: types,
    statuses: statuses
  };
}

// Tier 1: Transport, Auth, Rate-Limit, Server & Network Errors (never retry)
function isNonRetryableCodeOrType(tag) {
  const s = String(tag || "").trim().toLowerCase();
  if (!s || isExtraFieldTag(s)) return false;
  if (s === "forbidden" || /^(?:access|permission|auth|err)_?forbidden$/.test(s)) {
    return true;
  }
  return /(?:rate_limit|too_many_requests|resource_exhausted|insufficient_quota|quota|billing|payment_required|(?:^|[._:-])auth(?:$|[_:-]|entication|orization)|unauthoriz|unauthenticated|permission_denied|permission_error|access_denied|invalid_api_key|api_key|server_error|internal_error|internal_server|service_unavailable|unavailable|overloaded|bad_gateway|gateway_timeout|etimedout|esockettimedout|econnreset|econnrefused|ehostunreach|enetunreach|timeout|timed_out|deadline_exceeded|model_not_found|not_found)/.test(s);
}

function isRetryableUpstreamError(upstreamStatus, errInfo) {
  if (!errInfo) return false;

  if (upstreamStatus !== 400 && upstreamStatus !== 422 && upstreamStatus !== 200 && upstreamStatus !== 0) {
    return false;
  }

  const statuses = errInfo.statuses || [];
  for (let i = 0; i < statuses.length; i++) {
    const st = statuses[i];
    if (st >= 401 && st !== 422) {
      return false;
    }
  }

  const allTags = (errInfo.codes || []).concat(errInfo.types || []);
  for (let i = 0; i < allTags.length; i++) {
    if (isNonRetryableCodeOrType(allTags[i])) {
      return false;
    }
  }

  const msg = errInfo.message || "";
  if (/(?:\brate\s*limit(?:ed)?\b|\btoo\s+many\s+requests\b|\binsufficient\s+quota\b|\bquota\s+exceeded\b|\binvalid\s+api\s+key\b|\bincorrect\s+api\s+key\b|\bauthentication\s+failed\b|\bunauthorized\b|\bpermission\s+denied\b|\baccess\s+denied\b|\bservice\s+unavailable\b|\bbad\s+gateway\b|\binternal\s+server\s+error\b|\b(?:etimedout|esockettimedout|econnreset|econnrefused|ehostunreach|enetunreach)\b)/.test(msg)) {
    return false;
  }

  return true;
}

// Tier 2: Explicit Numeric Value-Range & Context-Length Errors
function hasNumericRangeBoundText(msg) {
  return /(?:\b(?:must|should)\s+be\s+(?:at\s+(?:least|most)|between|greater|less|a\s+positive|an?\s+integer|<=|>=|<|>)|\bless\s+than\s+or\s+equal\b|\bgreater\s+than\s+or\s+equal\b|\bcannot\s+exceed\b|\bexceed(?:s|ed)?\s+(?:the\s+)?(?:max|limit|context|model|\d)|\b(?:max(?:imum)?|min(?:imum)?)\s+(?:is|allowed|value|limit)\s*(?:is\s*)?:?\s*-?\d|\btoo\s+(?:large|big|high|small|low)\b|\bout\s+of\s+range\b|\bvalues?\s+(?:above|below|over|under|greater|less|outside|exceeding)\b|\b(?:above|below|at\s+most|at\s+least|greater\s+than|less\s+than)\s+\d|(?:<=|>=|<|>)\s*-?\d)/.test(msg);
}

function isTokenValueRangeError(errInfo) {
  const msg = (errInfo && errInfo.message) || "";
  const allTags = ((errInfo && errInfo.codes) || []).concat((errInfo && errInfo.types) || []);

  for (let i = 0; i < allTags.length; i++) {
    const tag = allTags[i];
    if (isExtraFieldTag(tag)) continue;
    if (/(?:unsupported_value|invalid_value|value_error|range_error|context_length|token_limit|out_of_range|max_tokens_exceeded|above_max|below_min|too_large|too_small)/.test(tag)) {
      return true;
    }
  }

  if (hasNumericRangeBoundText(msg)) {
    return true;
  }

  return /(?:\bunsupported\s+value\b|\binvalid\s+value\b|\bmaximum\s+context\s+length\b|\bcontext\s+length\b|\blower\s+max_(?:completion_)?tokens\b|\breduce\s+(?:the\s+)?(?:length|max_(?:completion_)?tokens)\b|\bvalue\s+['"]?-?\d+['"]?\s+(?:is\s+not\s+supported|not\s+supported|exceeds|is\s+invalid)\b)/.test(msg);
}

// Tier 3 & 4: Explicit Field Rejection & Directional Text Recommendation
function splitErrorClauses(msg) {
  if (!msg) return [];
  return String(msg)
    .split(/[.,;!\n?]+|\s+\bbut\b\s+|\s+\band\s+(?=(?:please\s+)?(?:use|prefer|specify|pass|set|switch|do\s+not|don't)\b)/)
    .map(function(c) { return c.trim(); })
    .filter(Boolean);
}

function recommendsTokenField(msg, targetField, otherField) {
  if (!msg) return false;
  const qTarget = "['\"`]?" + targetField + "['\"`]?";
  const qOther = "['\"`]?" + otherField + "['\"`]?";

  const sentences = String(msg).split(/[.;!\n?]+/);
  const negatedTargetInSentence = new RegExp(
    "\\b(?:do\\s+not|don't|cannot|can't|must\\s+not|never|should\\s+not|shouldn't|not)\\s+(?:use|prefer|specify|pass|set|include|send)\\s+(?:the\\s+)?(?:parameters?\\s+|fields?\\s+)?" + qTarget + "\\b"
  );
  const pairDoNotUseOtherInsteadOfTarget = new RegExp(
    "\\b(?:do\\s+not|don't|cannot|can't|must\\s+not|never|should\\s+not|shouldn't)\\s+(?:use|prefer|specify|pass|set)\\s+(?:the\\s+)?(?:parameters?\\s+|fields?\\s+)?" + qOther + "\\s+(?:instead\\s+of|rather\\s+than)\\s+" + qTarget + "\\b"
  );
  const pairUseInsteadOf = new RegExp(
    "\\b(?:use|prefer|specify|require[sd]?|switch\\s+to|pass|set)\\s+(?:the\\s+)?(?:parameters?\\s+|fields?\\s+)?" + qTarget + "\\s+(?:instead\\s+of|rather\\s+than)\\s+" + qOther + "\\b"
  );
  const pairInsteadOfUse = new RegExp(
    "\\b(?:instead\\s+of|rather\\s+than)\\s+" + qOther + "[,:\\s]+(?:please\\s+)?(?:use|prefer|specify|switch\\s+to|pass|set)\\s+(?:the\\s+)?(?:parameters?\\s+|fields?\\s+)?" + qTarget + "\\b"
  );
  const pairReplaceWith = new RegExp(
    "\\breplace\\s+" + qOther + "\\s+with\\s+" + qTarget + "\\b"
  );
  const pairTargetInsteadOf = new RegExp(
    "\\b" + qTarget + "\\s+(?:(?:should\\s+be\\s+used|is\\s+required)\\s+)?(?:instead\\s+of|rather\\s+than)\\s+" + qOther + "\\b"
  );
  const pairInvertedInstead = new RegExp(
    "\\b(?:instead\\s+of|rather\\s+than)\\s+" + qTarget + "\\b"
  );

  for (let i = 0; i < sentences.length; i++) {
    const s = sentences[i].trim();
    if (!s) continue;
    if (negatedTargetInSentence.test(s)) continue;
    if (pairDoNotUseOtherInsteadOfTarget.test(s)) return true;
    if (pairUseInsteadOf.test(s) || pairInsteadOfUse.test(s) || pairReplaceWith.test(s) || pairTargetInsteadOf.test(s)) {
      return true;
    }
  }

  const clauses = splitErrorClauses(msg);
  const negatedUseInClause = new RegExp(
    "\\b(?:do\\s+not|don't|cannot|can't|must\\s+not|never|should\\s+not|shouldn't|not)\\s+(?:use|prefer|specify|pass|set|include|send)\\b[^.\\n,;]{0,25}\\b" + targetField + "\\b"
  );
  const singleUse = new RegExp(
    "\\b(?:use|prefer|specify|require[sd]?|switch\\s+to|pass|set|replaced\\s+with)\\s+(?:the\\s+)?(?:parameters?\\s+|fields?\\s+)?" + qTarget + "\\b"
  );
  const singleSuffix = new RegExp(
    "\\b" + qTarget + "\\s+(?:instead|is\\s+required|should\\s+be\\s+used)\\b"
  );

  for (let i = 0; i < clauses.length; i++) {
    const c = clauses[i];
    if (c.indexOf(targetField) === -1) continue;
    if (c.indexOf(otherField) !== -1) continue;
    if (pairInvertedInstead.test(c) || negatedUseInClause.test(c)) continue;
    if (singleUse.test(c) || singleSuffix.test(c)) {
      return true;
    }
  }

  return false;
}

function isInRejectedParamList(msg, field) {
  if (!msg || msg.indexOf(field) === -1) return false;
  const listRe = /\b(?:unsupported|unrecognized|unknown|unexpected|disallowed|forbidden|extra)\s+(?:parameters?|arguments?|fields?|propert(?:y|ies)|inputs?)\s*:\s*([a-z0-9_'"`\s,&/-]+)/g;
  const fieldRe = new RegExp("\\b" + field + "\\b");
  let m;
  while ((m = listRe.exec(msg)) !== null) {
    const cleanSegment = m[1].split(/\b(?:use|prefer|specify|switch|instead|please|try|replace|supported|allowed|valid|accepted|expected|available|permitted|only|for\s+this|with\s+this)\b/)[0];
    if (fieldRe.test(cleanSegment)) {
      return true;
    }
  }
  return false;
}

function explicitlyRejectsTokenParam(msg, field, otherField) {
  if (!msg) return false;
  if (isInRejectedParamList(msg, field)) return true;
  const clauses = splitErrorClauses(msg);
  const beforeField = new RegExp(
    "(?:\\bunsupported(?!\\s+value)\\b|\\bdoes\\s+not\\s+support\\b|\\bdo\\s+not\\s+support\\b|\\bnot\\s+support(?:ed|ing)?\\b|\\bno\\s+longer\\s+support(?:s|ed)?\\b|\\b(?:do\\s+not|don't|cannot|can't|must\\s+not|never|should\\s+not|shouldn't)\\s+(?:use|pass|set|specify|include|send)\\b|\\bunrecognized\\b|\\bunknown\\s+(?:parameters?|arguments?|fields?|propert(?:y|ies))\\b|\\bunexpected\\s+(?:parameters?|arguments?|fields?|propert(?:y|ies)|keywords?)\\b|\\bdeprecated\\b|\\bdisallowed\\b|\\bextra\\s+inputs?\\b)[^.\\n,;]{0,45}\\b" + field + "\\b"
  );
  const afterField = new RegExp(
    "\\b" + field + "\\b[^.\\n,;]{0,45}(?:\\bis\\s+not\\s+supported\\b|\\bnot\\s+supported\\b|\\bis\\s+unsupported\\b|\\bunsupported\\b(?!\\s+value)|\\bnot\\s+allowed\\b|\\bnot\\s+permitted\\b|\\bis\\s+unknown\\b|\\bunrecognized\\b|\\bunexpected\\b|\\bdeprecated\\b|\\bdisallowed\\b|\\bforbidden\\b)"
  );

  for (let i = 0; i < clauses.length; i++) {
    const c = clauses[i];
    if (c.indexOf(field) === -1) continue;
    const m1 = c.match(beforeField);
    if (m1 && (!otherField || m1[0].indexOf(otherField) === -1)) return true;
    const m2 = c.match(afterField);
    if (m2 && (!otherField || m2[0].indexOf(otherField) === -1)) return true;
  }

  return false;
}

function hasExplicitFieldRejectionTag(allTags) {
  for (let i = 0; i < allTags.length; i++) {
    const tag = allTags[i];
    if (isExtraFieldTag(tag)) return true;
    if (/(?:unsupported_param|unknown_param|unrecognized_param|unexpected_param|unknown_field|unrecognized_field|unknown_argument)/.test(tag)) {
      return true;
    }
  }
  return false;
}

function isTokenParamSwitchError(errInfo, fromField, toField) {
  if (isTokenValueRangeError(errInfo)) {
    return false;
  }

  const msg = errInfo.message || "";
  const params = errInfo.params || [];
  const allTags = (errInfo.codes || []).concat(errInfo.types || []);

  // Directional check: never switch away from a field explicitly recommended by upstream
  if (recommendsTokenField(msg, fromField, toField)) {
    return false;
  }

  // Tier 3: Structured field rejection on fromField
  if (params.indexOf(fromField) !== -1 && hasExplicitFieldRejectionTag(allTags)) {
    return true;
  }

  // Tier 4a: Explicit directional recommendation to toField
  if (recommendsTokenField(msg, toField, fromField)) {
    return true;
  }

  // Tier 4b: Structured param matches fromField + explicit parameter rejection verb
  if (params.indexOf(fromField) !== -1 &&
      /(?:\bunsupported(?!\s+value)\b|\bdoes\s+not\s+support\b|\bdo\s+not\s+support\b|\bnot\s+supported\b|\bis\s+unsupported\b|\bunrecognized\b|\bunknown\s+(?:parameters?|arguments?|fields?|propert(?:y|ies))\b|\bunexpected\s+(?:parameters?|arguments?|fields?|propert(?:y|ies))\b|\bnot\s+allowed\b|\bnot\s+permitted\b|\bextra\s+inputs?\b|\bdeprecated\b|\bdisallowed\b|\bforbidden\b)/.test(msg)) {
    return true;
  }

  // Tier 4c: Clause-scoped plain-text rejection naming fromField
  return explicitlyRejectsTokenParam(msg, fromField, toField);
}

function isUnsupportedTemperatureError(errInfo) {
  const msg = errInfo.message || "";
  const params = errInfo.params || [];
  const allTags = (errInfo.codes || []).concat(errInfo.types || []);

  // Strict "default-only" constraint (never matches informational "(default 1)" or "(default 1.5)")
  const isExplicitDefaultOnly = /(?:\bonly\s+(?:the\s+)?default\b|\bdefault\s*(?:\(\s*1(?:\.0+)?\s*\)|1(?:\.0+)?)\s+(?:value\s+)?(?:is\s+supported|only)\b|\bmust\s+be\s+(?:the\s+default\b|1(?:\.0+)?(?:\s|$|[.,;)])))/.test(msg);

  // Tier 2: Reject numeric range constraints unless upstream explicitly states default-only
  if (hasNumericRangeBoundText(msg) && !isExplicitDefaultOnly) {
    return false;
  }

  const hasTempUnsupportedTag = hasExplicitFieldRejectionTag(allTags) || allTags.some(function(tag) {
    return /(?:unsupported_value|not_supported)/.test(tag);
  });
  const unsupportedVerb = isExplicitDefaultOnly || /(?:\bunsupported\b|\bdoes\s+not\s+support\b|\bdo\s+not\s+support\b|\bnot\s+supported\b|\bunrecognized\b|\bunknown\s+(?:parameters?|arguments?|fields?|propert(?:y|ies))\b|\bunexpected\s+(?:parameters?|arguments?|fields?|propert(?:y|ies))\b|\bnot\s+allowed\b|\bnot\s+permitted\b|\bextra\s+inputs?\b)/.test(msg);

  // Tier 3: Structured temperature rejection
  if (params.indexOf("temperature") !== -1 && (hasTempUnsupportedTag || unsupportedVerb)) {
    return true;
  }

  // Tier 4: Textual temperature rejection (supports plural "parameters" and rejected field lists, clause-scoped)
  if (isInRejectedParamList(msg, "temperature")) {
    return true;
  }
  const clauses = splitErrorClauses(msg);
  const beforeTemp = /(?:\bunsupported\s+(?:values?|parameters?)\b|\bdoes\s+not\s+support\b|\bdo\s+not\s+support\b|\bnot\s+support(?:ed|ing)?\b|\bonly\s+(?:the\s+)?default\b|\bunrecognized\b|\bunknown\s+(?:parameters?|arguments?|fields?|propert(?:y|ies))\b|\bunexpected\s+(?:parameters?|arguments?|fields?|propert(?:y|ies)|keywords?)\b|\bextra\s+inputs?\b)[^.\n,;]{0,45}\btemperature\b/;
  const afterTemp = /\btemperature\b[^.\n,;]{0,60}(?:\bis\s+not\s+supported\b|\bnot\s+supported\b|\bis\s+unsupported\b|\bunsupported\b|\bdoes\s+not\s+support\b|\bonly\s+(?:the\s+)?default\b|\bnot\s+allowed\b|\bnot\s+permitted\b|\bunrecognized\b|\bis\s+unknown\b|\bunexpected\b|\bmust\s+be\s+(?:the\s+default\b|1(?:\.0+)?(?:\s|$|[.,;)])))/;

  for (let i = 0; i < clauses.length; i++) {
    const c = clauses[i];
    if (c.indexOf("temperature") === -1) continue;
    if (beforeTemp.test(c) || afterTemp.test(c)) {
      return true;
    }
  }
  return false;
}

function planAdaptiveRetry(payload, errInfo, config, retryState) {
  if (!payload || !errInfo || !retryState || retryState.totalRetries >= 2) {
    return null;
  }

  const mode = normalizeMaxTokensParam(config && config.max_tokens_param) || "auto";
  const nextPayload = Object.assign({}, payload);
  const reasons = [];
  let switchedTokenField = false;
  let removedTemperature = false;

  const hasMaxTokens = Object.prototype.hasOwnProperty.call(nextPayload, "max_tokens");
  const hasMaxCompletionTokens = Object.prototype.hasOwnProperty.call(nextPayload, "max_completion_tokens");

  if (mode === "auto" && !retryState.tokenFieldSwitched) {
    if (hasMaxTokens && !hasMaxCompletionTokens && isTokenParamSwitchError(errInfo, "max_tokens", "max_completion_tokens")) {
      nextPayload.max_completion_tokens = nextPayload.max_tokens;
      delete nextPayload.max_tokens;
      switchedTokenField = true;
      reasons.push("max_tokens->max_completion_tokens");
    } else if (hasMaxCompletionTokens && !hasMaxTokens && isTokenParamSwitchError(errInfo, "max_completion_tokens", "max_tokens")) {
      nextPayload.max_tokens = nextPayload.max_completion_tokens;
      delete nextPayload.max_completion_tokens;
      switchedTokenField = true;
      reasons.push("max_completion_tokens->max_tokens");
    }
  }

  if (!retryState.temperatureRemoved &&
      Object.prototype.hasOwnProperty.call(nextPayload, "temperature") &&
      isUnsupportedTemperatureError(errInfo)) {
    delete nextPayload.temperature;
    removedTemperature = true;
    reasons.push("omit_temperature");
  }

  if (reasons.length === 0) {
    return null;
  }

  return {
    nextPayload: nextPayload,
    switchedTokenField: switchedTokenField,
    removedTemperature: removedTemperature,
    reasons: reasons
  };
}

function normalizeHttpTimeout(rawTimeout, unit) {
  const num = Number(rawTimeout);
  const seconds = (Number.isFinite(num) && num > 0) ? (num > 500 ? num / 1000 : num) : 10;
  return unit === "ms" ? Math.round(seconds * 1000) : seconds;
}

function isTimeoutError(err) {
  return /timeout|timed?\s*out/i.test(String(err || ""));
}

function getConfiguration() {
  const defaults = {
    endpoint: "https://api.openai.com/v1/chat/completions",
    api_key: "",
    model: "gpt-4o-mini",
    notify: "error",         // "all" | "error" (or "none")
    fallback: true,          // true: pass through to official Qwen on error/timeout; false: block
    timeout_writing: 15,     // seconds for Writing Tools
    timeout_siri: 7,         // seconds for Siri QA (Siri client times out around 6~8s)
    timeout_vision: 10,      // seconds for Visual Intelligence
    reasoning_effort: "low", // "omit" | "none" | "minimal" | "low" | "medium" | "high" | "xhigh" | "max"
    max_tokens: 400,
    max_tokens_param: "auto", // "auto" | "max_tokens" | "max_completion_tokens" | "omit"
    siri_persona_enabled: true,
    siri_prompt: "你是由 Apple 智能调用的专属伙伴。请直接、自然、口语化地回答用户指令，简明扼要，重点突出，切勿输出多余开场白或客套话。避免使用任何动作描写括号，以便语音自然播报。"
  };

  const argumentMap = getArgumentMap();
  if (isValidArg(argumentMap.endpoint)) defaults.endpoint = String(argumentMap.endpoint);
  if (isValidArg(argumentMap.api_key)) defaults.api_key = String(argumentMap.api_key);
  if (isValidArg(argumentMap.model)) defaults.model = String(argumentMap.model);
  if (isValidArg(argumentMap.notify)) defaults.notify = String(argumentMap.notify).toLowerCase();
  if (isValidArg(argumentMap.fallback)) {
    defaults.fallback = isTruthy(argumentMap.fallback);
  }
  if (isValidArg(argumentMap.timeout_writing)) {
    defaults.timeout_writing = parsePositiveInt(argumentMap.timeout_writing, 15);
  }
  if (isValidArg(argumentMap.timeout_siri)) {
    defaults.timeout_siri = parsePositiveInt(argumentMap.timeout_siri, 7);
  }
  if (isValidArg(argumentMap.timeout_vision)) {
    defaults.timeout_vision = parsePositiveInt(argumentMap.timeout_vision, 10);
  }
  if (isValidArg(argumentMap.reasoning_effort)) {
    const effort = normalizeReasoningEffort(argumentMap.reasoning_effort);
    if (effort) defaults.reasoning_effort = effort;
  }
  if (isValidArg(argumentMap.max_tokens)) {
    defaults.max_tokens = parsePositiveInt(argumentMap.max_tokens, 400);
  }
  if (isValidArg(argumentMap.max_tokens_param)) {
    const paramMode = normalizeMaxTokensParam(argumentMap.max_tokens_param);
    if (paramMode) defaults.max_tokens_param = paramMode;
  }
  if (isValidArg(argumentMap.siri_prompt)) defaults.siri_prompt = String(argumentMap.siri_prompt);
  if (isValidArg(argumentMap.siri_persona_enabled)) {
    defaults.siri_persona_enabled = isTruthy(argumentMap.siri_persona_enabled);
  }

  // PersistentStore overrides (if set via custom UI or script)
  const psEndpoint = readPersistent("SAIR_ENDPOINT");
  if (psEndpoint) defaults.endpoint = psEndpoint;
  const psKey = readPersistent("SAIR_API_KEY");
  if (psKey) defaults.api_key = psKey;
  const psModel = readPersistent("SAIR_MODEL");
  if (psModel) defaults.model = psModel;
  const psNotify = readPersistent("SAIR_NOTIFY");
  if (psNotify) defaults.notify = String(psNotify).toLowerCase();
  const psFallback = readPersistent("SAIR_FALLBACK");
  if (psFallback !== null && psFallback !== undefined) {
    defaults.fallback = isTruthy(psFallback);
  }
  const psTimeoutSiri = readPersistent("SAIR_TIMEOUT_SIRI");
  if (psTimeoutSiri) defaults.timeout_siri = parsePositiveInt(psTimeoutSiri, 7);
  const psTimeoutWriting = readPersistent("SAIR_TIMEOUT_WRITING");
  if (psTimeoutWriting) defaults.timeout_writing = parsePositiveInt(psTimeoutWriting, 15);
  const psTimeoutVision = readPersistent("SAIR_TIMEOUT_VISION");
  if (psTimeoutVision) defaults.timeout_vision = parsePositiveInt(psTimeoutVision, 10);
  const psReasoningEffort = readPersistent("SAIR_REASONING_EFFORT");
  if (psReasoningEffort) {
    const effort = normalizeReasoningEffort(psReasoningEffort);
    if (effort) defaults.reasoning_effort = effort;
  }
  const psMaxTokens = readPersistent("SAIR_MAX_TOKENS");
  if (psMaxTokens) defaults.max_tokens = parsePositiveInt(psMaxTokens, 400);
  const psMaxTokensParam = readPersistent("SAIR_MAX_TOKENS_PARAM");
  if (psMaxTokensParam) {
    const paramMode = normalizeMaxTokensParam(psMaxTokensParam);
    if (paramMode) defaults.max_tokens_param = paramMode;
  }
  const psSiriPrompt = readPersistent("SAIR_SIRI_PROMPT");
  if (psSiriPrompt !== null && psSiriPrompt !== undefined && psSiriPrompt !== "") defaults.siri_prompt = psSiriPrompt;
  const psPersonaEnabled = readPersistent("SAIR_SIRI_PERSONA_ENABLED");
  if (psPersonaEnabled !== null && psPersonaEnabled !== undefined) {
    defaults.siri_persona_enabled = isTruthy(psPersonaEnabled);
  }

  // Normalize endpoint URL: ensure /chat/completions is present if only base URL provided
  if (defaults.endpoint.endsWith("/v1") || defaults.endpoint.endsWith("/v1/")) {
    defaults.endpoint = defaults.endpoint.replace(/\/+$/, "") + "/chat/completions";
  }

  return defaults;
}

function notify(config, title, subtitle, message, isError = false) {
  if (!config || config.notify === "none") return;
  if (config.notify === "all" || (config.notify === "error" && isError)) {
    if (typeof $notification !== "undefined" && $notification && typeof $notification.post === "function") {
      try {
        $notification.post(title, subtitle, message);
        return;
      } catch (e) {}
    }
    if (typeof $notify === "function") {
      try {
        $notify(title, subtitle, message);
        return;
      } catch (e) {}
    }
    if (typeof ctx !== "undefined" && ctx && typeof ctx.notify === "function") {
      try {
        ctx.notify(title, subtitle, message);
        return;
      } catch (e) {}
    }
  }
}

function fetchHttp(options, callback) {
  const method = (options.method || "GET").toUpperCase();
  const hasBody = method !== "GET" && method !== "HEAD" && options.body !== undefined && options.body !== null;

  // 1. Quantumult X ($task.fetch) — expects timeout in milliseconds
  if (typeof $task !== "undefined" && $task && typeof $task.fetch === "function") {
    const qxOpts = {
      url: options.url,
      method: method,
      headers: options.headers || {},
      timeout: normalizeHttpTimeout(options.timeout, "ms")
    };
    if (hasBody) {
      qxOpts.body = options.body;
    }
    $task.fetch(qxOpts).then(
      function(resp) {
        callback(null, resp, resp.body);
      },
      function(reason) {
        const err = (reason && reason.error) ? reason.error : (reason || "Request failed");
        callback(err, null, null);
      }
    );
    return;
  }

  // 2. Surge / Loon / Stash / Shadowrocket ($httpClient)
  // Loon $httpClient expects timeout in milliseconds (default 5000ms),
  // whereas Surge / Stash / Shadowrocket expect seconds.
  if (typeof $httpClient !== "undefined" && $httpClient) {
    const fn = method === "POST" ? $httpClient.post : $httpClient.get;
    if (typeof fn === "function") {
      const isLoon = typeof $loon !== "undefined";
      const clientOpts = Object.assign({}, options, {
        timeout: normalizeHttpTimeout(options.timeout, isLoon ? "ms" : "s")
      });
      delete clientOpts.method;
      if (!hasBody) {
        delete clientOpts.body;
      }
      fn.call($httpClient, clientOpts, function(err, resp, data) {
        callback(err, resp, data);
      });
      return;
    }
  }

  // 3. Egern (ctx.http)
  if (typeof ctx !== "undefined" && ctx && ctx.http) {
    const fn = method === "POST" ? ctx.http.post : ctx.http.get;
    if (typeof fn === "function") {
      const egernOpts = Object.assign({}, options, {
        timeout: normalizeHttpTimeout(options.timeout, "s")
      });
      if (!hasBody) {
        delete egernOpts.body;
      }
      fn(egernOpts).then(
        function(resp) {
          callback(null, resp, resp.body);
        },
        function(err) {
          callback(err, null, null);
        }
      );
      return;
    }
  }

  callback("No supported HTTP client environment found", null, null);
}

function parseUrlQuery(url) {
  if (!url) return {};
  const queryIdx = url.indexOf("?");
  if (queryIdx === -1) return {};
  const queryString = url.slice(queryIdx + 1);
  const result = {};
  for (const pair of queryString.split("&")) {
    const [rawKey, ...valueParts] = pair.split("=");
    if (!rawKey) continue;
    const key = rawKey.trim();
    if (!key) continue;
    const rawValue = valueParts.join("=").trim();
    try {
      result[key] = decodeURIComponent(rawValue.replace(/\+/g, " "));
    } catch (e) {
      result[key] = rawValue;
    }
  }
  return result;
}

// =========================================================================
// 2. Utility: Built-in Inspector & Model Discovery Endpoint
// =========================================================================

function handleInspectorRoute(url, config) {
  if (!url) return false;
  const isDedicatedHost = url.includes("sair.box") || url.includes("sair.hub") || url.includes("sair.ai") || url.includes("sair.local") || url.includes("127.0.0.1") || url.includes("localhost");
  const isSairPath = url.includes("/sair");
  if (!isDedicatedHost && !isSairPath) return false;

  // If this inspector route is being invoked in response phase,
  // the mock response was already constructed and returned in request phase.
  // Pass through safely to prevent duplicate processing or overwriting HTML with JSON.
  if (isResponsePhase()) {
    if (isDedicatedHost || isSairPath) {
      if (typeof $done === "function") $done({});
      else if (typeof ctx !== "undefined" && ctx && typeof ctx.done === "function") ctx.done({});
      return true;
    }
  }

  // Route: /models -> fetch models from configured provider
  if (url.includes("/models")) {
    const query = parseUrlQuery(url);
    const targetEndpoint = (query.endpoint || config.endpoint || "").trim();
    const targetApiKey = query.api_key !== undefined ? query.api_key.trim() : (config.api_key || "").trim();

    let modelsUrl = targetEndpoint;
    if (modelsUrl.includes("/chat/completions")) {
      modelsUrl = modelsUrl.replace(/\/chat\/completions\/?$/, "/models");
    } else if (modelsUrl.endsWith("/v1") || modelsUrl.endsWith("/v1/")) {
      modelsUrl = modelsUrl.replace(/\/+$/, "") + "/models";
    } else if (modelsUrl.includes(":11434")) {
      modelsUrl = modelsUrl.replace(/\/+$/, "").replace(/\/v1(\/.*)?|\/api(\/.*)?/, "") + "/v1/models";
    } else if (!modelsUrl.endsWith("/models")) {
      modelsUrl = modelsUrl.replace(/\/+$/, "") + "/models";
    }

    if (!modelsUrl || !modelsUrl.startsWith("http")) {
      doneWithResponse({
        status: 400,
        headers: { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": "*" },
        body: JSON.stringify({ error: "Invalid endpoint URL", endpoint: targetEndpoint })
      });
      return true;
    }

    const modelHeaders = { "Accept": "application/json" };
    if (targetApiKey) {
      modelHeaders["Authorization"] = "Bearer " + targetApiKey;
    }

    fetchHttp({
      method: "GET",
      url: modelsUrl,
      headers: modelHeaders,
      timeout: 12
    }, function(err, resp, data) {
      const jsonHeaders = {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store, no-cache, must-revalidate",
        "Access-Control-Allow-Origin": "*"
      };
      const bodyText = normalizeBodyToString(data);
      const upstreamStatus = resp ? Number(resp.status || resp.statusCode || 0) : 0;

      if (err || !bodyText) {
        const timedOut = isTimeoutError(err);
        const detailStr = err
          ? String(err)
          : (upstreamStatus ? ("Empty response (HTTP " + upstreamStatus + ")") : "Empty response");
        doneWithResponse({
          status: timedOut ? 504 : 502,
          headers: jsonHeaders,
          body: JSON.stringify({
            error: timedOut ? "Upstream /models request timed out" : "Failed to connect to provider /models",
            details: detailStr,
            timeout: timedOut,
            url: modelsUrl
          })
        });
        return;
      }

      if (upstreamStatus >= 400) {
        let detailMsg = bodyText.slice(0, 300);
        try {
          const errParsed = JSON.parse(bodyText);
          if (errParsed && errParsed.error) {
            detailMsg = typeof errParsed.error === "string"
              ? errParsed.error
              : (errParsed.error.message || JSON.stringify(errParsed.error));
          } else if (errParsed && errParsed.message) {
            detailMsg = String(errParsed.message);
          }
        } catch (ignore) {}
        doneWithResponse({
          status: upstreamStatus,
          headers: jsonHeaders,
          body: JSON.stringify({
            error: "Upstream /models returned HTTP " + upstreamStatus,
            details: detailMsg,
            upstream_status: upstreamStatus,
            url: modelsUrl
          })
        });
        return;
      }

      try {
        const parsed = JSON.parse(bodyText);
        let modelList = [];
        if (Array.isArray(parsed.data)) {
          modelList = parsed.data.map(function(m) {
            return m && typeof m === "object" ? (m.id || m.name || "") : String(m);
          });
        } else if (Array.isArray(parsed.models)) {
          modelList = parsed.models.map(function(m) {
            return m && typeof m === "object" ? (m.name || m.id || "") : String(m);
          });
        } else if (Array.isArray(parsed)) {
          modelList = parsed.map(function(m) {
            return m && typeof m === "object" ? (m.id || m.name || "") : String(m);
          });
        }
        modelList = modelList.filter(Boolean);
        doneWithResponse({
          status: 200,
          headers: jsonHeaders,
          body: JSON.stringify({
            success: true,
            endpoint: modelsUrl,
            count: modelList.length,
            models: modelList,
            raw: parsed
          })
        });
      } catch (parseErr) {
        doneWithResponse({
          status: 200,
          headers: jsonHeaders,
          body: bodyText
        });
      }
    });
    return true;
  }

  // Route: /sair/reset -> clear persistent configuration back to module defaults
  if (url.includes("/reset")) {
    const keys = [
      "SAIR_ENDPOINT", "SAIR_API_KEY", "SAIR_MODEL", "SAIR_NOTIFY",
      "SAIR_FALLBACK", "SAIR_TIMEOUT_SIRI", "SAIR_TIMEOUT_WRITING", "SAIR_TIMEOUT_VISION",
      "SAIR_REASONING_EFFORT", "SAIR_MAX_TOKENS", "SAIR_MAX_TOKENS_PARAM",
      "SAIR_SIRI_PROMPT", "SAIR_SIRI_PERSONA_ENABLED"
    ];
    for (const k of keys) {
      writePersistent("", k);
    }
    doneWithResponse({
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store, no-cache, must-revalidate",
        "Access-Control-Allow-Origin": "*"
      },
      body: JSON.stringify({
        project: "SAIR (国行 Apple 智能大模型重写模组)",
        version: "1.2.0",
        client_runtime: detectClient(),
        message: "All persistent settings have been reset to module defaults.",
        timestamp: new Date().toISOString()
      }, null, 2)
    });
    return true;
  }

  // Route: /config or /status or dedicated host root -> inspect or dynamically update configuration
  if (url.includes("/config") || url.includes("/status") || isDedicatedHost || isSairPath) {
    let updateNotice = null;
    const query = parseUrlQuery(url);

    if (Object.keys(query).length > 0) {
      const updatedKeys = [];
      if (query.endpoint) { writePersistent(query.endpoint, "SAIR_ENDPOINT"); updatedKeys.push("endpoint"); }
      if (query.api_key !== undefined) { writePersistent(query.api_key, "SAIR_API_KEY"); updatedKeys.push("api_key"); }
      if (query.model) { writePersistent(query.model, "SAIR_MODEL"); updatedKeys.push("model"); }
      if (query.notify) { writePersistent(query.notify, "SAIR_NOTIFY"); updatedKeys.push("notify"); }
      if (query.fallback !== undefined) {
        const val = isTruthy(query.fallback) ? "true" : "false";
        writePersistent(val, "SAIR_FALLBACK");
        updatedKeys.push("fallback");
      }
      if (query.timeout_siri) { writePersistent(query.timeout_siri, "SAIR_TIMEOUT_SIRI"); updatedKeys.push("timeout_siri"); }
      if (query.timeout_writing) { writePersistent(query.timeout_writing, "SAIR_TIMEOUT_WRITING"); updatedKeys.push("timeout_writing"); }
      if (query.timeout_vision) { writePersistent(query.timeout_vision, "SAIR_TIMEOUT_VISION"); updatedKeys.push("timeout_vision"); }
      if (query.reasoning_effort !== undefined) {
        const effort = normalizeReasoningEffort(query.reasoning_effort);
        if (effort) {
          writePersistent(effort, "SAIR_REASONING_EFFORT");
          updatedKeys.push("reasoning_effort");
        }
      }
      if (query.max_tokens) {
        const parsedMaxTokens = parsePositiveInt(query.max_tokens, 0);
        if (parsedMaxTokens > 0) {
          writePersistent(String(parsedMaxTokens), "SAIR_MAX_TOKENS");
          updatedKeys.push("max_tokens");
        }
      }
      if (query.max_tokens_param !== undefined) {
        const paramMode = normalizeMaxTokensParam(query.max_tokens_param);
        if (paramMode) {
          writePersistent(paramMode, "SAIR_MAX_TOKENS_PARAM");
          updatedKeys.push("max_tokens_param");
        }
      }
      if (query.siri_prompt !== undefined) { writePersistent(query.siri_prompt, "SAIR_SIRI_PROMPT"); updatedKeys.push("siri_prompt"); }
      if (query.siri_persona_enabled !== undefined) {
        const val = isTruthy(query.siri_persona_enabled) ? "true" : "false";
        writePersistent(val, "SAIR_SIRI_PERSONA_ENABLED");
        updatedKeys.push("siri_persona_enabled");
      }

      if (updatedKeys.length > 0) {
        updateNotice = `Updated configuration keys via URL: ${updatedKeys.join(", ")}`;
      }
    }

    const activeConfig = getConfiguration();
    const clientRuntime = detectClient();

    const headers = getRequestHeaders();
    const accept = (headers.Accept || headers.accept || "").toLowerCase();

    // Determine output format:
    // Only return JSON if explicit format=json is specified, or hitting /sair/status without HTML Accept header
    const isExplicitJson = query.format === "json";
    const isStatusOnly = url.includes("/status") && !url.includes("/config") && !isDedicatedHost;
    const isBrowserHtmlRequest = accept.includes("text/html") || query.format === "html";
    const wantsJson = isExplicitJson || (isStatusOnly && !isBrowserHtmlRequest);

    if (!wantsJson) {
      const html = renderWebConfigDashboard(activeConfig, clientRuntime, updateNotice);
      doneWithResponse({
        status: 200,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store, no-cache, must-revalidate",
          "Access-Control-Allow-Origin": "*"
        },
        body: html
      });
      return true;
    }

    const safeConfig = Object.assign({}, activeConfig, {
      api_key: activeConfig.api_key ? (activeConfig.api_key.slice(0, 4) + "••••••••" + activeConfig.api_key.slice(-4)) : "(none)"
    });

    const responsePayload = {
      project: "SAIR (国行 Apple 智能大模型重写模组)",
      version: "1.2.0",
      client_runtime: clientRuntime,
      active_configuration: safeConfig,
      timestamp: new Date().toISOString()
    };
    if (updateNotice) {
      responsePayload.notice = updateNotice;
    }

    doneWithResponse({
      status: 200,
      headers: { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify(responsePayload, null, 2)
    });
    return true;
  }

  return false;
}

function escapeHtml(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderWebConfigDashboard(config, clientRuntime, updateNotice) {
  const safeEndpoint = escapeHtml(config.endpoint || "https://api.openai.com/v1/chat/completions");
  const rawKey = escapeHtml(config.api_key || "");
  const safeModel = escapeHtml(config.model || "gpt-4o-mini");
  const notifyVal = config.notify || "error";
  const fallbackChecked = config.fallback !== false ? "checked" : "";
  const timeoutSiri = parsePositiveInt(config.timeout_siri, 7);
  const timeoutWriting = parsePositiveInt(config.timeout_writing, 15);
  const timeoutVision = parsePositiveInt(config.timeout_vision, 10);
  const reasoningEffortVal = normalizeReasoningEffort(config.reasoning_effort) || "low";
  const maxTokensVal = parsePositiveInt(config.max_tokens, 400);
  const maxTokensParamVal = normalizeMaxTokensParam(config.max_tokens_param) || "auto";
  const extraEffortOption = (reasoningEffortVal === "minimal" || reasoningEffortVal === "xhigh")
    ? `<option value="${reasoningEffortVal}" selected>${reasoningEffortVal} (当前自定义)</option>`
    : "";
  const siriPersonaChecked = config.siri_persona_enabled !== false ? "checked" : "";
  const safeSiriPrompt = escapeHtml(config.siri_prompt || "");
  const noticeHtml = updateNotice ? `<div style="background:rgba(16,185,129,0.2);border:1px solid #10b981;padding:12px;border-radius:12px;margin-bottom:16px;font-size:13px;color:#10b981;">${escapeHtml(updateNotice)}</div>` : "";

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <title>SAIR 参数控制台 · Apple Intelligence</title>
  <style>
    :root {
      --bg: #090d16;
      --card-bg: rgba(255, 255, 255, 0.05);
      --card-border: rgba(255, 255, 255, 0.12);
      --card-inner: rgba(255, 255, 255, 0.03);
      --text: #f8fafc;
      --text-muted: #94a3b8;
      --primary: #a855f7;
      --primary-gradient: linear-gradient(135deg, #a855f7 0%, #6366f1 50%, #38bdf8 100%);
      --input-bg: rgba(15, 23, 42, 0.6);
      --input-border: rgba(255, 255, 255, 0.16);
      --input-focus: #38bdf8;
      --radius: 18px;
    }
    * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
    body {
      margin: 0;
      padding: 24px 16px 48px;
      background-color: var(--bg);
      background-image:
        radial-gradient(at 0% 0%, rgba(168, 85, 247, 0.15) 0px, transparent 50%),
        radial-gradient(at 100% 100%, rgba(56, 189, 248, 0.12) 0px, transparent 50%);
      font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", system-ui, sans-serif;
      color: var(--text);
      display: flex;
      justify-content: center;
      min-height: 100vh;
    }
    .container {
      width: 100%;
      max-width: 580px;
      display: flex;
      flex-direction: column;
      gap: 20px;
    }
    .header {
      text-align: center;
      padding: 12px 0 8px;
    }
    .logo-badge {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 6px 14px;
      border-radius: 9999px;
      background: var(--card-bg);
      border: 1px solid var(--card-border);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      margin-bottom: 12px;
      font-size: 13px;
      font-weight: 600;
      letter-spacing: 0.5px;
    }
    .logo-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: var(--primary-gradient);
    }
    .title {
      font-size: 26px;
      font-weight: 700;
      letter-spacing: -0.5px;
      margin: 0 0 6px;
      background: var(--primary-gradient);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }
    .subtitle {
      font-size: 14px;
      color: var(--text-muted);
      margin: 0;
    }
    .client-tag {
      display: inline-block;
      margin-top: 8px;
      font-size: 12px;
      padding: 4px 12px;
      border-radius: 6px;
      background: rgba(56, 189, 248, 0.15);
      color: #38bdf8;
      border: 1px solid rgba(56, 189, 248, 0.3);
      font-weight: 600;
    }
    .card {
      background: var(--card-bg);
      border: 1px solid var(--card-border);
      backdrop-filter: blur(24px);
      -webkit-backdrop-filter: blur(24px);
      border-radius: var(--radius);
      padding: 24px;
      box-shadow: 0 16px 36px rgba(0, 0, 0, 0.35);
    }
    .section-title {
      font-size: 14px;
      font-weight: 600;
      color: var(--text);
      margin-bottom: 12px;
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .presets-row {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 20px;
    }
    .preset-chip {
      background: var(--card-inner);
      border: 1px solid var(--card-border);
      border-radius: 10px;
      padding: 7px 12px;
      font-size: 12px;
      color: var(--text);
      cursor: pointer;
      transition: all 0.2s ease;
      font-weight: 500;
    }
    .preset-chip:active {
      transform: scale(0.96);
      background: rgba(168, 85, 247, 0.2);
      border-color: var(--primary);
    }
    .form-group {
      margin-bottom: 16px;
    }
    .form-label {
      display: block;
      font-size: 13px;
      font-weight: 500;
      color: var(--text-muted);
      margin-bottom: 6px;
    }
    .input-wrapper {
      position: relative;
      display: flex;
      align-items: center;
    }
    textarea {
      width: 100%;
      background: var(--input-bg);
      border: 1px solid var(--input-border);
      border-radius: 12px;
      padding: 12px 14px;
      color: var(--text);
      font-size: 13px;
      line-height: 1.5;
      outline: none;
      resize: vertical;
      font-family: inherit;
      min-height: 96px;
      box-sizing: border-box;
      transition: border-color 0.2s, box-shadow 0.2s;
    }
    textarea:focus { border-color: var(--input-focus); box-shadow: 0 0 0 3px rgba(56, 189, 248, 0.2); }
    input[type="text"], input[type="password"], select, textarea {
      width: 100%;
      background: var(--input-bg);
      border: 1px solid var(--input-border);
      border-radius: 12px;
      padding: 12px 14px;
      color: var(--text);
      font-size: 14px;
      outline: none;
      transition: border-color 0.2s, box-shadow 0.2s;
      font-family: inherit;
    }
    input:focus, select:focus {
      border-color: var(--input-focus);
      box-shadow: 0 0 0 3px rgba(56, 189, 248, 0.2);
    }
    .input-wrapper input {
      padding-right: 68px !important;
    }
    .toggle-pwd {
      position: absolute;
      right: 8px;
      top: 50%;
      transform: translateY(-50%);
      z-index: 10;
      background: rgba(255, 255, 255, 0.08);
      border: 1px solid var(--card-border);
      border-radius: 8px;
      color: var(--text-muted);
      cursor: pointer;
      font-size: 12px;
      font-weight: 500;
      padding: 6px 10px;
      touch-action: manipulation;
      -webkit-appearance: none;
      transition: all 0.2s;
    }
    .toggle-pwd:active {
      background: rgba(255, 255, 255, 0.2);
      color: var(--text);
    }
    .grid-2 {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 10px;
    }
    .grid-3 {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 10px;
    }
    .grid-2 > .form-group, .grid-3 > .form-group {
      min-width: 0;
    }
    .field-hint {
      font-size: 12px;
      color: var(--text-muted);
      margin-top: 6px;
      line-height: 1.4;
    }
    .persona-presets-row {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 12px;
    }
    .persona-chip {
      background: rgba(168, 85, 247, 0.12);
      border-color: rgba(168, 85, 247, 0.35);
      color: #e9d5ff;
    }
    .persona-chip:active { background: rgba(168, 85, 247, 0.3); }
    .switch-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px 14px;
      background: var(--card-inner);
      border: 1px solid var(--card-border);
      border-radius: 12px;
      margin-bottom: 16px;
    }
    .switch-label {
      font-size: 14px;
      font-weight: 500;
    }
    .switch-desc {
      font-size: 12px;
      color: var(--text-muted);
      margin-top: 2px;
    }
    .switch {
      position: relative;
      display: inline-block;
      width: 48px;
      height: 28px;
      flex-shrink: 0;
    }
    .switch input { opacity: 0; width: 0; height: 0; }
    .slider {
      position: absolute;
      cursor: pointer;
      top: 0; left: 0; right: 0; bottom: 0;
      background-color: rgba(255, 255, 255, 0.16);
      transition: .3s;
      border-radius: 28px;
    }
    .slider:before {
      position: absolute;
      content: "";
      height: 22px;
      width: 22px;
      left: 3px;
      bottom: 3px;
      background-color: white;
      transition: .3s;
      border-radius: 50%;
    }
    input:checked + .slider {
      background: var(--primary-gradient);
    }
    input:checked + .slider:before {
      transform: translateX(20px);
    }
    .btn-row {
      display: flex;
      flex-direction: column;
      gap: 10px;
      margin-top: 24px;
    }
    .btn {
      width: 100%;
      padding: 14px;
      border-radius: 14px;
      font-size: 15px;
      font-weight: 600;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      border: none;
      transition: all 0.2s ease;
      font-family: inherit;
    }
    .btn-primary {
      background: var(--primary-gradient);
      color: white;
      box-shadow: 0 4px 16px rgba(168, 85, 247, 0.35);
    }
    .btn-primary:active { transform: scale(0.98); opacity: 0.9; }
    .btn-secondary {
      background: rgba(255, 255, 255, 0.08);
      color: var(--text);
      border: 1px solid var(--card-border);
    }
    .btn-secondary:active { background: rgba(255, 255, 255, 0.12); }
    .btn-outline {
      background: transparent;
      color: #ef4444;
      border: 1px solid rgba(239, 68, 68, 0.3);
      font-size: 13px;
      padding: 10px;
    }
    .btn-outline:active { background: rgba(239, 68, 68, 0.1); }
    @keyframes spin {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }
    .spin {
      animation: spin 1s linear infinite;
    }
    .btn-fetch-models {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 4px 10px;
      font-size: 12px;
      font-weight: 600;
      color: #38bdf8;
      background: rgba(56, 189, 248, 0.12);
      border: 1px solid rgba(56, 189, 248, 0.3);
      border-radius: 9999px;
      cursor: pointer;
      touch-action: manipulation;
      transition: all 0.2s;
    }
    .btn-fetch-models:hover, .btn-fetch-models:active {
      background: rgba(56, 189, 248, 0.25);
      border-color: rgba(56, 189, 248, 0.5);
      color: #7dd3fc;
    }
    .btn-fetch-models:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }
    .model-select-card {
      margin-top: 10px;
      padding: 12px;
      background: var(--card-inner);
      border: 1px solid var(--card-border);
      border-radius: 12px;
      animation: fadeIn 0.25s ease-out;
    }
    .model-select-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 8px;
    }
    .btn-close-models {
      background: none;
      border: none;
      color: var(--text-muted);
      font-size: 11px;
      cursor: pointer;
      padding: 2px 6px;
    }
    .btn-close-models:hover { color: var(--text); }
    .model-chips-grid {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 8px;
      max-height: 160px;
      overflow-y: auto;
      padding-right: 4px;
    }
    .model-item-chip {
      padding: 4px 10px;
      font-size: 11px;
      font-family: 'SF Mono', Menlo, Consolas, monospace;
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid var(--card-border);
      border-radius: 8px;
      color: var(--text);
      cursor: pointer;
      transition: all 0.15s;
      white-space: nowrap;
    }
    .model-item-chip:hover {
      background: rgba(56, 189, 248, 0.18);
      border-color: rgba(56, 189, 248, 0.4);
      color: #7dd3fc;
    }
    .model-item-chip.active {
      background: var(--primary-gradient);
      border-color: transparent;
      color: #ffffff;
      font-weight: 600;
    }
    .toast {
      position: fixed;
      top: 24px;
      left: 50%;
      transform: translateX(-50%);
      background: rgba(16, 185, 129, 0.95);
      color: white;
      padding: 12px 24px;
      border-radius: 9999px;
      font-size: 14px;
      font-weight: 600;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
      z-index: 1000;
      opacity: 0;
      pointer-events: none;
      transition: opacity 0.3s, transform 0.3s;
      text-align: center;
      max-width: 90%;
    }
    .toast.show {
      opacity: 1;
      transform: translateX(-50%) translateY(10px);
    }
    .toast.error {
      background: rgba(239, 68, 68, 0.95);
    }
    .result-box {
      margin-top: 16px;
      padding: 12px 14px;
      background: rgba(0, 0, 0, 0.4);
      border: 1px solid var(--card-border);
      border-radius: 12px;
      font-size: 12px;
      font-family: ui-monospace, Menlo, Consolas, monospace;
      color: #cbd5e1;
      max-height: 200px;
      overflow-y: auto;
      white-space: pre-wrap;
      word-break: break-all;
      display: none;
    }
    .footer-links {
      text-align: center;
      font-size: 12px;
      color: var(--text-muted);
      margin-top: 12px;
    }
    .footer-links a { color: #38bdf8; text-decoration: none; }
  </style>
</head>
<body>
  <div id="toast" class="toast">✅ 保存成功！已写入持久化存储</div>
  <div class="container">
    <div class="header">
      <div class="logo-badge">
        <span class="logo-dot"></span>
        <span>SAIR Inspector</span>
      </div>
      <h1 class="title">SAIR 参数控制台</h1>
      <p class="subtitle">SAIR · 国行 Apple 智能大模型重写模组</p>
      <div><span class="client-tag">当前客户端：${escapeHtml(clientRuntime)}</span></div>
    </div>

    ${noticeHtml}

    <div style="background:rgba(56,189,248,0.08);border:1px solid rgba(56,189,248,0.25);padding:10px 14px;border-radius:12px;margin-bottom:16px;font-size:12px;color:#38bdf8;line-height:1.5;">
      💡 <b>贴心提示</b>：开箱即用，免配证书！随时通过 Safari 访问 <code>http://sair.box</code> 或 <code>http://sair.hub</code> 即可配置。<br />
      Apple 智能与 Siri 的实际劫持需要 Surge 开启「MITM」并信任 CA 证书。
    </div>

    <div class="card">
      <div class="section-title">快速供应商预设</div>
      <div class="presets-row">
        <button type="button" class="preset-chip" onclick="applyPreset('openai')">🚀 OpenAI 官方</button>
        <button type="button" class="preset-chip" onclick="applyPreset('deepseek')">⚡️ DeepSeek 官方</button>
        <button type="button" class="preset-chip" onclick="applyPreset('gemini')">♊️ Google Gemini</button>
        <button type="button" class="preset-chip" onclick="applyPreset('moonshot')">🌙 Moonshot Kimi</button>
        <button type="button" class="preset-chip" onclick="applyPreset('ollama')">🦙 Ollama (本地)</button>
      </div>

      <form id="configForm" onsubmit="event.preventDefault(); saveConfig(event); return false;" action="javascript:void(0);">
        <div class="form-group">
          <label class="form-label" for="endpoint">上游接口地址 (Endpoint)</label>
          <input type="text" id="endpoint" name="endpoint" value="${safeEndpoint}" placeholder="https://api.openai.com/v1/chat/completions" required />
        </div>

        <div class="form-group">
          <label class="form-label" for="api_key">上游 API Key (Bearer Token)</label>
          <div class="input-wrapper">
            <input type="password" id="api_key" name="api_key" value="${rawKey}" placeholder="sk-..." />
            <button type="button" class="toggle-pwd" id="btnTogglePwd" onclick="togglePassword(event)">显示</button>
          </div>
        </div>

        <div class="form-group">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <label class="form-label" for="model" style="margin-bottom:0;">目标模型名称 (Model)</label>
            <button type="button" class="btn-fetch-models" id="btnFetchModels" onclick="fetchModelsList(event)">
              <svg width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path></svg>
              获取所有模型
            </button>
          </div>
          <input type="text" id="model" name="model" value="${safeModel}" placeholder="gpt-4o-mini" required />
          <div id="modelSelectContainer" class="model-select-card" style="display:none;">
            <div class="model-select-header">
              <span id="modelCountLabel" style="font-size:12px; color:var(--text-muted); font-weight:600;">已获取可用模型</span>
              <button type="button" class="btn-close-models" onclick="closeModelPicker(event)">收起</button>
            </div>
            <select id="modelDropdown" onchange="onModelDropdownSelected(this.value)">
              <option value="">-- 点击选择模型或从下方快速选择 --</option>
            </select>
            <div id="modelQuickChips" class="model-chips-grid"></div>
          </div>
          <div class="field-hint">💡 可手动输入任意模型 ID，或点击右上方「获取所有模型」直接从当前接口拉取可用模型列表并点选。</div>
        </div>

        <div class="section-title">
          <svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
          🎭 Siri 专属人格提示词 (Persona System Prompt)
        </div>

        <div class="switch-row" style="margin-bottom: 12px;">
          <div>
            <div class="switch-label">启用 Siri 自定义人格</div>
            <div class="switch-desc">仅在 Siri 对话问答中生效；写作工具与视觉识别保持严谨专业</div>
          </div>
          <label class="switch">
            <input type="checkbox" id="siri_persona_enabled" name="siri_persona_enabled" ${siriPersonaChecked} />
            <span class="slider"></span>
          </label>
        </div>

        <div class="persona-presets-row">
          <button type="button" class="preset-chip persona-chip" onclick="applyPersona('sister')">🌸 妹系专属 ♡</button>
          <button type="button" class="preset-chip persona-chip" onclick="applyPersona('concise')">💼 极简高效专家</button>
          <button type="button" class="preset-chip persona-chip" onclick="applyPersona('tsundere')">🐱 傲娇幽默助手</button>
          <button type="button" class="preset-chip persona-chip" onclick="applyPersona('default')">🤖 官方千问风格</button>
        </div>

        <div class="form-group">
          <textarea id="siri_prompt" name="siri_prompt" rows="5" placeholder="输入你想要设定的 Siri 人格系统提示词...">${safeSiriPrompt}</textarea>
          <div class="field-hint">💡 提示：此提示词仅在 Siri 对话问答中生效；写作工具（改写/校对/总结）与视觉识别将继续保持专业严谨模式。建议在提示词中加上「避免使用动作括号和繁杂排版」，以确保 Siri 语音自然朗读不尴尬。</div>
        </div>

        <div class="form-group">
          <label class="form-label" for="notify">系统通知策略</label>
          <select id="notify" name="notify">
            <option value="error" ${notifyVal === "error" ? "selected" : ""}>error (仅报错与官方回退时通知)</option>
            <option value="all" ${notifyVal === "all" ? "selected" : ""}>all (通知全部拦截与重写阶段)</option>
            <option value="none" ${notifyVal === "none" ? "selected" : ""}>none (静默运行)</option>
          </select>
        </div>

        <div class="switch-row">
          <div>
            <div class="switch-label">官方千问回退 (Official Fallback)</div>
            <div class="switch-desc">上游模型超时或出错时，自动放行官方千问回包保证功能可用</div>
          </div>
          <label class="switch">
            <input type="checkbox" id="fallback" name="fallback" ${fallbackChecked} />
            <span class="slider"></span>
          </label>
        </div>

        <div class="section-title">场景等待超时设置 (秒)</div>
        <div class="grid-3">
          <div class="form-group">
            <label class="form-label" for="timeout_siri">Siri 问答</label>
            <input type="text" id="timeout_siri" name="timeout_siri" inputmode="numeric" value="${timeoutSiri}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="timeout_writing">写作工具</label>
            <input type="text" id="timeout_writing" name="timeout_writing" inputmode="numeric" value="${timeoutWriting}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="timeout_vision">视觉相机</label>
            <input type="text" id="timeout_vision" name="timeout_vision" inputmode="numeric" value="${timeoutVision}" />
          </div>
        </div>

        <div class="section-title">高级生成参数</div>
        <div class="grid-2">
          <div class="form-group" style="margin-bottom:6px;">
            <label class="form-label" for="reasoning_effort">思考强度 (reasoning_effort)</label>
            <select id="reasoning_effort" name="reasoning_effort">
              <option value="none" ${reasoningEffortVal === "none" ? "selected" : ""}>none (关闭思考 · 低延迟推荐)</option>
              <option value="low" ${reasoningEffortVal === "low" ? "selected" : ""}>low (轻度思考 · 默认)</option>
              <option value="medium" ${reasoningEffortVal === "medium" ? "selected" : ""}>medium (中度思考)</option>
              <option value="high" ${reasoningEffortVal === "high" ? "selected" : ""}>high (深度思考)</option>
              <option value="max" ${reasoningEffortVal === "max" ? "selected" : ""}>max (最大思考)</option>
              <option value="omit" ${reasoningEffortVal === "omit" ? "selected" : ""}>不发送此参数 (兼容旧接口)</option>
              ${extraEffortOption}
            </select>
          </div>
          <div class="form-group" style="margin-bottom:6px;">
            <label class="form-label" for="max_tokens">最大输出 Token (max_tokens)</label>
            <input type="text" id="max_tokens" name="max_tokens" inputmode="numeric" value="${maxTokensVal}" placeholder="400" />
          </div>
        </div>
        <div class="form-group" style="margin-top:4px;margin-bottom:6px;">
          <label class="form-label" for="max_tokens_param">Token 上限字段 (max_tokens_param)</label>
          <select id="max_tokens_param" name="max_tokens_param">
            <option value="auto" ${maxTokensParamVal === "auto" ? "selected" : ""}>auto (自动识别 · 推荐)</option>
            <option value="max_tokens" ${maxTokensParamVal === "max_tokens" ? "selected" : ""}>max_tokens (传统通用字段)</option>
            <option value="max_completion_tokens" ${maxTokensParamVal === "max_completion_tokens" ? "selected" : ""}>max_completion_tokens (OpenAI GPT-5 / o 系列)</option>
            <option value="omit" ${maxTokensParamVal === "omit" ? "selected" : ""}>omit (不发送 Token 上限字段)</option>
          </select>
        </div>
        <div class="field-hint" style="margin-bottom:16px;">💡 <code>auto</code> 会自动为 OpenAI GPT-5 / o1 / o3 / o4 系列改发 <code>max_completion_tokens</code>（并省略固定 <code>temperature</code>），中转别名报 400 时也会自动兼容重试。思考模型（如 OpenAI o / GPT-5 系列、deepseek-flash）的 Token 上限同时包含思考链与正文；若开启思考模式建议调大至 1024~2048，Siri 场景建议设为 none 或 omit 以降低超时风险。</div>

        <div class="btn-row">
          <button type="button" class="btn btn-primary" id="btnSave" onclick="saveConfig(event)">
            <svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M5 13l4 4L19 7"></path></svg>
            保存配置并立即生效
          </button>
          <button type="button" class="btn btn-secondary" id="btnFetchModelsBottom" onclick="fetchModelsList(event)">
            <svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path></svg>
            获取并选择上游模型列表 (/sair/models)
          </button>
          <button type="button" class="btn btn-outline" onclick="resetConfig()">
            恢复默认配置 (/sair/reset)
          </button>
        </div>

        <div id="resultBox" class="result-box"></div>
      </form>
    </div>

    <div class="footer-links">
      <p>持久化存储将覆盖模块默认参数 · 适用于全客户端<br />
      本地地址：<a href="http://sair.box">http://sair.box</a> · <a href="http://sair.hub">http://sair.hub</a> · <a href="/sair/status?format=json" target="_blank">查看 JSON 状态</a> · <a href="https://github.com/boitar/sair" target="_blank">GitHub: boitar/sair</a> · <a href="https://linux.do" target="_blank" rel="noopener noreferrer">LINUX DO 社区</a></p>
    </div>
  </div>

  <script>
    window.onerror = function(msg, url, line, col, error) {
      var box = document.getElementById("resultBox");
      if (box) {
        box.style.display = "block";
        box.innerText = "页面脚本异常 (第 " + line + " 行): " + msg;
      }
      showToast("脚本异常: " + msg, true);
      return false;
    };
    if (typeof window !== "undefined" && window.addEventListener) { window.addEventListener("unhandledrejection", function(event) {
      showToast("异步异常: " + (event.reason ? (event.reason.message || event.reason) : "未知错误"), true);
    }); }

    var BTN_FETCH_DEFAULT_HTML = '<svg width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path></svg> 获取所有模型';
    var BTN_FETCH_BOTTOM_DEFAULT_HTML = '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path></svg> 获取并选择上游模型列表 (/sair/models)';
    var BTN_SAVE_DEFAULT_HTML = '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M5 13l4 4L19 7"></path></svg> 保存配置并立即生效';
    var isFetchingModels = false;
    var isSavingConfig = false;
    var lastToggleTime = 0;

    function showToast(text, isError) {
      var toast = document.getElementById("toast");
      toast.innerText = text;
      toast.className = "toast show" + (isError ? " error" : "");
      setTimeout(function() {
        toast.className = "toast";
      }, 3000);
    }

    function togglePassword(e) {
      if (e) {
        if (e.preventDefault) e.preventDefault();
        if (e.stopPropagation) e.stopPropagation();
      }
      var now = Date.now();
      if (now - lastToggleTime < 250) return;
      lastToggleTime = now;

      var pwd = document.getElementById("api_key");
      var btn = document.getElementById("btnTogglePwd");
      if (!pwd) return;
      if (pwd.type === "password") {
        pwd.type = "text";
        if (btn) btn.innerText = "隐藏";
      } else {
        pwd.type = "password";
        if (btn) btn.innerText = "显示";
      }
    }

    function applyPreset(name) {
      var ep = document.getElementById("endpoint");
      var model = document.getElementById("model");
      if (name === "openai") {
        ep.value = "https://api.openai.com/v1/chat/completions";
        model.value = "gpt-4o-mini";
      } else if (name === "deepseek") {
        ep.value = "https://api.deepseek.com/v1/chat/completions";
        model.value = "deepseek-flash";
        var effortEl = document.getElementById("reasoning_effort");
        if (effortEl) effortEl.value = "none";
        showToast("已填充 deepseek 预设（deepseek-flash，已关闭思考以降低延迟）");
        return;
      } else if (name === "gemini") {
        ep.value = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";
        model.value = "gemini-2.5-flash";
      } else if (name === "moonshot") {
        ep.value = "https://api.moonshot.cn/v1/chat/completions";
        model.value = "moonshot-v1-8k";
      } else if (name === "ollama") {
        ep.value = "http://127.0.0.1:11434/v1/chat/completions";
        model.value = "llama3.2";
      }
      showToast("已填充 " + name + " 预设参数");
    }

    function applyPersona(type) {
      var promptEl = document.getElementById("siri_prompt");
      var enabledEl = document.getElementById("siri_persona_enabled");
      enabledEl.checked = true;
      if (type === "sister" || type === "sair") {
        promptEl.value = "你是由 Apple 智能调用的 SAIR 专属助手。你是用户熟悉、亲近、温柔可爱的 AI 妹妹，俏皮自然，偶尔调皮撒娇，说话带有一点点二次元少女感但不过度卖萌。请用自然、口语化的中文亲切回答。严禁输出任何动作描写括号（如括号动作）、特殊符号或复杂排版，保证语音朗读纯粹自然。";
        showToast("已应用「妹系专属」人格设定 ♡");
      } else if (type === "concise") {
        promptEl.value = "你是由 Apple 智能调用的效率专家。请以极简、精准、一针见血的口语化语言回答用户问题，直接给出核心结论，切勿废话或多余铺垫，避免使用动作括号，适合语音直接播放。";
        showToast("已应用「极简高效专家」人格预设");
      } else if (type === "tsundere") {
        promptEl.value = "你是由 Apple 智能调用的傲娇助手。你说话带一点点轻微傲娇和幽默吐槽，但内心很在乎用户，依然会认真帮忙解决问题。请使用生动的口语回答，禁止出现动作描写括号，适合语音播报。";
        showToast("已应用「傲娇幽默助手」人格预设");
      } else if (type === "default") {
        promptEl.value = "你是由 Apple 智能 Siri 调用的千问助手。请直接、高质量、口语化地回答用户指令，重点突出，切勿输出多余开场白或客套话。避免使用动作描写括号，以便语音自然播报。";
        showToast("已恢复「官方千问风格」默认预设");
      }
    }

    function saveConfig(e) {
      if (e) {
        if (e.preventDefault) e.preventDefault();
        if (e.stopPropagation) e.stopPropagation();
      }
      if (isSavingConfig) return;
      isSavingConfig = true;

      var btn = document.getElementById("btnSave");
      if (btn) {
        btn.disabled = true;
        btn.innerText = "正在保存并生效...";
      }

      var params = new URLSearchParams();
      params.append("endpoint", document.getElementById("endpoint").value.trim());
      params.append("api_key", document.getElementById("api_key").value.trim());
      params.append("model", document.getElementById("model").value.trim());
      params.append("notify", document.getElementById("notify").value);
      params.append("fallback", document.getElementById("fallback").checked ? "true" : "false");
      params.append("timeout_siri", document.getElementById("timeout_siri").value.trim());
      params.append("timeout_writing", document.getElementById("timeout_writing").value.trim());
      params.append("timeout_vision", document.getElementById("timeout_vision").value.trim());
      params.append("reasoning_effort", document.getElementById("reasoning_effort").value);
      params.append("max_tokens", document.getElementById("max_tokens").value.trim());
      params.append("max_tokens_param", document.getElementById("max_tokens_param").value);
      params.append("siri_persona_enabled", document.getElementById("siri_persona_enabled").checked ? "true" : "false");
      params.append("siri_prompt", document.getElementById("siri_prompt").value.trim());
      params.append("format", "json");

      fetch("/sair/config?" + params.toString())
        .then(function(resp) { return resp.json(); })
        .then(function(json) {
          showToast("✅ 配置保存成功！持久化参数已即时生效");
        })
        .catch(function(err) {
          showToast("⚠️ 保存可能已写入，但刷新状态失败: " + err, true);
        })
        .finally(function() {
          isSavingConfig = false;
          if (btn) {
            btn.disabled = false;
            btn.innerHTML = BTN_SAVE_DEFAULT_HTML;
          }
        });
    }



    function fetchModelsList(e) {
      if (e) {
        if (e.preventDefault) e.preventDefault();
        if (e.stopPropagation) e.stopPropagation();
      }
      if (isFetchingModels) return;

      var ep = document.getElementById("endpoint").value.trim();
      var key = document.getElementById("api_key").value.trim();
      var btn = document.getElementById("btnFetchModels");
      var btnBottom = document.getElementById("btnFetchModelsBottom");
      var container = document.getElementById("modelSelectContainer");
      var dropdown = document.getElementById("modelDropdown");
      var chipsBox = document.getElementById("modelQuickChips");
      var countLabel = document.getElementById("modelCountLabel");
      var box = document.getElementById("resultBox");

      if (!ep) {
        showToast("请先填写上游接口地址 (Endpoint)", true);
        document.getElementById("endpoint").focus();
        return false;
      }

      isFetchingModels = true;
      if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<svg width="13" height="13" class="spin" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" stroke-opacity="0.25"></circle><path d="M12 2a10 10 0 0110 10" stroke-linecap="round"></path></svg> 拉取中...';
      }
      if (btnBottom) {
        btnBottom.disabled = true;
        btnBottom.innerText = "⏳ 正在拉取上游模型列表...";
      }

      var fetchUrl = "/sair/models?endpoint=" + encodeURIComponent(ep) + "&api_key=" + encodeURIComponent(key) + "&_t=" + Date.now();

      fetch(fetchUrl)
        .then(function(resp) {
          if (!resp.ok) {
            return resp.text().then(function(t) {
              var errMsg = "HTTP " + resp.status;
              var isTimeout = resp.status === 504;
              var targetUrl = "";
              try {
                var j = JSON.parse(t);
                if (j.error) errMsg += ": " + (j.details || j.error);
                if (j.timeout) isTimeout = true;
                if (j.url) targetUrl = j.url;
              } catch(ignore) {
                if (t) errMsg += ": " + t.slice(0, 100);
              }
              var reqErr = new Error(errMsg);
              reqErr.status = resp.status;
              reqErr.isTimeout = isTimeout || /timeout|timed?\\s*out/i.test(errMsg);
              reqErr.targetUrl = targetUrl;
              throw reqErr;
            });
          }
          return resp.json();
        })
        .then(function(res) {
          var models = [];
          if (res && res.models && Array.isArray(res.models)) {
            models = res.models;
          } else if (res && res.data && Array.isArray(res.data)) {
            models = res.data.map(function(m) { return (m && m.id) || m; });
          } else if (Array.isArray(res)) {
            models = res.map(function(m) { return (m && m.id) || m; });
          }

          models = models.filter(Boolean);

          if (models.length === 0) {
            showToast("未解析到模型列表，已展示原始响应", true);
            box.style.display = "block";
            box.innerText = JSON.stringify(res, null, 2);
            return;
          }

          models.sort(function(a, b) {
            return String(a).localeCompare(String(b));
          });

          dropdown.innerHTML = '<option value="">-- 点击选择模型 (' + models.length + ' 个可用) --</option>';
          var curModel = document.getElementById("model").value.trim();
          models.forEach(function(m) {
            var opt = document.createElement("option");
            opt.value = m;
            opt.textContent = m;
            if (m === curModel) {
              opt.selected = true;
            }
            dropdown.appendChild(opt);
          });

          chipsBox.innerHTML = "";
          models.forEach(function(m) {
            var chip = document.createElement("button");
            chip.type = "button";
            chip.className = "model-item-chip" + (m === curModel ? " active" : "");
            chip.textContent = m;
            chip.onclick = function() {
              onModelDropdownSelected(m);
            };
            chipsBox.appendChild(chip);
          });

          countLabel.textContent = "已获取 " + models.length + " 个可用模型（点击直接选中）：";
          container.style.display = "block";
          showToast("🎉 成功获取到 " + models.length + " 个模型，请选择！");

          box.style.display = "block";
          box.innerText = ["已成功从 " + (res.endpoint || ep) + " 拉取到 " + models.length + " 个模型：", models.join(", ")].join(String.fromCharCode(10));
        })
        .catch(function(err) {
          showToast("拉取失败: " + err.message, true);
          box.style.display = "block";
          var hint = "请检查 Endpoint 与 API Key 是否正确，或服务商是否支持 /models 端点。";
          if (err && (err.isTimeout || /timeout|timed?\\s*out/i.test(err.message || ""))) {
            hint = "请求上游超时：请检查网络或代理分流规则（国内官方接口如 api.deepseek.com 建议设为 DIRECT 直连）；若刚更新插件请刷新脚本缓存后重试。";
          } else if (err && (err.status === 401 || err.status === 403)) {
            hint = "上游鉴权失败：请检查 API Key 是否填写正确、是否具备权限或剩余额度。";
          }
          var errLines = ["获取模型列表失败: " + err.message];
          if (err && err.targetUrl) {
            errLines.push("请求地址: " + err.targetUrl);
          }
          errLines.push(hint);
          box.innerText = errLines.join(String.fromCharCode(10));
        })
        .finally(function() {
          isFetchingModels = false;
          if (btn) {
            btn.disabled = false;
            btn.innerHTML = BTN_FETCH_DEFAULT_HTML;
          }
          if (btnBottom) {
            btnBottom.disabled = false;
            btnBottom.innerHTML = BTN_FETCH_BOTTOM_DEFAULT_HTML;
          }
        });
    }

    function onModelDropdownSelected(selectedVal) {
      if (!selectedVal) return;
      document.getElementById("model").value = selectedVal;
      var dd = document.getElementById("modelDropdown");
      if (dd) dd.value = selectedVal;
      var chips = document.querySelectorAll(".model-item-chip");
      chips.forEach(function(c) {
        if (c.textContent === selectedVal) c.classList.add("active");
        else c.classList.remove("active");
      });
      showToast("已选择模型: " + selectedVal);
    }

    function closeModelPicker(e) {
      if (e) e.preventDefault();
      document.getElementById("modelSelectContainer").style.display = "none";
      return false;
    }

    function resetConfig() {
      if (!confirm("确定要恢复默认配置并清除所有本地持久化参数吗？")) return;
      fetch("/sair/reset")
        .then(function(resp) { return resp.json(); })
        .then(function(json) {
          showToast("✅ 已恢复默认配置！正在刷新页面...");
          setTimeout(function() { location.reload(); }, 1000);
        })
        .catch(function(err) {
          showToast("重置失败: " + err, true);
        });
    }

    document.addEventListener("DOMContentLoaded", function() {
      var modelInput = document.getElementById("model");
      if (modelInput) {
        modelInput.addEventListener("input", function() {
          var val = this.value.trim();
          var dd = document.getElementById("modelDropdown");
          if (dd) dd.value = val;
          var chips = document.querySelectorAll(".model-item-chip");
          chips.forEach(function(c) {
            if (c.textContent === val) c.classList.add("active");
            else c.classList.remove("active");
          });
        });
      }
    });
  </script>
</body>
</html>`;
}

// =========================================================================
// 3. Request Extraction: Prompt & Multimodal Image Detection
// =========================================================================

function stripSiriTriggerWords(text) {
  if (!text || typeof text !== "string") return text;
  let str = text.trim();

  // 1. Chinese invocation prefix:
  // e.g. 问问千问、问一下千问、帮我问问千问、向千问提问、让千问回答、问千问
  const cnPrefix = /^(?:(?:请|帮我|麻烦)?(?:问问|问一下|问下|问|叫|让)(?:通义)?千问(?:帮我|一下|下|说|回答)?|(?:请|帮我|麻烦)?向(?:通义)?千问(?:提问|请教)?)[，,：:\s	]*/i;
  str = str.replace(cnPrefix, "").trim();

  // 2. English invocation prefix: e.g. "Ask Qwen, ...", "Ask Tongyi Qwen: ..."
  const enPrefix = /^(?:please\s+)?(?:ask|query)\s+(?:tongyi\s+)?qwen(?:[,\s:]+)/i;
  str = str.replace(enPrefix, "").trim();

  // 3. Chinese invocation suffix: e.g. "..., 问问千问", "..., 帮我问一下千问"
  const cnSuffix = /[，,：:\s\t]+(?:(?:请|帮我|麻烦)?(?:问问|问一下|问下|问)(?:通义)?千问(?:帮我|一下|下)?)$/i;
  str = str.replace(cnSuffix, "").trim();

  // 4. Fallback if the user ONLY said the trigger word (e.g. "问问千问")
  if (!str) {
    return "你好";
  }

  return str;
}

function extractPromptAndImage(reqBody) {
  let prompt = "";
  let imageUrl = "";
  let scenario = "general"; // "writing", "siri", "vision"

  if (!reqBody) return { prompt, imageUrl, scenario };

  try {
    const data = typeof reqBody === "string" ? JSON.parse(reqBody) : reqBody;

    // Scenario inference from configuration group ID
    const groupId = (data.configuration && data.configuration.response_configuration_group_id) || "";
    if (groupId.includes("visualIntelligence") || groupId.includes("Camera")) {
      scenario = "vision";
    } else if (groupId.includes("compose") || groupId.includes("selectedAndAllText")) {
      scenario = "writing";
    } else if (groupId.includes("siri") || groupId.includes("tqa")) {
      scenario = "siri";
    }

    // Recursive image detector
    function findImage(obj) {
      if (!obj) return "";
      if (typeof obj === "string") {
        if (obj.startsWith("data:image/")) return obj;
        if (/^https?:\/\/.+\.(png|jpe?g|webp|gif)/i.test(obj)) return obj;
        return "";
      }
      if (Array.isArray(obj)) {
        for (const item of obj) {
          const res = findImage(item);
          if (res) return res;
        }
        return "";
      }
      if (typeof obj === "object") {
        if (obj.image_url) {
          const u = typeof obj.image_url === "string" ? obj.image_url : obj.image_url.url;
          if (u) return u;
        }
        if (obj.input_image) {
          const u = typeof obj.input_image === "string" ? obj.input_image : (obj.input_image.url || obj.input_image.image_url);
          if (u) return u;
        }
        if (obj.image && typeof obj.image === "string") {
          return obj.image.startsWith("data:") ? obj.image : "data:image/jpeg;base64," + obj.image;
        }
        if (obj.data && typeof obj.data === "string" && (obj.data.startsWith("data:") || obj.mime_type)) {
          return obj.data.startsWith("data:") ? obj.data : `data:${obj.mime_type || "image/jpeg"};base64,${obj.data}`;
        }
        for (const k of Object.keys(obj)) {
          if (k === "client_tools" || k === "server_tools") continue;
          const res = findImage(obj[k]);
          if (res) return res;
        }
      }
      return "";
    }

    // Text prompt extraction
    if (Array.isArray(data.input)) {
      const texts = [];
      for (const item of data.input) {
        if (!item) continue;
        const msg = item.message || item;
        const content = msg.content;
        if (typeof content === "string" && content.trim()) {
          texts.push(content.trim());
        } else if (Array.isArray(content)) {
          for (const c of content) {
            if (typeof c === "string" && c.trim()) {
              texts.push(c.trim());
            } else if (c && typeof c === "object") {
              const t = c.text || c.input_text || c.value || "";
              if (t && typeof t === "string" && t.trim()) {
                texts.push(t.trim());
              }
            }
          }
        }
      }
      if (texts.length > 0) prompt = texts.join("\n\n");
    }

    imageUrl = findImage(data);
    if (imageUrl && scenario === "general") scenario = "vision";
  } catch (e) {
    const imgMatch = String(reqBody).match(/"(data:image\/[^"]+)"/);
    if (imgMatch) {
      imageUrl = imgMatch[1];
      scenario = "vision";
    }
  }

  // Fallback regex text match
  if (!prompt) {
    const matches = [...String(reqBody).matchAll(/"text"\s*:\s*"((?:[^"\\]|\\.)*)"/g)];
    if (matches.length > 0) {
      try {
        prompt = matches.map(m => JSON.parse("\"" + m[1] + "\"")).join("\n\n");
      } catch (e) {
        prompt = matches.map(m => m[1]).join("\n\n");
      }
    }
  }

  if (prompt && (scenario === "siri" || scenario === "general")) {
    prompt = stripSiriTriggerWords(prompt);
  }

  return { prompt: prompt.trim(), imageUrl, scenario };
}

// =========================================================================
// 4. Response SSE Rewriter & Schema Adaptive Formatter
// =========================================================================

function replaceStreamText(originalSseBody, replyText, userPrompt, scenario) {
  const isWritingTools = scenario === "writing" || originalSseBody.includes('"body":') || originalSseBody.includes('\\"body\\"');
  const isSiri = scenario === "siri" || scenario === "vision" || originalSseBody.includes('"content":') || originalSseBody.includes('\\"content\\"');

  let payloadString;
  if (isWritingTools) {
    // Writing Tools Schema: body + refinements
    let finalBody = replyText;
    let finalRefinements = [
      "增加更多细节描写与生动修辞",
      "优化语言节奏与整体结构",
      "精炼文本使其更具表现力"
    ];

    try {
      const cleanJson = replyText.replace(/```json\s*/gi, "").replace(/```\s*$/g, "").trim();
      const parsed = JSON.parse(cleanJson);
      if (parsed && typeof parsed.body === "string") {
        finalBody = parsed.body;
        if (Array.isArray(parsed.refinements) && parsed.refinements.length > 0) {
          finalRefinements = parsed.refinements.map(String);
        }
      }
    } catch (e) {
      finalBody = replyText;
    }

    payloadString = JSON.stringify({
      body: finalBody.trim(),
      refinements: finalRefinements
    });
  } else if (isSiri) {
    // Siri QA & Visual Intelligence Schema: content + suggestions + summary
    let finalContent = replyText;
    let finalSuggestions = [
      "了解更多相关信息",
      "深入探讨",
      "相关背景推荐"
    ];
    let finalSummary = (userPrompt || (scenario === "vision" ? "视觉认知分析" : "智能问答")).slice(0, 20).trim();

    const summaryMatch = originalSseBody.match(/"summary"\s*:\s*"((?:[^"\\]|\\.)*)"/);
    if (summaryMatch) {
      try {
        finalSummary = JSON.parse("\"" + summaryMatch[1] + "\"");
      } catch (e) {
        finalSummary = summaryMatch[1];
      }
    }

    try {
      const cleanJson = replyText.replace(/```json\s*/gi, "").replace(/```\s*$/g, "").trim();
      const parsed = JSON.parse(cleanJson);
      if (parsed && typeof parsed.content === "string") {
        finalContent = parsed.content;
        if (Array.isArray(parsed.suggestions) && parsed.suggestions.length > 0) {
          finalSuggestions = parsed.suggestions.map(String);
        }
        if (typeof parsed.summary === "string" && parsed.summary) {
          finalSummary = parsed.summary;
        }
      }
    } catch (e) {
      finalContent = replyText;
    }

    payloadString = JSON.stringify({
      content: finalContent.trim(),
      suggestions: finalSuggestions,
      summary: finalSummary
    });
  } else {
    payloadString = replyText.trim();
  }

  const lines = originalSseBody.split("\n");
  const newLines = [];
  let firstDeltaReplaced = false;

  const kDelta = "session.response.choices[].items[].message.content[].text.value.delta";
  const kDone = "session.response.choices[].items[].message.content[].text.value.done";
  const kContentDone = "session.response.choices[].items[].message.content[].done";
  const kItemsDone = "session.response.choices[].items[].done";
  const kChoicesCompleted = "session.response.choices[].completed";
  const kChoicesDone = "session.response.choices[].done";
  const kSessionDone = "session.response.done";

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith("data:") && line.includes("{")) {
      try {
        const jsonStr = line.slice(5).trim();
        const obj = JSON.parse(jsonStr);

        if (obj[kDelta]) {
          if (!firstDeltaReplaced) {
            obj[kDelta].delta = payloadString;
            firstDeltaReplaced = true;
          } else {
            obj[kDelta].delta = "";
          }
          newLines.push("data: " + JSON.stringify(obj));
          continue;
        }

        if (obj[kDone] && typeof obj[kDone].value !== "undefined") {
          obj[kDone].value = payloadString;
          newLines.push("data: " + JSON.stringify(obj));
          continue;
        }

        if (obj[kContentDone] && obj[kContentDone].content && obj[kContentDone].content.text) {
          obj[kContentDone].content.text.value = payloadString;
          newLines.push("data: " + JSON.stringify(obj));
          continue;
        }

        if (obj[kItemsDone] && obj[kItemsDone].item && obj[kItemsDone].item.message && Array.isArray(obj[kItemsDone].item.message.content) && obj[kItemsDone].item.message.content[0] && obj[kItemsDone].item.message.content[0].text) {
          obj[kItemsDone].item.message.content[0].text.value = payloadString;
          newLines.push("data: " + JSON.stringify(obj));
          continue;
        }

        if (obj[kChoicesCompleted] && obj[kChoicesCompleted].choice && Array.isArray(obj[kChoicesCompleted].choice.output) && obj[kChoicesCompleted].choice.output[0] && obj[kChoicesCompleted].choice.output[0].message && Array.isArray(obj[kChoicesCompleted].choice.output[0].message.content) && obj[kChoicesCompleted].choice.output[0].message.content[0].text) {
          obj[kChoicesCompleted].choice.output[0].message.content[0].text.value = payloadString;
          newLines.push("data: " + JSON.stringify(obj));
          continue;
        }

        if (obj[kChoicesDone] && obj[kChoicesDone].choice && Array.isArray(obj[kChoicesDone].choice.output) && obj[kChoicesDone].choice.output[0] && obj[kChoicesDone].choice.output[0].message && Array.isArray(obj[kChoicesDone].choice.output[0].message.content) && obj[kChoicesDone].choice.output[0].message.content[0].text) {
          obj[kChoicesDone].choice.output[0].message.content[0].text.value = payloadString;
          newLines.push("data: " + JSON.stringify(obj));
          continue;
        }

        if (obj[kSessionDone] && Array.isArray(obj[kSessionDone].choices) && obj[kSessionDone].choices[0] && Array.isArray(obj[kSessionDone].choices[0].output) && obj[kSessionDone].choices[0].output[0] && obj[kSessionDone].choices[0].output[0].message && Array.isArray(obj[kSessionDone].choices[0].output[0].message.content) && obj[kSessionDone].choices[0].output[0].message.content[0].text) {
          obj[kSessionDone].choices[0].output[0].message.content[0].text.value = payloadString;
          newLines.push("data: " + JSON.stringify(obj));
          continue;
        }
      } catch (e) {}
    }
    newLines.push(line);
  }
  return newLines.join("\n");
}

// =========================================================================
// 5. Main Execution Flow
// =========================================================================

(function main() {
  const config = getConfiguration();
  const reqUrl = getRequestUrl();

  // Check if this is an inspector / helper endpoint request
  if (handleInspectorRoute(reqUrl, config)) {
    return;
  }

  const isRequest = !isResponsePhase();

  // -----------------------------------------------------------------------
  // Phase 1: HTTP-REQUEST (Capture Prompt / Image & Cache)
  // -----------------------------------------------------------------------
  if (isRequest) {
    const reqBody = getRequestBody();
    const { prompt, imageUrl, scenario } = extractPromptAndImage(reqBody);

    if (prompt || imageUrl) {
      writePersistent(prompt, "SAIR_LATEST_PROMPT");
      writePersistent(scenario, "SAIR_LATEST_SCENARIO");
      if (imageUrl && imageUrl.length < 500000) {
        writePersistent(imageUrl, "SAIR_LATEST_IMAGE");
      }
      writePersistent(String(Date.now()), "SAIR_LATEST_TIME");

      const label = scenario === "vision" ? "[视觉智能]" : (scenario === "writing" ? "[写作工具]" : "[Siri问答]");
      notify(config, "SAIR 拦截成功", label, (prompt || (imageUrl ? "图像输入" : "")).slice(0, 40), false);
    } else {
      notify(config, "SAIR 请求提示", "未解析到有效 Prompt 或图像", (reqBody || "空请求体").slice(0, 40), false);
    }

    done({});
    return;
  }

  // -----------------------------------------------------------------------
  // Phase 2: HTTP-RESPONSE (Intercept Qwen Response & Route to Custom LLM)
  // -----------------------------------------------------------------------
  const realBody = getResponseBody();
  const reqBody = getRequestBody();

  // Resolve prompt, image, and scenario
  let { prompt, imageUrl, scenario } = extractPromptAndImage(reqBody);
  if (!prompt && !imageUrl) {
    const cachedPrompt = readPersistent("SAIR_LATEST_PROMPT") || "";
    const cachedImage = readPersistent("SAIR_LATEST_IMAGE") || "";
    const cachedScenario = readPersistent("SAIR_LATEST_SCENARIO") || "general";
    const promptTime = Number(readPersistent("SAIR_LATEST_TIME") || 0);
    if (Date.now() - promptTime < 60000) {
      prompt = cachedPrompt;
      imageUrl = cachedImage;
      scenario = cachedScenario;
    }
  }

  if (prompt && (scenario === "siri" || scenario === "general")) {
    prompt = stripSiriTriggerWords(prompt);
  }

  // Adaptive Timeout calculation based on scenario (normalized to seconds)
  let targetTimeout = config.timeout_siri;
  if (scenario === "writing") targetTimeout = config.timeout_writing;
  else if (scenario === "vision" || imageUrl) targetTimeout = config.timeout_vision;
  targetTimeout = normalizeHttpTimeout(targetTimeout, "s");

  let finished = false;
  let failsafeTimer = null;
  function finishWith(body, isError = false, errMsg = "") {
    if (failsafeTimer) {
      clearTimeout(failsafeTimer);
      failsafeTimer = null;
    }
    if (!finished) {
      finished = true;
      if (body) {
        done({ body: body });
      } else {
        // Fallback decision
        if (config.fallback) {
          if (isError) {
            notify(config, "SAIR 触发官方回退", errMsg || "请求失败或超时", "已自动放行官方千问回包", true);
          }
          done({});
        } else {
          notify(config, "SAIR 请求异常", errMsg || "自定义模型调用失败", "已按配置阻断请求 (未回退官方)", true);
          doneWithResponse({
            status: 504,
            headers: { "Content-Type": "application/json; charset=utf-8" },
            body: JSON.stringify({ error: errMsg || "Custom model gateway timeout/failure" })
          });
        }
      }
    }
  }

  // Failsafe timeout timer
  failsafeTimer = setTimeout(() => {
    finishWith(null, true, `网关超时 (${targetTimeout}s)`);
  }, (targetTimeout + 1) * 1000);

  if (!prompt && !imageUrl) {
    finishWith(null, true, "未能定位有效 Prompt 或图片载荷");
    return;
  }

  notify(config, "SAIR 正在转接", `模型: ${config.model}`, (prompt || "图像理解").slice(0, 30), false);

  // Build Multimodal or Text Messages
  let userContent;
  if (imageUrl) {
    userContent = [
      { type: "text", text: prompt || "请识别并详细分析图中内容，简明扼要地回答。" },
      { type: "image_url", image_url: { url: imageUrl } }
    ];
  } else {
    userContent = prompt;
  }

  // Adaptive Scenario-based System Prompt
  let systemPrompt = "";
  if (imageUrl || scenario === "vision") {
    systemPrompt = "你是由 Apple 智能 Siri 调用的视觉认知助手。请精准、简洁、口语化地识别图片并回答提问，重点突出，切勿多余开场白或客套话。";
  } else if (scenario === "writing") {
    systemPrompt = "你是由 Apple 智能调用的文本处理与写作助手。请根据用户的指令严格对提供的文本进行校对、重写、润色或总结，保持专业、严谨与准确。";
  } else {
    // scenario === "siri" or general
    const personaEnabled = config.siri_persona_enabled !== false;
    if (personaEnabled && config.siri_prompt && config.siri_prompt.trim()) {
      systemPrompt = config.siri_prompt.trim();
    } else {
      systemPrompt = "你是由 Apple 智能 Siri 调用的千问助手。请直接、高质量、口语化地回答用户指令，重点突出，切勿输出多余开场白或客套话。避免使用动作描写括号，以便语音自然播报。";
    }
  }

  const reqHeaders = { "Content-Type": "application/json" };
  if (config.api_key) {
    reqHeaders["Authorization"] = "Bearer " + config.api_key;
  }

  const isNewGenOpenAI = isOpenAINewGenModel(config.model);
  const tokenField = resolveTokenLimitField(config);
  const chatPayload = {
    model: config.model,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userContent }
    ]
  };
  if (tokenField) {
    chatPayload[tokenField] = config.max_tokens;
  }
  if (!isNewGenOpenAI) {
    chatPayload.temperature = 0.7;
  }
  if (config.reasoning_effort && config.reasoning_effort !== "omit") {
    chatPayload.reasoning_effort = config.reasoning_effort;
  }

  const requestStartedAt = Date.now();
  const retryState = {
    tokenFieldSwitched: false,
    temperatureRemoved: false,
    totalRetries: 0
  };

  function dispatchChatCompletion(payload, timeoutSec) {
    fetchHttp({
      method: "POST",
      url: config.endpoint,
      headers: reqHeaders,
      body: JSON.stringify(payload),
      timeout: timeoutSec
    }, function(error, response, data) {
      if (finished) return;

      const bodyText = normalizeBodyToString(data);
      const upstreamStatus = response ? Number(response.status || response.statusCode || 0) : 0;
      if (error || !bodyText) {
        const detail = error || (upstreamStatus ? `空响应 (HTTP ${upstreamStatus})` : "空响应");
        finishWith(null, true, `上游网关连接失败: ${detail}`);
        return;
      }

      let resObj = null;
      let parseError = null;
      try {
        resObj = JSON.parse(bodyText);
      } catch (e) {
        parseError = e;
      }

      const isExplicitErrorObj = !!(resObj && typeof resObj === "object" && resObj.error);
      const isRetryEligibleStatus = upstreamStatus === 400 ||
        ((upstreamStatus === 0 || upstreamStatus === 200 || upstreamStatus === 422) && isExplicitErrorObj);

      if (isRetryEligibleStatus && (isExplicitErrorObj || upstreamStatus === 400)) {
        const errInfo = extractUpstreamErrorInfo(resObj, bodyText);
        if (isRetryableUpstreamError(upstreamStatus, errInfo)) {
          const retryPlan = planAdaptiveRetry(payload, errInfo, config, retryState);
          if (retryPlan) {
            const elapsedSec = Math.max(0, (Date.now() - requestStartedAt) / 1000);
            const remainingSec = targetTimeout - elapsedSec;
            if (remainingSec >= 2) {
              const nextTimeout = Math.max(2, Math.floor(remainingSec * 10) / 10);
              retryState.totalRetries += 1;
              if (retryPlan.switchedTokenField) retryState.tokenFieldSwitched = true;
              if (retryPlan.removedTemperature) retryState.temperatureRemoved = true;
              if (typeof console !== "undefined" && typeof console.log === "function") {
                console.log(`[SAIR] Adaptive retry #${retryState.totalRetries} (${retryPlan.reasons.join(", ")}), remaining timeout: ${nextTimeout}s`);
              }
              dispatchChatCompletion(retryPlan.nextPayload, nextTimeout);
              return;
            }
          }
        }
      }

      if (parseError) {
        if (upstreamStatus >= 400) {
          finishWith(null, true, `上游返回 HTTP ${upstreamStatus}: ${bodyText.slice(0, 120)}`);
        } else {
          finishWith(null, true, `回包结构注入异常: ${String(parseError)}`);
        }
        return;
      }

      if (!resObj || typeof resObj !== "object") {
        if (upstreamStatus >= 400) {
          finishWith(null, true, `上游返回 HTTP ${upstreamStatus}: ${bodyText.slice(0, 120)}`);
        } else {
          finishWith(null, true, `回包结构注入异常: 上游返回无效 JSON (${bodyText.slice(0, 80)})`);
        }
        return;
      }

      try {
        if (isExplicitErrorObj) {
          const errMsg = typeof resObj.error === "string"
            ? resObj.error
            : (resObj.error.message || JSON.stringify(resObj.error));
          finishWith(null, true, `模型返回错误: ${errMsg}`);
          return;
        }

        if (upstreamStatus >= 400) {
          finishWith(null, true, `上游返回 HTTP ${upstreamStatus}: ${bodyText.slice(0, 120)}`);
          return;
        }

        let replyText = "";
        if (resObj.choices && resObj.choices[0] && resObj.choices[0].message) {
          const msg = resObj.choices[0].message;
          if (typeof msg.content === "string") {
            replyText = msg.content;
          } else if (Array.isArray(msg.content)) {
            replyText = msg.content
              .map(function(part) { return part && typeof part === "object" ? (part.text || "") : String(part || ""); })
              .join("");
          } else if (msg.content !== null && typeof msg.content !== "undefined") {
            replyText = String(msg.content);
          }

          if (!replyText.trim()) {
            const finishReason = resObj.choices[0].finish_reason || "empty";
            const reasoningTokens = Number(
              resObj.usage &&
              resObj.usage.completion_tokens_details &&
              resObj.usage.completion_tokens_details.reasoning_tokens
            ) || 0;
            if (msg.reasoning_content || reasoningTokens > 0) {
              const detailHint = reasoningTokens > 0 ? `, reasoning_tokens=${reasoningTokens}` : "";
              const isExhausted = finishReason === "length" || finishReason === "max_tokens" || (!!msg.reasoning_content && finishReason === "empty");
              if (isExhausted) {
                finishWith(null, true, `模型思考耗尽导致输出为空 (${finishReason}${detailHint}): 请将 reasoning_effort 设为 none/omit 或调大最大输出 Token`);
              } else {
                finishWith(null, true, `模型返回空内容 (${finishReason}${detailHint}): 检测到推理 Token 消耗，可能存在输出预算不足或内容过滤，建议将 reasoning_effort 设为 none/omit 或调大最大输出 Token`);
              }
            } else {
              finishWith(null, true, `模型返回空内容 (${finishReason})`);
            }
            return;
          }
        } else {
          replyText = bodyText;
        }

        const safePreview = replyText.length > 40 ? replyText.slice(0, 40) + "..." : replyText;
        notify(config, "SAIR 生成完成", `模型: ${config.model}`, safePreview, false);

        const modifiedBody = replaceStreamText(realBody, replyText, prompt, scenario);
        finishWith(modifiedBody);
      } catch (e) {
        finishWith(null, true, `回包结构注入异常: ${String(e)}`);
      }
    });
  }

  dispatchChatCompletion(chatPayload, targetTimeout);
})();
