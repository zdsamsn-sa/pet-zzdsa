// POST /api/inquiry — Cloudflare Pages Function.
//
// Receives a website inquiry as JSON and forwards it to the site owner's
// WhatsApp through the Meta WhatsApp Cloud API, as one approved utility
// template message whose single body parameter carries the full inquiry text.
//
// Credentials come ONLY from Cloudflare environment variables — never from
// code, the repo, or the page source:
//   WHATSAPP_TOKEN            permanent system-user access token
//   WHATSAPP_PHONE_NUMBER_ID  the sending number's phone number ID
//   WHATSAPP_TEMPLATE_NAME    the approved utility template to send
// The recipient is the owner's own WhatsApp number, fixed below.
// Nothing about the customer is logged or stored anywhere.

const RECIPIENT = "14808185845"; // owner's WhatsApp, digits only (wa.me form)
const GRAPH_URL = "https://graph.facebook.com/v23.0/";
const META_TIMEOUT_MS = 10000;

const LIMITS = {
  name: 100,
  email: 254,
  company: 200,
  type: 100,
  product: 200,
  market: 100,
  quantity: 100,
  message: 2000,
};

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

function fail(reason, status) {
  return json({ ok: false, reason: reason }, status);
}

// Trim, cap length, and strip control characters. Returns "" for non-strings.
function clean(value, max) {
  if (typeof value !== "string") return "";
  return value.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max);
}

function looksLikeEmail(value) {
  // Deliberately light: local@domain.tld shape, no spaces.
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

// Compose the full inquiry as one template-parameter-safe line: WhatsApp
// template parameters may not contain newlines, tabs, or long space runs.
function inquiryText(f) {
  const lines = ["New website inquiry"];
  lines.push("Name: " + f.name);
  lines.push("Email: " + f.email);
  if (f.company) lines.push("Company: " + f.company);
  if (f.type) lines.push("Type: " + f.type);
  if (f.product) lines.push("Product: " + f.product);
  if (f.quantity) lines.push("Quantity: " + f.quantity);
  if (f.market) lines.push("Market: " + f.market);
  if (f.message) lines.push("Message: " + f.message);
  return lines.join("\n").replace(/\s*\n\s*/g, " · ").replace(/ {2,}/g, " ").trim().slice(0, 1024);
}

export async function onRequestPost(context) {
  const env = context.env || {};
  const token = env.WHATSAPP_TOKEN;
  const phoneNumberId = env.WHATSAPP_PHONE_NUMBER_ID;
  const templateName = env.WHATSAPP_TEMPLATE_NAME;
  if (!token || !phoneNumberId || !templateName) {
    return fail("not_configured", 500);
  }

  let data;
  try {
    data = await context.request.json();
  } catch (e) {
    return fail("bad_request", 400);
  }
  if (!data || typeof data !== "object") {
    return fail("bad_request", 400);
  }

  const fields = {
    name: clean(data.name, LIMITS.name),
    email: clean(data.email, LIMITS.email),
    company: clean(data.company, LIMITS.company),
    type: clean(data.type, LIMITS.type),
    product: clean(data.product, LIMITS.product),
    market: clean(data.market, LIMITS.market),
    quantity: clean(data.quantity, LIMITS.quantity),
    message: clean(data.message, LIMITS.message),
  };
  if (!fields.name || !fields.email || !looksLikeEmail(fields.email)) {
    return fail("invalid_fields", 400);
  }

  const payload = {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to: RECIPIENT,
    type: "template",
    template: {
      name: templateName,
      language: { code: "en_US" },
      components: [
        {
          type: "body",
          parameters: [{ type: "text", text: inquiryText(fields) }],
        },
      ],
    },
  };

  const controller = new AbortController();
  const timer = setTimeout(function () { controller.abort(); }, META_TIMEOUT_MS);
  let res;
  try {
    res = await fetch(GRAPH_URL + phoneNumberId + "/messages", {
      method: "POST",
      headers: {
        "Authorization": "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
  } catch (e) {
    clearTimeout(timer);
    // Network failure or our own 10s abort — never echo upstream details.
    return fail(e && e.name === "AbortError" ? "timeout" : "upstream_error", 502);
  }
  clearTimeout(timer);

  if (!res || !res.ok) {
    // Meta's raw error body stays server-side; the browser gets a reason code.
    return fail("upstream_error", 502);
  }
  return json({ ok: true }, 200);
}

// POST only: every other method is refused.
export async function onRequest(context) {
  if (context.request.method !== "POST") {
    return fail("method_not_allowed", 405);
  }
  return onRequestPost(context);
}
