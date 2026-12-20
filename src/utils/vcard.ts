import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { createEmptyProfile } from '../data/defaults.ts';
import type { CardProfile, RedactableField } from '../types/card.ts';

export type ShareOutcome = 'shared' | 'downloaded' | 'cancelled';

const DEFAULT_PUBLIC_SHARE_BASE = 'https://sovereign.id/';
const NATIVE_VCARD_CACHE_DIR = 'shared_vcards';

export function isCompanyConfigured(profile: CardProfile): boolean {
  return Boolean(
    profile.company.trim() ||
      profile.department.trim() ||
      profile.officeAddress.trim() ||
      profile.websiteUrl.trim()
  );
}

/**
 * Escapes text values per RFC 2426 (vCard 3.0):
 * Backslashes, semicolons, commas, and newlines must be escaped.
 */
export function escapeVCardValue(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

/**
 * Splits a full display name into vCard N components:
 * Family Name;Given Name;Additional Names;Honorific Prefixes;Honorific Suffixes
 */
export function splitFullNameForVCard(fullName: string): {
  familyName: string;
  givenName: string;
  additionalNames: string;
} {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return { familyName: '', givenName: 'Cardholder', additionalNames: '' };
  }
  if (parts.length === 1) {
    return { familyName: '', givenName: parts[0], additionalNames: '' };
  }
  const givenName = parts[0];
  const familyName = parts[parts.length - 1];
  const additionalNames = parts.slice(1, -1).join(' ');
  return { familyName, givenName, additionalNames };
}

export function normalizeExternalUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function buildVCardPayload(
  profile: CardProfile,
  redactedFields: RedactableField[] = [],
  includeCompany = true
): string {
  const { familyName, givenName, additionalNames } = splitFullNameForVCard(profile.fullName);
  const displayName = profile.fullName.trim() || 'Digital Cardholder';

  const lines: string[] = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `N:${escapeVCardValue(familyName)};${escapeVCardValue(givenName)};${escapeVCardValue(additionalNames)};;`,
    `FN:${escapeVCardValue(displayName)}`,
  ];

  if (profile.title.trim()) {
    lines.push(`TITLE:${escapeVCardValue(profile.title.trim())}`);
  }

  if (includeCompany && profile.company.trim()) {
    const company = escapeVCardValue(profile.company.trim());
    const dept = profile.department.trim();
    lines.push(dept ? `ORG:${company};${escapeVCardValue(dept)}` : `ORG:${company}`);
  }

  if (!redactedFields.includes('phone') && profile.phone.trim()) {
    lines.push(`TEL;TYPE=WORK,VOICE:${escapeVCardValue(profile.phone.trim())}`);
  }

  if (!redactedFields.includes('email') && profile.email.trim()) {
    lines.push(`EMAIL;TYPE=WORK,INTERNET:${escapeVCardValue(profile.email.trim())}`);
  }

  if (includeCompany && !redactedFields.includes('officeAddress') && profile.officeAddress.trim()) {
    lines.push(`ADR;TYPE=WORK:;;${escapeVCardValue(profile.officeAddress.trim())};;;;`);
  }

  if (profile.websiteUrl.trim()) {
    lines.push(`URL:${escapeVCardValue(normalizeExternalUrl(profile.websiteUrl))}`);
  }

  if (profile.linkedinUrl.trim()) {
    const linkedIn = normalizeExternalUrl(profile.linkedinUrl);
    if (!profile.websiteUrl.trim()) {
      lines.push(`URL:${escapeVCardValue(linkedIn)}`);
    } else {
      lines.push(`X-SOCIALPROFILE;TYPE=linkedin:${escapeVCardValue(linkedIn)}`);
    }
  }

  const notes: string[] = [];
  if (profile.passSerial.trim()) {
    notes.push(`Pass Serial: ${profile.passSerial.trim()}`);
  }
  if (includeCompany && !redactedFields.includes('taxId') && profile.taxId.trim()) {
    notes.push(`Reg/Tax ID: ${profile.taxId.trim()}`);
  }
  if (notes.length > 0) {
    lines.push(`NOTE:${escapeVCardValue(notes.join(' | '))}`);
  }
  lines.push('END:VCARD');

  return lines.join('\r\n');
}

function getSafeVCardFilename(fullName: string): string {
  const safeName = (fullName || 'sovereign-id')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return `${safeName || 'sovereign-id'}.vcf`;
}

function isUserShareCancel(err: unknown): boolean {
  if (!err) return false;
  const name = (err as Error)?.name || '';
  const msg = String((err as Error)?.message || err).toLowerCase();
  return name === 'AbortError' || msg.includes('cancel') || msg.includes('dismiss');
}

