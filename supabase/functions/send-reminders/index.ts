// Daily reminder emails for expiring permits, certificates and documents.
// Runs once a day (see supabase/reminders.sql). Emails go out at 60, 30, 14, 7 and 1 day before
// an expiration, on the day itself, and 7 days after if it's still not renewed.
//
// Secrets to set in Supabase > Edge Functions > Secrets:
//   RESEND_API_KEY   from resend.com
//   REMINDER_FROM    e.g. "Permit Tracker <reminders@yourdomain.com>" (or "onboarding@resend.dev" while testing)
//   CRON_SECRET      any long random string; the same value goes in reminders.sql
//   APP_URL          the app's web address, for the "Open the app" link

import { createClient } from 'npm:@supabase/supabase-js@2';
import { maySendEmailReminders, shouldRemindForTruck } from '../_shared/email-reminder-policy.ts';

const REMIND_AT = new Set([60, 30, 14, 7, 1, 0, -7]);

type Item = { title: string; truck?: string; expires: string; daysLeft: number; kind: 'Checklist' | 'Document' };

function daysUntil(iso: string, today: Date) {
  const target = new Date(iso);
  const a = Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), target.getUTCDate());
  const b = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  return Math.round((a - b) / 86400000);
}

function describe(daysLeft: number) {
  if (daysLeft < 0) return `expired ${-daysLeft} days ago`;
  if (daysLeft === 0) return 'expires today';
  if (daysLeft === 1) return 'expires tomorrow';
  return `expires in ${daysLeft} days`;
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]!);
}

Deno.serve(async (request) => {
  const cronSecret = Deno.env.get('CRON_SECRET');
  if (!cronSecret || request.headers.get('x-cron-secret') !== cronSecret) {
    return new Response('Forbidden', { status: 403 });
  }

  const rollout = Deno.env.get('PERMIT_EMAIL_REMINDERS_LIVE');
  if (rollout !== 'true') return Response.json({ sent: 0, disabled: true });

  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const resendKey = Deno.env.get('RESEND_API_KEY')!;
  const from = Deno.env.get('REMINDER_FROM') ?? 'onboarding@resend.dev';
  const appUrl = Deno.env.get('APP_URL') ?? '';
  const today = new Date();

  const { data: rows, error } = await supabase.from('workspaces').select('owner_id, data');
  if (error) return new Response(error.message, { status: 500 });

  let sent = 0;
  const failures: string[] = [];

  for (const row of rows ?? []) {
    const workspace = row.data as any;
    if (!maySendEmailReminders(rollout, workspace?.business?.emailRemindersEnabled)) continue;

    const { data: owner } = await supabase.auth.admin.getUserById(row.owner_id);
    const email = owner?.user?.email;
    if (!email) continue;

    const truckName = (id?: string) => workspace.trucks?.find((truck: any) => truck.id === id)?.name;
    const items: Item[] = [];

    for (const requirement of workspace.requirements ?? []) {
      if (!requirement.expirationDate || requirement.status === 'Not Applicable' || !shouldRemindForTruck(requirement.truckId, workspace.trucks)) continue;
      const daysLeft = daysUntil(requirement.expirationDate, today);
      if (REMIND_AT.has(daysLeft)) {
        items.push({ title: requirement.title, truck: truckName(requirement.truckId), expires: requirement.expirationDate, daysLeft, kind: 'Checklist' });
      }
    }
    for (const document of workspace.documents ?? []) {
      if (!document.expirationDate || !document.isCurrent || document.requirementId || document.status === 'Archived' || !shouldRemindForTruck(document.truckId, workspace.trucks)) continue;
      const daysLeft = daysUntil(document.expirationDate, today);
      if (REMIND_AT.has(daysLeft)) {
        items.push({ title: document.title, truck: truckName(document.truckId), expires: document.expirationDate, daysLeft, kind: 'Document' });
      }
    }
    if (!items.length) continue;

    items.sort((a, b) => a.daysLeft - b.daysLeft);
    const urgent = items[0]!;
    const subject =
      items.length === 1
        ? `${urgent.title} ${describe(urgent.daysLeft)}`
        : `${items.length} permits need attention (${urgent.title} ${describe(urgent.daysLeft)})`;

    const listHtml = items
      .map(
        (item) =>
          `<li style="margin-bottom:8px"><strong>${escapeHtml(item.title)}</strong>${item.truck ? ` (${escapeHtml(item.truck)})` : ''} ${describe(item.daysLeft)} — ${new Date(item.expires).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}</li>`,
      )
      .join('');
    const html = `
      <div style="font-family:-apple-system,Segoe UI,Arial,sans-serif;max-width:520px">
        <h2 style="margin:0 0 12px">Heads up for ${escapeHtml(workspace.business?.name ?? 'your business')}</h2>
        <ul style="padding-left:18px">${listHtml}</ul>
        <p>Renew it, then upload the new copy so your checklist stays green.</p>
        ${appUrl ? `<p><a href="${appUrl}" style="background:#4A9DFF;color:#fff;padding:10px 16px;border-radius:10px;text-decoration:none">Open the app</a></p>` : ''}
        <p style="color:#888;font-size:12px">Turn these emails off any time in Settings.</p>
      </div>`;

    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [email], subject, html }),
    });
    if (response.ok) sent += 1;
    else failures.push(`${email}: ${response.status} ${await response.text()}`);
  }

  return Response.json({ sent, failures });
});
