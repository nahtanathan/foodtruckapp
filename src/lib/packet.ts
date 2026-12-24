import { Platform } from 'react-native';
import type { AppSeed, DocumentRecord, EventRecord, Requirement } from '../types/models';
import { getDocumentStatus, getRequirementStatus, sortByPriority } from './compliance';
import { formatDate, formatDateTime } from './dates';
import { packetPreviews } from './documents/offline';

export type Packet = {
  truckIds: string[];
  event?: EventRecord;
  requirements: Requirement[];
  docFor: (requirementId: string) => DocumentRecord | undefined;
  ready: number;
};

/** What an inspector or organizer will ask for, for these units, and what's on file for each. */
export function buildPacket(data: AppSeed, options: { eventId?: string; truckId?: string }): Packet {
  const event = data.events.find((item) => item.id === options.eventId);
  const truckIds: string[] = event
    ? event.assignedTruckIds
    : options.truckId
      ? [options.truckId]
      : data.trucks.filter((truck) => truck.active).map((truck) => truck.id);

  const requirements = sortByPriority(
    data.requirements.filter(
      (requirement) =>
        requirement.status !== 'Not Applicable' && (!requirement.truckId || truckIds.includes(requirement.truckId)),
    ),
  );
  const currentDocs = data.documents.filter(
    (document) => document.isCurrent && (!document.truckId || truckIds.includes(document.truckId)),
  );
  const docFor = (requirementId: string) => {
    const requirement = requirements.find((item) => item.id === requirementId);
    if (!requirement) return undefined;
    return currentDocs.find((document) => document.requirementId === requirementId &&
      (document.truckId ?? undefined) === (requirement.truckId ?? undefined));
  };
  const ready = requirements.filter((requirement) => {
    const status = getRequirementStatus(requirement);
    return status === 'Valid' || status === 'Complete' || status === 'Expiring Soon';
  }).length;
  return { truckIds, event, requirements, docFor, ready };
}

