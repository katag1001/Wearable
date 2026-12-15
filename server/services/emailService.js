// Sending email - the ONLY file that knows about Resend
// (context/account-and-passwords-plan.md, Part 5).
//
// Settings (Vercel env + server/.env):
//   RESEND_API_KEY - from resend.com. Not set -> nothing is sent: the
//                    email is printed in the server console instead, so
//                    the flow can be tested locally with no account.
//   EMAIL_FROM     - who it's from, e.g. "LovedWornSeen <hello@yourdomain>".
//                    Until there's a domain: "LovedWornSeen
//                    <onboarding@resend.dev>", Resend's test sender, which
//                    only delivers to the email the Resend account was
//                    made with.
//
// Sending never throws: a failure is logged and reported as false, so a
// caller can carry on (the reset request answers the same either way).

const { Resend } = require("resend");

const { RESET_CODE_MINUTES } = require("./passwordService.js");

const APP_NAME = "LovedWornSeen";
const TEST_SENDER = `${APP_NAME} <onboarding@resend.dev>`;

let client = null;

const resendClient = () => {
  if (!process.env.RESEND_API_KEY) return null;
  if (!client) client = new Resend(process.env.RESEND_API_KEY);
  return client;
};

// { to, subject, text, html } -> true if sent (or printed, with no key).
const sendEmail = async ({ to, subject, text, html }) => {
  const resend = resendClient();

  if (!resend) {
    console.log(`[email] RESEND_API_KEY not set - not sent. To: ${to}\nSubject: ${subject}\n${text}`);
    return true;
  }

  try {
    const { error } = await resend.emails.send({
      from: process.env.EMAIL_FROM || TEST_SENDER,
      to: [to],
      subject,
      text,
      html,
    });

    if (error) {
      console.error(`[email] Resend refused the email to ${to}:`, error.message || error);
      return false;
    }

    return true;
  } catch (err) {
    console.error(`[email] Sending to ${to} failed:`, err.message);
    return false;
  }
};

const sendPasswordResetCode = (to, code) =>
  sendEmail({
    to,
    subject: `Your ${APP_NAME} code: ${code}`,
    text: [
      `Your code to reset your ${APP_NAME} password is ${code}.`,
      `It works for ${RESET_CODE_MINUTES} minutes.`,
      "If you didn't ask for it, you can ignore this email - your password hasn't changed.",
    ].join("\n\n"),
    html: `
<div style="font-family: Arial, sans-serif; color: #222; line-height: 1.5;">
  <p>Your code to reset your ${APP_NAME} password is:</p>
  <p style="font-size: 28px; letter-spacing: 6px; font-weight: bold;">${code}</p>
  <p>It works for ${RESET_CODE_MINUTES} minutes.</p>
  <p style="color: #777;">If you didn't ask for it, you can ignore this email - your password hasn't changed.</p>
</div>`,
  });

module.exports = { sendEmail, sendPasswordResetCode };
