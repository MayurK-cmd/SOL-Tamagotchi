import webpush from 'web-push';

// VAPID keys must be in .env as VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY.
// Generate once: `npx web-push generate-vapid-keys`
const configured =
  process.env.VAPID_PUBLIC_KEY &&
  process.env.VAPID_PRIVATE_KEY &&
  process.env.VAPID_SUBJECT;

if (configured) {
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT,
    process.env.VAPID_PUBLIC_KEY,
    process.env.VAPID_PRIVATE_KEY
  );
}

export function isConfigured() {
  return !!configured;
}

export async function sendPush(subscription, payload) {
  if (!configured) return;
  try {
    await webpush.sendNotification(subscription, JSON.stringify(payload));
  } catch (err) {
    // 410 Gone = subscription expired; caller should delete it.
    if (err.statusCode === 410) throw Object.assign(err, { gone: true });
    console.error('Push failed:', err.message);
  }
}