const escape = (value: string) =>
  value.replace(/[&<>"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]!);

/** The packet as a printable page: summary table, then a copy of each document on file. */
export async function packetHtml(data: AppSeed, packet: Packet, withCopies = true) {
  const { event, requirements, docFor, truckIds } = packet;
  const units = data.trucks
    .filter((truck) => truckIds.includes(truck.id))
    .map((truck) => [truck.name, truck.licensePlate && `Plate ${truck.licensePlate}`, truck.vin && `VIN ${truck.vin}`].filter(Boolean).join(' · '));

  const onFile = requirements.map((requirement) => docFor(requirement.id)).filter((document): document is DocumentRecord => !!document);
  const unique = onFile.filter((document, index) => onFile.findIndex((other) => other.id === document.id) === index);
  const included = new Map<string, string>();
  let pageTotal = 0;
  let copies = '';
  if (withCopies) {
    for (const document of unique) {
      const result = await packetPreviews(document);
      if (!result.pages.length) continue;
      const status = result.totalPages === null
        ? `${result.pages.length} page(s), total unknown`
        : result.pages.length === result.totalPages
          ? `All ${result.totalPages} page(s) included`
          : `${result.pages.length} of ${result.totalPages} pages included (incomplete)`;
      included.set(document.id,status);
      pageTotal += result.pages.length;
      const unitName = data.trucks.find((truck) => truck.id === document.truckId)?.name ?? 'Business-wide';
      for (const page of result.pages) {
        copies += `<section class="copy"><h3>${escape(document.title)}</h3><p>${escape(unitName)} · ${escape(getDocumentStatus(document))}</p>${
          document.expirationDate ? `<p>Expires ${formatDate(document.expirationDate)}</p>` : ''
        }<p>Page ${page.number}${result.totalPages === null ? '' : ' / ' + result.totalPages}. ${escape(status)}</p><img src="${escape(page.src)}"/></section>`;
      }

    }
  }

  const rows = requirements.map((requirement) => {
    const document = docFor(requirement.id);
    const unitName = data.trucks.find((truck) => truck.id === requirement.truckId)?.name ?? 'Business-wide';
    const checklistStatus = ['Complete', 'Valid', 'Expiring Soon', 'Expired'].includes(requirement.status)
      ? getRequirementStatus(requirement) : requirement.status;
    const expires = document?.expirationDate ?? requirement.expirationDate;
    const copyStatus = !document ? 'Not on file' : !withCopies ? 'Not requested' : (included.get(document.id) ?? 'Preview unavailable');
    return `<tr><td>${escape(unitName)}<br/>${escape(requirement.title)}</td><td>${escape(checklistStatus)}</td><td>${escape(document?.title ?? 'Not on file')}${document ? '<br/>' + escape(getDocumentStatus(document)) : ''}</td><td>${expires ? formatDate(expires) : ''}</td><td>${copyStatus}</td></tr>`;
  }).join('');

  return `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>${escape(data.business.legalName || data.business.name)} packet</title>
<style>
  body{font-family:-apple-system,Helvetica,Arial,sans-serif;color:#0F1B2D;padding:28px;margin:0}
  h1{font-size:22px;margin:0 0 4px} h3{font-size:15px;margin:0 0 4px}
  p{margin:0 0 4px;color:#4A5568;font-size:12px}
  table{width:100%;border-collapse:collapse;font-size:11.5px;margin-top:16px}
  th{background:#EEF2F8;text-align:left} th,td{border:1px solid #CBD5E1;padding:6px 8px;vertical-align:top}
  .copy{page-break-before:always;padding-top:4px} .copy img{width:100%;max-height:92vh;object-fit:contain;margin-top:10px;border:1px solid #CBD5E1}
</style></head><body>
<h1>${escape(data.business.legalName || data.business.name)}</h1>
<p>${escape(event ? `${event.name} · ${formatDateTime(event.startTime)}` : 'Compliance packet')}</p>
${units.map((unit) => `<p>${escape(unit)}</p>`).join('')}
<p>Prepared ${formatDate(new Date().toISOString())} · ${requirements.length} checklist entries · ${unique.length} linked documents · ${included.size} document previews included (${pageTotal} pages)</p>
<p>Checklist entries reflect tracked information, not confirmation of legal compliance. Missing or incomplete previews are shown explicitly. PDF export currently renders up to 15 pages per document on iPhone; retain the full original for longer or unavailable documents.</p>
<table><tr><th>Unit / requirement</th><th>Checklist status</th><th>Document / status</th><th>Expires</th><th>Copy</th></tr>${rows}</table>
${copies}
</body></html>`;
}

/** Phone: makes a PDF and opens the share sheet (Messages, Mail, Files…). Web: opens the print dialog. */
export async function sharePacket(data: AppSeed, packet: Packet) {
  const html = await packetHtml(data, packet);
  if (Platform.OS === 'web') {
    const win = window.open('', '_blank');
    if (!win) throw new Error('Allow pop-ups to print the packet.');
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 400);
    return;
  }
  const Print = require('expo-print') as typeof import('expo-print');
  const Sharing = require('expo-sharing') as typeof import('expo-sharing');
  const { uri } = await Print.printToFileAsync({ html });
  const name = `${(data.business.name || 'Packet').replace(/[^a-zA-Z0-9]+/g, '-')}-packet.pdf`;
  let shareUri = uri;
  try {
    const files = require('expo-file-system/legacy') as typeof import('expo-file-system/legacy');
    shareUri = `${files.cacheDirectory}${name}`;
    await files.deleteAsync(shareUri, { idempotent: true });
    await files.moveAsync({ from: uri, to: shareUri });
  } catch {
    shareUri = uri;
  }
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device.');
  await Sharing.shareAsync(shareUri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: 'Send packet' });
}