async function writeAndShareNativeVCard(
  profile: CardProfile,
  vcard: string,
  fileName: string
): Promise<ShareOutcome> {
  const savedFile = await Filesystem.writeFile({
    path: `${NATIVE_VCARD_CACHE_DIR}/${fileName}`,
    data: vcard,
    directory: Directory.Cache,
    encoding: Encoding.UTF8,
    recursive: true,
  });

  const holder = profile.fullName.trim() || 'Sovereign ID';
  await Share.share({
    title: `${holder} — Digital Business Card vCard`,
    text: `Digital business card vCard (.vcf) for ${holder}`,
    files: [savedFile.uri],
  });
  return 'shared';
}

function triggerBrowserVCardDownload(vcard: string, fileName: string): void {
  const blob = new Blob([vcard], { type: 'text/vcard;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

/**
 * Exports / downloads the .vcf file directly on web, or opens the native save/share
 * sheet on Capacitor Android/iOS where browser blob downloads aren't saved to Downloads.
 */
export async function downloadVCard(
  profile: CardProfile,
  redactedFields: RedactableField[] = [],
  includeCompany = true
): Promise<ShareOutcome> {
  const vcard = buildVCardPayload(profile, redactedFields, includeCompany);
  const fileName = getSafeVCardFilename(profile.fullName);

  if (Capacitor.isNativePlatform()) {
    try {
      return await writeAndShareNativeVCard(profile, vcard, fileName);
    } catch (err) {
      if (isUserShareCancel(err)) return 'cancelled';
      console.error('Error exporting vCard natively:', err);
      return 'cancelled';
    }
  }

  triggerBrowserVCardDownload(vcard, fileName);
  return 'downloaded';
}

/**
 * Shares a digital business card either as an attached vCard (.vcf) file (when
 * quickShareVcard is enabled) or as a direct shareable URL via system share sheets.
 */
export async function shareVCard(
  profile: CardProfile,
  redactedFields: RedactableField[] = [],
  includeCompany = true,
  asVCardFile = true
): Promise<ShareOutcome> {
  const holder = profile.fullName.trim() || 'Sovereign ID';
  const shareUrl = buildShareLink(profile, redactedFields);

  if (!asVCardFile) {
    if (Capacitor.isNativePlatform()) {
      try {
        await Share.share({
          title: `${holder} — Digital Business Card`,
          text: `${profile.title.trim()}${profile.company.trim() ? ` · ${profile.company.trim()}` : ''}`,
          url: shareUrl,
        });
        return 'shared';
      } catch (err) {
        if (isUserShareCancel(err)) return 'cancelled';
      }
    } else if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${holder} — Digital Business Card`,
          text: `${profile.title.trim()}${profile.company.trim() ? ` · ${profile.company.trim()}` : ''}`,
          url: shareUrl,
        });
        return 'shared';
      } catch (err) {
        if (isUserShareCancel(err)) return 'cancelled';
      }
    }
    const copied = await copyText(shareUrl);
    return copied ? 'shared' : 'cancelled';
  }

  const vcard = buildVCardPayload(profile, redactedFields, includeCompany);
  const fileName = getSafeVCardFilename(profile.fullName);

  if (Capacitor.isNativePlatform()) {
    try {
      return await writeAndShareNativeVCard(profile, vcard, fileName);
    } catch (err) {
      if (isUserShareCancel(err)) return 'cancelled';
      console.error('Error sharing vCard natively:', err);
    }
  }

  const blob = new Blob([vcard], { type: 'text/vcard;charset=utf-8' });
  const file = new File([blob], fileName, { type: 'text/vcard' });

  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.canShare === 'function' &&
    typeof navigator.share === 'function' &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({
        title: `${holder} — Digital Business Card vCard`,
        text: `Digital business card vCard (.vcf) for ${holder}`,
        files: [file],
      });
      return 'shared';
    } catch (err) {
      if (isUserShareCancel(err)) {
        return 'cancelled';
      }
      triggerBrowserVCardDownload(vcard, fileName);
      return 'downloaded';
    }
  } else if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: `${holder} — Digital Business Card`,
        text: shareUrl,
        url: shareUrl,
      });
      return 'shared';
    } catch (err) {
      if (isUserShareCancel(err)) {
        return 'cancelled';
      }
    }
  }

  triggerBrowserVCardDownload(vcard, fileName);
  return 'downloaded';
}

interface CompactSharedPayload {
  v: 1;
  fn: string;
  t?: string;
  c?: string;
  d?: string;
  a?: string;
  tx?: string;
  p?: string;
  e?: string;
  li?: string;
  w?: string;
  cid?: string;
  ps?: string;
}

function encodeBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (const b of bytes) {
    binary += String.fromCharCode(b);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeBase64Url(encoded: string): string {
  const padded = encoded.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((encoded.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function resolveShareBaseUrl(): URL {
  const configuredUrl = (import.meta.env?.VITE_PUBLIC_APP_URL as string | undefined)?.trim();
  if (configuredUrl) {
    try {
      return new URL(configuredUrl);
    } catch {
      // Fall through to window / default
    }
  }

  if (typeof window !== 'undefined' && !Capacitor.isNativePlatform()) {
    const loc = window.location;
    if (loc.protocol.startsWith('http') && loc.hostname !== 'localhost' && loc.hostname !== '127.0.0.1') {
      return new URL(loc.origin + loc.pathname);
    }
    if (loc.protocol.startsWith('http')) {
      return new URL(loc.origin + loc.pathname);
    }
  }

  return new URL(DEFAULT_PUBLIC_SHARE_BASE);
}

export function buildShareLink(
  profile: CardProfile,
  redactedFields: RedactableField[] = []
): string {
  const url = resolveShareBaseUrl();
  url.search = '';

  const payload: CompactSharedPayload = {
    v: 1,
    fn: profile.fullName.trim() || 'Cardholder',
  };

  if (profile.title.trim()) payload.t = profile.title.trim();
  if (profile.company.trim()) payload.c = profile.company.trim();
  if (profile.department.trim()) payload.d = profile.department.trim();
  if (!redactedFields.includes('officeAddress') && profile.officeAddress.trim()) {
    payload.a = profile.officeAddress.trim();
  }
  if (!redactedFields.includes('taxId') && profile.taxId.trim()) {
    payload.tx = profile.taxId.trim();
  }
  if (!redactedFields.includes('phone') && profile.phone.trim()) {
    payload.p = profile.phone.trim();
  }
  if (!redactedFields.includes('email') && profile.email.trim()) {
    payload.e = profile.email.trim();
  }
  if (profile.linkedinUrl.trim()) payload.li = profile.linkedinUrl.trim();
  if (profile.websiteUrl.trim()) payload.w = profile.websiteUrl.trim();
  if (profile.corporateId.trim()) payload.cid = profile.corporateId.trim();
  if (profile.passSerial.trim()) payload.ps = profile.passSerial.trim();

  url.searchParams.set('card', encodeBase64Url(JSON.stringify(payload)));
  return url.toString();
}

export function parseSharedCardFromUrl(searchOrHref: string): CardProfile | null {
  try {
    const queryString = searchOrHref.includes('?')
      ? searchOrHref.slice(searchOrHref.indexOf('?'))
      : searchOrHref;
    const params = new URLSearchParams(queryString);
    const encodedCard = params.get('card');

    if (encodedCard) {
      const parsed = JSON.parse(decodeBase64Url(encodedCard)) as Partial<CompactSharedPayload>;
      if (parsed && typeof parsed.fn === 'string' && parsed.fn.trim()) {
        const base = createEmptyProfile();
        return {
          ...base,
          fullName: parsed.fn.trim(),
          title: typeof parsed.t === 'string' ? parsed.t : '',
          company: typeof parsed.c === 'string' ? parsed.c : '',
          department: typeof parsed.d === 'string' ? parsed.d : '',
          officeAddress: typeof parsed.a === 'string' ? parsed.a : '',
          taxId: typeof parsed.tx === 'string' ? parsed.tx : '',
          phone: typeof parsed.p === 'string' ? parsed.p : '',
          email: typeof parsed.e === 'string' ? parsed.e : '',
          linkedinUrl: typeof parsed.li === 'string' ? parsed.li : '',
          websiteUrl: typeof parsed.w === 'string' ? parsed.w : '',
          corporateId: typeof parsed.cid === 'string' && parsed.cid ? parsed.cid : base.corporateId,
          passSerial: typeof parsed.ps === 'string' && parsed.ps ? parsed.ps : base.passSerial,
        };
      }
    }

    // Legacy ?holder=...&pass=...&org=... fallback
    const legacyHolder = params.get('holder');
    const legacyPass = params.get('pass');
    if (legacyHolder && legacyHolder.trim()) {
      const base = createEmptyProfile();
      return {
        ...base,
        fullName: legacyHolder.trim(),
        company: params.get('org')?.trim() || '',
        passSerial: legacyPass?.trim() || base.passSerial,
      };
    }
  } catch {
    return null;
  }
  return null;
}

export function buildMailtoHref(recipient: string, subject: string, body: string): string {
  const cleanRecipient = recipient.trim().replace(/[\r\n]/g, '');
  const encodedRecipient = cleanRecipient
    .split(',')
    .map((addr) => addr.trim())
    .filter(Boolean)
    .map((addr) => {
      const atIdx = addr.indexOf('@');
      if (atIdx === -1) return encodeURIComponent(addr);
      const local = encodeURIComponent(addr.slice(0, atIdx));
      const domain = encodeURIComponent(addr.slice(atIdx + 1));
      return `${local}@${domain}`;
    })
    .join(',');

  return `mailto:${encodedRecipient}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function buildSmsHref(recipient: string, body: string): string {
  const cleanPhone = recipient.trim().replace(/[^\d+*#,;]/g, '');
  return `sms:${cleanPhone}?body=${encodeURIComponent(body)}`;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
