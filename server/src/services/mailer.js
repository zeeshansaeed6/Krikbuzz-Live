import mongoose from 'mongoose';

// One document per UTC day (Resend's quota day) counting the emails sent. Shared by every instance.
const MailDay = mongoose.models.MailDay || mongoose.model('MailDay', new mongoose.Schema({ _id: String, sent: Number }, { versionKey: false }));

// Sends email through Resend's HTTP API. Off unless RESEND_API_KEY and MAIL_FROM are set.
// `dailyCap` keeps us under Resend's free 100 a day, so one person cannot use up the quota.
// Never logs the message body: it holds the reset link.
export function createMailer({ apiKey, from, dailyCap = 80, fetchImpl = fetch, now = () => new Date() } = {}) {
  const enabled = Boolean(apiKey && from);
  return {
    enabled,
    // Returns 'sent', 'capped' or 'off'. Throws if Resend refuses the email.
    async send({ to, subject, text, html }) {
      if (!enabled) return 'off';
      const day = now().toISOString().slice(0, 10);
      const { sent } = await MailDay.findOneAndUpdate({ _id: day }, { $inc: { sent: 1 } }, { upsert: true, new: true });
      if (sent > dailyCap) return 'capped';
      const res = await fetchImpl('https://api.resend.com/emails', {
        method: 'POST',
        headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
        body: JSON.stringify({ from, to: [to], subject, text, html }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) throw new Error(`Resend HTTP ${res.status}`);
      return 'sent';
    },
  };
}
