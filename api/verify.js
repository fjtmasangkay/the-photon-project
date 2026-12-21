// Vercel Serverless Function: /api/verify
// Validates Guest Beta Invitation Codes, Developer Credentials, Vercel Blob Uploads, and Authenticated Beta Feedback.

const crypto = require("crypto");

// [VERCEL BLOB] Allowed feedback attachment extensions -> MIME types
const FEEDBACK_EXT_MIME = {
  jpg: ["image/jpeg"],
  jpeg: ["image/jpeg"],
  png: ["image/png"],
  heif: ["image/heif", "image/heic", "application/octet-stream"],
  heic: ["image/heic", "image/heif", "application/octet-stream"],
  hevc: ["video/hevc", "video/h265", "video/mp4", "application/octet-stream"],
  mp4: ["video/mp4"],
  html: ["text/html"],
  htm: ["text/html"]
};

// [VERCEL BLOB] Helpers for formatting sizes and validating Blob URLs
function formatBytes(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return n + " B";
  if (n < 1024 * 1024) return (n / 1024).toFixed(1) + " KB";
  return (n / (1024 * 1024)).toFixed(2) + " MB";
}

function isValidBlobUrl(urlStr) {
  try {
    const u = new URL(String(urlStr || ""));
    return u.protocol === "https:" && u.hostname.endsWith(".blob.vercel-storage.com");
  } catch (e) {
    return false;
  }
}

function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getSigningSecret() {
  return (
    process.env.SESSION_SECRET ||
    process.env.DEV_PASSWORD ||
    process.env.BETA_INVITE_CODE ||
    "photon-project-default-secret"
  );
}

