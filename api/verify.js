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
  if (!notifyEmail) return;
  const payload = {
    _subject: "The Photon Project — New Beta Tester Verified: " + details.fullName,
    _template: "table",
    "Tester Full Name": details.fullName,
    "Tester Email": details.email,
    "Institution / Affiliation": details.affiliation,
    "Role": details.role,
    "Invitation Code": details.inviteCode,
    "Verified At": details.verifiedAt
  };

  try {
    await fetch("https://formsubmit.co/ajax/" + encodeURIComponent(notifyEmail), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json",
        "Origin": originHeader,
        "Referer": originHeader + "/"
      },
      body: JSON.stringify(payload)
    });
  } catch (err) {
    // Do not block tester login if external email relay is temporarily unreachable
    console.error("Email notification error:", err);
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

  return res.status(400).json({ ok: false, message: "Invalid access mode." });
};
