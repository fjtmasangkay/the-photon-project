// Vercel Serverless Function: /api/verify
// Validates Guest Beta Invitation Codes and Developer Credentials using Vercel Environment Variables.

const crypto = require("crypto");

function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

async function notifyOwnerByEmail(notifyEmail, originHeader, details) {
  if (!notifyEmail) {
    console.warn("NOTIFY_EMAIL is not set; skipping email notification.");
    return;
  }

  const resendApiKey = (process.env.RESEND_API_KEY || "").trim();
  const subject = "The Photon Project — New Beta Tester Verified: " + details.fullName;

  // Primary: Resend API (Recommended for Vercel Serverless Functions)
  if (resendApiKey) {
    const htmlBody =
      '<div style="font-family:Arial,sans-serif;max-width:520px;border:1px solid #cbd5e1;border-radius:10px;overflow:hidden;">' +
        '<div style="background:#7b1113;color:#ffffff;padding:14px 18px;font-weight:bold;font-size:16px;">' +
          "The Photon Project — Beta Access Alert" +
        "</div>" +
        '<div style="padding:16px 18px;color:#0f172a;font-size:14px;line-height:1.6;">' +
          "<p>A beta tester has verified their invitation code and accessed the workbench:</p>" +
          '<table style="width:100%;border-collapse:collapse;margin-top:10px;">' +
            '<tr><td style="padding:6px 8px;border:1px solid #e2e8f0;font-weight:bold;">Full Name</td><td style="padding:6px 8px;border:1px solid #e2e8f0;">' + details.fullName + "</td></tr>" +
            '<tr><td style="padding:6px 8px;border:1px solid #e2e8f0;font-weight:bold;">Email</td><td style="padding:6px 8px;border:1px solid #e2e8f0;">' + details.email + "</td></tr>" +
            '<tr><td style="padding:6px 8px;border:1px solid #e2e8f0;font-weight:bold;">Affiliation</td><td style="padding:6px 8px;border:1px solid #e2e8f0;">' + details.affiliation + "</td></tr>" +
            '<tr><td style="padding:6px 8px;border:1px solid #e2e8f0;font-weight:bold;">Role</td><td style="padding:6px 8px;border:1px solid #e2e8f0;">' + details.role + "</td></tr>" +
            '<tr><td style="padding:6px 8px;border:1px solid #e2e8f0;font-weight:bold;">Invite Code</td><td style="padding:6px 8px;border:1px solid #e2e8f0;">' + details.inviteCode + "</td></tr>" +
            '<tr><td style="padding:6px 8px;border:1px solid #e2e8f0;font-weight:bold;">Verified At</td><td style="padding:6px 8px;border:1px solid #e2e8f0;">' + details.verifiedAt + "</td></tr>" +
          "</table>" +
        "</div>" +
      "</div>";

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
      } else {
        console.log("Resend notification sent:", resultText);
      }
      return;
    } catch (err) {
      console.error("Resend fetch exception:", err);
      return;
    }
  }

  // Fallback: FormSubmit AJAX (requires one-time activation in Gmail)
  const payload = {
    _subject: subject,
    _template: "table",
    "Tester Full Name": details.fullName,
    "Tester Email": details.email,
    "Institution / Affiliation": details.affiliation,
    "Role": details.role,
    "Invitation Code": details.inviteCode,
    "Verified At": details.verifiedAt
  };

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
  } catch (err) {
    console.error("FormSubmit notification error:", err);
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

  const mode = body.mode;
  const expectedInviteCode = (process.env.BETA_INVITE_CODE || "").trim().toUpperCase();
  const expectedDevUser = (process.env.DEV_USERNAME || "").trim();
  const expectedDevPass = process.env.DEV_PASSWORD || "";
  const notifyEmail = (process.env.NOTIFY_EMAIL || "").trim();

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
      return res.status(200).json({ ok: true, mode: "developer" });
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
    const affiliation = String(body.affiliation || "").trim();
    const role = String(body.role || "Student").trim();
    const inviteCode = String(body.inviteCode || "").trim().toUpperCase();

    if (!fullName || fullName.length < 2 || /[a-z]/.test(fullName)) {
      return res.status(400).json({ ok: false, message: "Please enter your full name in ALL CAPS." });
    }
    if (!email || email.indexOf("@") === -1 || email.indexOf(".") === -1) {
      return res.status(400).json({ ok: false, message: "Please enter a valid email address." });
    }
    if (!affiliation) {
      return res.status(400).json({ ok: false, message: "Please enter your institution or affiliation." });
    }
    if (!safeEqual(inviteCode, expectedInviteCode)) {
      return res.status(401).json({
        ok: false,
        message: "Invalid invitation code. Please check your beta invite and try again."
      });
    }

    const verifiedAt = new Date().toLocaleString("en-PH", { timeZone: "Asia/Manila" }) + " (PHT)";
    const originHeader = req.headers.origin || "https://the-photon-project.vercel.app";

    await notifyOwnerByEmail(notifyEmail, originHeader, {
      fullName: fullName,
      email: email,
      affiliation: affiliation,
      role: role,
      inviteCode: inviteCode,
      verifiedAt: verifiedAt
    });

    return res.status(200).json({ ok: true, mode: "guest" });
  }

  // 3. Beta Tester Feedback Submission -> Email Alert via Resend
  if (mode === "feedback") {
    const category = String(body.category || "General").trim();
    const moduleName = String(body.module || "General / Workbench").trim();
    const message = String(body.message || "").trim();
    const senderName = String(body.senderName || "ANONYMOUS TESTER").trim();
    const senderEmail = String(body.senderEmail || "Not provided").trim();
    const senderAffiliation = String(body.senderAffiliation || "Not provided").trim();
    const senderRole = String(body.senderRole || "Tester").trim();

    if (!message) {
      return res.status(400).json({ ok: false, message: "Feedback message cannot be empty." });
    }

    const resendApiKey = (process.env.RESEND_API_KEY || "").trim();
    if (!notifyEmail || !resendApiKey) {
      return res.status(500).json({
        ok: false,
        message: "Email service is not configured on the server."
      });
    }

    const submittedAt = new Date().toLocaleString("en-PH", { timeZone: "Asia/Manila" }) + " (PHT)";
    const safeMsg = message
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\n/g, "<br>");

    const htmlBody =
      '<div style="font-family:Arial,sans-serif;max-width:560px;border:1px solid #cbd5e1;border-radius:10px;overflow:hidden;">' +
        '<div style="background:#1b5e20;color:#ffffff;padding:14px 18px;font-weight:bold;font-size:16px;">' +
          "The Photon Project — Beta Tester Feedback" +
        "</div>" +
        '<div style="padding:16px 18px;color:#0f172a;font-size:14px;line-height:1.6;">' +
          '<table style="width:100%;border-collapse:collapse;margin-bottom:14px;">' +
            '<tr><td style="padding:6px 8px;border:1px solid #e2e8f0;font-weight:bold;">From</td><td style="padding:6px 8px;border:1px solid #e2e8f0;">' + senderName + " (" + senderRole + ")</td></tr>" +
            '<tr><td style="padding:6px 8px;border:1px solid #e2e8f0;font-weight:bold;">Email</td><td style="padding:6px 8px;border:1px solid #e2e8f0;">' + senderEmail + "</td></tr>" +
            '<tr><td style="padding:6px 8px;border:1px solid #e2e8f0;font-weight:bold;">Affiliation</td><td style="padding:6px 8px;border:1px solid #e2e8f0;">' + senderAffiliation + "</td></tr>" +
            '<tr><td style="padding:6px 8px;border:1px solid #e2e8f0;font-weight:bold;">Category</td><td style="padding:6px 8px;border:1px solid #e2e8f0;">' + category + "</td></tr>" +
            '<tr><td style="padding:6px 8px;border:1px solid #e2e8f0;font-weight:bold;">Module</td><td style="padding:6px 8px;border:1px solid #e2e8f0;">' + moduleName + "</td></tr>" +
            '<tr><td style="padding:6px 8px;border:1px solid #e2e8f0;font-weight:bold;">Submitted At</td><td style="padding:6px 8px;border:1px solid #e2e8f0;">' + submittedAt + "</td></tr>" +
          "</table>" +
          '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:12px;">' +
            '<div style="font-size:12px;font-weight:bold;color:#475569;margin-bottom:6px;TEXT-TRANSFORM:UPPERCASE;">Feedback Message</div>' +
            "<div>" + safeMsg + "</div>" +
          "</div>" +
        "</div>" +
      "</div>";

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
          subject: "The Photon Project Feedback [" + category + "] — " + senderName,
          html: htmlBody
        })
      });

      if (!resp.ok) {
        const errText = await resp.text();
        console.error("Feedback Resend error:", errText);
        return res.status(502).json({ ok: false, message: "Failed to deliver feedback email." });
      }

      return res.status(200).json({ ok: true, mode: "feedback" });
    } catch (err) {
      console.error("Feedback fetch exception:", err);
      return res.status(500).json({ ok: false, message: "Network error sending feedback." });
    }
  }

  return res.status(400).json({ ok: false, message: "Invalid access mode." });
};
