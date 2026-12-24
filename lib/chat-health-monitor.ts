import { randomUUID } from 'node:crypto';
import { getMongoDb } from './mongo';
import { Users } from './models';
import { emailConfigured, sendMail } from './mailer';
import { alertRequired, confirmedProbe, type ChatHealth } from './chat-health-probe';
import { chatApiBridgeEnabled } from './customer-chat-mode';

type MonitorDocument = {
  _id: string;
  leaseUntil?: Date;
  leaseOwner?: string;
  lastCheck?: ChatHealth;
  lastNotified?: ChatHealth['state'];
};
const MONITOR_ID = 'botpress-native-edge';

async function alertRecipients() {
  const configured = process.env.CHAT_MONITOR_ALERT_TO?.split(',').map(v => v.trim()).filter(Boolean);
  if (configured?.length) return configured;
  const admins = await (await Users()).find({ role: 'admin', isActive: { $ne: false }, emailVerified: true },
    { projection: { email: 1 } }).toArray();
  return Array.from(new Set(admins.map(a => a.email).filter(Boolean)));
}

export async function runChatHealthMonitor() {
  // Native Viber and optional Chat API are distinct integrations; never probe a
  // bridge by posting messages or inventing visitor sessions.
  if (chatApiBridgeEnabled()) return { skipped: 'native_monitor_not_applicable' as const };
  const collection = (await getMongoDb()).collection<MonitorDocument>('chat_health_monitor');
  const now = new Date();
  const owner = randomUUID();
  await collection.updateOne({ _id: MONITOR_ID }, { $setOnInsert: { _id: MONITOR_ID } }, { upsert: true });
  const lock = await collection.findOneAndUpdate(
    { _id: MONITOR_ID, $or: [{ leaseUntil: { $exists: false } }, { leaseUntil: { $lte: now } }] },
    { $set: { leaseUntil: new Date(now.getTime() + 120000), leaseOwner: owner } },
    { returnDocument: 'after' },
  );
  if (!lock) return { skipped: 'monitor_already_running' as const };
  const filter = { _id: MONITOR_ID, leaseOwner: owner };
  try {
    const result = await confirmedProbe();
    await collection.updateOne(filter, { $set: { lastCheck: result } });
    console.info('[chat-health]', result);
    let alert: 'not_needed' | 'accepted_by_smtp' | 'failed' = 'not_needed';
    if (alertRequired(result.state, lock.lastNotified)) {
      try {
        const to = await alertRecipients();
        if (!emailConfigured() || !to.length) throw new Error('Alert email not configured');
        await sendMail({
          to,
          subject: result.state === 'down' ? 'OiK chatbot availability alert' : 'OiK chatbot availability restored',
          text: `Native Botpress endpoint check: ${result.state}\nChecked (UTC): ${result.checkedAt}\nConfiguration: ${result.config}\nWebchat script: ${result.script}\n\nThis check does not send chat messages or verify AI replies/Desk handoff. Please review Botpress runtime logs for response failures.`,
        });
        await collection.updateOne(filter, { $set: { lastNotified: result.state } });
        alert = 'accepted_by_smtp';
      } catch {
        // Retry notification on the next check; avoid leaking SMTP credentials.
        console.error('[chat-health] administrator notification failed or not configured');
        alert = 'failed';
      }
    }
    return { ...result, alert };
  } finally {
    await collection.updateOne(filter, { $unset: { leaseOwner: '', leaseUntil: '' } });
  }
}
