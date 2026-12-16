// Sends email through Resend (resend.com) when RESEND_API_KEY is set.
// Without it, the email is printed in the server log instead, which is handy when running locally.

/** Sends one plain-text email. Throws if Resend turns it down. */
export async function sendEmail({ to, subject, text }) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.log(`[email] RESEND_API_KEY isn't set, so this email was only printed here:\nTo: ${to}\nSubject: ${subject}\n\n${text}\n`);
    return;
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: process.env.EMAIL_FROM || 'Grimoire <onboarding@resend.dev>', to: [to], subject, text }),
  });
  if (!res.ok) throw new Error(`Resend refused the email (${res.status}): ${await res.text()}`);
}