function createSessionToken(payloadObj) {
  const data = Buffer.from(JSON.stringify(payloadObj)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(data)
    .digest("base64url");
  return data + "." + sig;
}

function verifySessionToken(token) {
  if (typeof token !== "string" || token.indexOf(".") === -1) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const data = parts[0];
  const sig = parts[1];
  const expectedSig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(data)
    .digest("base64url");
  if (!safeEqual(sig, expectedSig)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(data, "base64url").toString("utf8"));
    if (!parsed || typeof parsed.exp !== "number" || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch (e) {
    return null;
  }
}

async function sendEmailAlert(notifyEmail, originHeader, subject, htmlBody, fallbackFields) {
  if (!notifyEmail) {
    return { sent: false, reason: "NOTIFY_EMAIL is not configured." };
  }

  const resendApiKey = (process.env.RESEND_API_KEY || "").trim();

  // Primary: Resend API
  if (resendApiKey) {
    try {
      const resp = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Authorization": "Bearer " + resendApiKey,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          from: "The Photon Project <onboarding@resend.dev>",
          to: [notifyEmail],
          subject: subject,
          html: htmlBody
        })
      });
      const resultText = await resp.text();
      if (!resp.ok) {
        console.error("Resend API error (" + resp.status + "):", resultText);
        return { sent: false, reason: "Resend error (" + resp.status + ")" };
      }
      console.log("Resend notification sent:", resultText);
      return { sent: true };
    } catch (err) {
      console.error("Resend fetch exception:", err);
      return { sent: false, reason: "Resend network error" };
    }
  }

  // Fallback: FormSubmit AJAX (requires one-time email activation)
  const payload = Object.assign({
    _subject: subject,
    _template: "table"
  }, fallbackFields);

  try {
    const resp = await fetch("https://formsubmit.co/ajax/" + encodeURIComponent(notifyEmail), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json",
        "User-Agent": "Mozilla/5.0 (compatible; PhotonProjectBot/1.0)",
        "Origin": originHeader,
        "Referer": originHeader + "/"
      },
      body: JSON.stringify(payload)
    });
    const resultText = await resp.text();
    console.log("FormSubmit response (" + resp.status + "):", resultText);
    return { sent: resp.ok, reason: resp.ok ? undefined : "FormSubmit error (" + resp.status + ")" };
  } catch (err) {
    console.error("FormSubmit notification error:", err);
    return { sent: false, reason: "FormSubmit network error" };
  }
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ ok: false, message: "Method Not Allowed" });
  }

  let body = req.body;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch (e) {
      return res.status(400).json({ ok: false, message: "Invalid JSON payload." });
    }
  }
  body = body || {};

  // [VERCEL BLOB] 0. Client Upload Handshake & Completion Webhook
  if (body.type === "blob.generate-client-token" || body.type === "blob.upload-completed") {
    try {
      const { handleUpload } = await import("@vercel/blob/client");
      const jsonResponse = await handleUpload({
        body: body,
        request: req,
        onBeforeGenerateToken: async function(pathname, clientPayload) {
          let parsedPayload = {};
          try {
            parsedPayload = clientPayload ? JSON.parse(clientPayload) : {};
          } catch (e) {
            throw new Error("Invalid upload metadata.");
          }

          const tokenPayload = verifySessionToken(parsedPayload.token);
          if (!tokenPayload) {
            throw new Error("Session verification expired or invalid. Please re-verify before uploading.");
          }
          if (!String(pathname || "").startsWith("feedback/")) {
            throw new Error("Invalid upload path.");
          }

          const ext = (String(pathname).split(".").pop() || "").toLowerCase();
          const allowedMimes = FEEDBACK_EXT_MIME[ext];
          if (!allowedMimes) {
            throw new Error("Unsupported file type.");
          }

          return {
            allowedContentTypes: allowedMimes,
            maximumSizeInBytes: 50 * 1024 * 1024,
            addRandomSuffix: true,
            tokenPayload: JSON.stringify({
              senderName: tokenPayload.name || "Beta Tester",
              mode: tokenPayload.mode || "guest"
            })
          };
        },
        onUploadCompleted: async function({ blob }) {
          console.log("Feedback attachment uploaded to Vercel Blob:", blob && blob.url);
        }
      });

      return res.status(200).json(jsonResponse);
    } catch (err) {
      return res.status(400).json({
        ok: false,
        error: err.message || "Blob upload authorization failed.",
        message: err.message || "Blob upload authorization failed."
      });
    }
  }

  const mode = body.mode;
  const expectedInviteCode = (process.env.BETA_INVITE_CODE || "").trim().toUpperCase();
  const expectedDevUser = (process.env.DEV_USERNAME || "").trim();
  const expectedDevPass = process.env.DEV_PASSWORD || "";
  const notifyEmail = (process.env.NOTIFY_EMAIL || "").trim();
  const originHeader = req.headers.origin || "https://the-photon-project.vercel.app";

  // 1. Developer Access Verification (No email notification)
  if (mode === "developer") {
    if (!expectedDevUser || !expectedDevPass) {
      return res.status(500).json({
        ok: false,
        message: "Server credentials are not configured in Vercel Environment Variables."
      });
    }

    const username = String(body.username || "").trim();
    const password = String(body.password || "");

    if (safeEqual(username, expectedDevUser) && safeEqual(password, expectedDevPass)) {
      const token = createSessionToken({
        mode: "developer",
        name: "DEVELOPER (" + username + ")",
        exp: Date.now() + 12 * 60 * 60 * 1000
      });
      return res.status(200).json({ ok: true, mode: "developer", token: token });
    }

    return res.status(401).json({ ok: false, message: "Invalid username or password." });
  }

  // 2. Guest Beta Tester Verification + Automated Email Notification
  if (mode === "guest") {
    if (!expectedInviteCode) {
      return res.status(500).json({
        ok: false,
        message: "Invitation code is not configured in Vercel Environment Variables."
      });
    }

    const fullName = String(body.fullName || "").trim().toUpperCase();
    const email = String(body.email || "").trim();
    const inviteCode = String(body.inviteCode || "").trim().toUpperCase();

    if (!fullName || fullName.length < 2) {
      return res.status(400).json({ ok: false, message: "Please enter your full name." });
    }
    if (!email || email.indexOf("@") === -1 || email.indexOf(".") === -1) {
      return res.status(400).json({ ok: false, message: "Please enter a valid email address." });
    }
    if (!safeEqual(inviteCode, expectedInviteCode)) {
      return res.status(401).json({
        ok: false,
        message: "Invalid invitation code. Please check your beta invite and try again."
      });
    }

    const reentryPayload = verifySessionToken(body.reentryToken);
    const isVerifiedReentry = Boolean(
      reentryPayload &&
      reentryPayload.type === "reentry" &&
      reentryPayload.email === email.toLowerCase()
    );

    if (!isVerifiedReentry) {
      const verifiedAt = new Date().toLocaleString("en-PH", { timeZone: "Asia/Manila" }) + " (PHT)";
      const subject = "The Photon Project — New Beta Tester Verified: " + fullName;
      const htmlBody =
        '<div style="font-family:Arial,sans-serif;max-width:520px;border:1px solid #cbd5e1;border-radius:10px;overflow:hidden;">' +
          '<div style="background:#7b1113;color:#ffffff;padding:14px 18px;font-weight:bold;font-size:16px;">' +
            "The Photon Project — Beta Access Alert" +
          "</div>" +
          '<div style="padding:16px 18px;color:#0f172a;font-size:14px;line-height:1.6;">' +
            "<p>A beta tester has verified their invitation code and accessed the workbench:</p>" +
            '<table style="width:100%;border-collapse:collapse;margin-top:10px;">' +
              '<tr><td style="padding:6px 8px;border:1px solid #e2e8f0;font-weight:bold;">Full Name</td><td style="padding:6px 8px;border:1px solid #e2e8f0;">' + escapeHtml(fullName) + "</td></tr>" +
              '<tr><td style="padding:6px 8px;border:1px solid #e2e8f0;font-weight:bold;">Email</td><td style="padding:6px 8px;border:1px solid #e2e8f0;">' + escapeHtml(email) + "</td></tr>" +
              '<tr><td style="padding:6px 8px;border:1px solid #e2e8f0;font-weight:bold;">Invite Code</td><td style="padding:6px 8px;border:1px solid #e2e8f0;">' + escapeHtml(inviteCode) + "</td></tr>" +
              '<tr><td style="padding:6px 8px;border:1px solid #e2e8f0;font-weight:bold;">Verified At</td><td style="padding:6px 8px;border:1px solid #e2e8f0;">' + escapeHtml(verifiedAt) + "</td></tr>" +
            "</table>" +
          "</div>" +
        "</div>";

      await sendEmailAlert(notifyEmail, originHeader, subject, htmlBody, {
        "Tester Full Name": fullName,
        "Tester Email": email,
        "Invitation Code": inviteCode,
        "Verified At": verifiedAt
      });
    }

    const token = createSessionToken({
      mode: "guest",
      name: fullName,
      exp: Date.now() + 12 * 60 * 60 * 1000
    });
    const reentryToken = createSessionToken({
      type: "reentry",
      email: email.toLowerCase(),
      exp: Date.now() + 12 * 60 * 60 * 1000
    });

    return res.status(200).json({ ok: true, mode: "guest", token: token, reentryToken: reentryToken });
  }
  
  // 3. Authenticated Beta Tester Feedback Submission -> Email Alert
  if (mode === "feedback") {
    const tokenPayload = verifySessionToken(body.token);
    if (!tokenPayload) {
      return res.status(401).json({
        ok: false,
        message: "Session verification expired or invalid. Please re-verify to send feedback."
      });
    }

    const category = String(body.category || "General").trim();
    const moduleName = String(body.module || "General / Workbench").trim();
    const message = String(body.message || "").trim();
    const senderName = String(body.senderName || tokenPayload.name || "ANONYMOUS TESTER").trim();
    const senderEmail = String(body.senderEmail || "Not provided").trim();
    const senderRole = String(body.senderRole || (tokenPayload.mode === "developer" ? "Developer" : "Beta Tester")).trim();

    if (!message) {
      return res.status(400).json({ ok: false, message: "Feedback message cannot be empty." });
    }
    if (!notifyEmail) {
      return res.status(500).json({
        ok: false,
        message: "Email service is not configured on the server."
      });
    }

    // [VERCEL BLOB] Validate & format attached Blob URLs
    const rawAttachments = Array.isArray(body.attachments) ? body.attachments : [];
    if (rawAttachments.length > 5) {
      return res.status(400).json({ ok: false, message: "Maximum of 5 attachments allowed." });
    }

    const validAttachments = rawAttachments
      .filter(function(att) { return att && isValidBlobUrl(att.url); })
      .map(function(att) {
        return {
          name: String(att.name || "attachment").slice(0, 180),
          size: Number(att.size) || 0,
          url: String(att.url)
        };
      });

    const attachmentsHtml = validAttachments.length > 0
      ? '<div style="margin-top:12px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:12px;">' +
          '<div style="font-size:12px;font-weight:bold;color:#475569;margin-bottom:6px;text-transform:uppercase;">Attachments (' + validAttachments.length + ")</div>" +
          '<ul style="margin:0;padding-left:18px;">' +
            validAttachments.map(function(att) {
              return '<li><a href="' + escapeHtml(att.url) + '" target="_blank" rel="noopener noreferrer">' +
                escapeHtml(att.name) + "</a> (" + escapeHtml(formatBytes(att.size)) + ")</li>";
            }).join("") +
          "</ul>" +
        "</div>"
      : "";

    const attachmentsSummary = validAttachments.length > 0
      ? validAttachments.map(function(att) { return att.name + " (" + formatBytes(att.size) + "): " + att.url; }).join("\n")
      : "None";

    const submittedAt = new Date().toLocaleString("en-PH", { timeZone: "Asia/Manila" }) + " (PHT)";
    const safeMsg = escapeHtml(message).replace(/\n/g, "<br>");
    const subject = "The Photon Project Feedback [" + category + "] — " + senderName;

    const htmlBody =
      '<div style="font-family:Arial,sans-serif;max-width:560px;border:1px solid #cbd5e1;border-radius:10px;overflow:hidden;">' +
        '<div style="background:#1b5e20;color:#ffffff;padding:14px 18px;font-weight:bold;font-size:16px;">' +
          "The Photon Project — Beta Tester Feedback" +
        "</div>" +
        '<div style="padding:16px 18px;color:#0f172a;font-size:14px;line-height:1.6;">' +
          '<table style="width:100%;border-collapse:collapse;margin-bottom:14px;">' +
            '<tr><td style="padding:6px 8px;border:1px solid #e2e8f0;font-weight:bold;">From</td><td style="padding:6px 8px;border:1px solid #e2e8f0;">' + escapeHtml(senderName) + " (" + escapeHtml(senderRole) + ")</td></tr>" +
            '<tr><td style="padding:6px 8px;border:1px solid #e2e8f0;font-weight:bold;">Email</td><td style="padding:6px 8px;border:1px solid #e2e8f0;">' + escapeHtml(senderEmail) + "</td></tr>" +
            '<tr><td style="padding:6px 8px;border:1px solid #e2e8f0;font-weight:bold;">Category</td><td style="padding:6px 8px;border:1px solid #e2e8f0;">' + escapeHtml(category) + "</td></tr>" +
            '<tr><td style="padding:6px 8px;border:1px solid #e2e8f0;font-weight:bold;">Module</td><td style="padding:6px 8px;border:1px solid #e2e8f0;">' + escapeHtml(moduleName) + "</td></tr>" +
            '<tr><td style="padding:6px 8px;border:1px solid #e2e8f0;font-weight:bold;">Submitted At</td><td style="padding:6px 8px;border:1px solid #e2e8f0;">' + escapeHtml(submittedAt) + "</td></tr>" +
          "</table>" +
          '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:12px;">' +
            '<div style="font-size:12px;font-weight:bold;color:#475569;margin-bottom:6px;text-transform:uppercase;">Feedback Message</div>' +
            "<div>" + safeMsg + "</div>" +
          "</div>" +
          attachmentsHtml +
        "</div>" +
      "</div>";

    const emailRes = await sendEmailAlert(notifyEmail, originHeader, subject, htmlBody, {
      "From": senderName + " (" + senderRole + ")",
      "Email": senderEmail,
      "Category": category,
      "Module": moduleName,
      "Submitted At": submittedAt,
      "Attachments": attachmentsSummary,
      "Feedback Message": message
    });
    
    if (!emailRes.sent) {
      return res.status(502).json({ ok: false, message: "Failed to deliver feedback email." });
    }

    return res.status(200).json({ ok: true, mode: "feedback" });
  }

  return res.status(400).json({ ok: false, message: "Invalid access mode." });
};
