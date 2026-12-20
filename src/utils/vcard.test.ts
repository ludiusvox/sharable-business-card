import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { CardProfile } from '../types/card.ts';
import {
  buildMailtoHref,
  buildShareLink,
  buildSmsHref,
  buildVCardPayload,
  escapeVCardValue,
  parseSharedCardFromUrl,
  splitFullNameForVCard,
} from './vcard.ts';

function sampleProfile(overrides: Partial<CardProfile> = {}): CardProfile {
  return {
    fullName: 'Mary Jane Watson',
    title: 'VP, Engineering; Architecture',
    company: 'Sovereign Labs, Inc.',
    companyLogo: '',
    department: 'Identity & Security',
    officeAddress: '100 Market St, Suite 400; San Francisco, CA',
    taxId: 'EIN-94-1234567',
    phone: '+1 (415) 555-0199',
    email: 'mj@sovereign.id',
    linkedinUrl: 'linkedin.com/in/mjwatson',
    websiteUrl: 'https://sovereign.id',
    corporateId: 'ID-4821-904',
    passSerial: 'SOV-4821-XK',
    cardToken: 'id-4821-sec',
    deviceId: 'DEV-77412',
    ...overrides,
  };
}

describe('escapeVCardValue', () => {
  it('escapes backslashes, semicolons, commas, and newlines per RFC 2426', () => {
    assert.equal(
      escapeVCardValue('Suite 100, Bldg A; Floor 2\\3\nWest'),
      'Suite 100\\, Bldg A\\; Floor 2\\\\3\\nWest'
    );
  });
});

describe('splitFullNameForVCard', () => {
  it('handles empty, single, two-part, and multi-part names cleanly', () => {
    assert.deepEqual(splitFullNameForVCard(''), {
      familyName: '',
      givenName: 'Cardholder',
      additionalNames: '',
    });
    assert.deepEqual(splitFullNameForVCard('Cher'), {
      familyName: '',
      givenName: 'Cher',
      additionalNames: '',
    });
    assert.deepEqual(splitFullNameForVCard('Ada Lovelace'), {
      familyName: 'Lovelace',
      givenName: 'Ada',
      additionalNames: '',
    });
    assert.deepEqual(splitFullNameForVCard('Mary Jane Watson'), {
      familyName: 'Watson',
      givenName: 'Mary',
      additionalNames: 'Jane',
    });
  });
});

describe('buildVCardPayload', () => {
  it('emits valid RFC 2426 vCard 3.0 with escaped delimiters and CRLF line endings', () => {
    const vcard = buildVCardPayload(sampleProfile());
    const lines = vcard.split('\r\n');

    assert.equal(lines[0], 'BEGIN:VCARD');
    assert.equal(lines[1], 'VERSION:3.0');
    assert.ok(lines.includes('N:Watson;Mary;Jane;;'));
    assert.ok(lines.includes('FN:Mary Jane Watson'));
    assert.ok(lines.includes('TITLE:VP\\, Engineering\\; Architecture'));
    assert.ok(lines.includes('ORG:Sovereign Labs\\, Inc.;Identity & Security'));
    assert.ok(lines.includes('ADR;TYPE=WORK:;;100 Market St\\, Suite 400\\; San Francisco\\, CA;;;;'));
    assert.ok(lines.includes('URL:https://sovereign.id'));
    assert.ok(lines.includes('X-SOCIALPROFILE;TYPE=linkedin:https://linkedin.com/in/mjwatson'));
    assert.equal(lines[lines.length - 1], 'END:VCARD');
  });

  it('omits redacted fields from vCard output', () => {
    const vcard = buildVCardPayload(sampleProfile(), ['phone', 'email', 'officeAddress', 'taxId']);
    assert.ok(!vcard.includes('TEL;'));
    assert.ok(!vcard.includes('EMAIL;'));
    assert.ok(!vcard.includes('ADR;'));
    assert.ok(!vcard.includes('EIN-94-1234567'));
  });
});

describe('buildShareLink & parseSharedCardFromUrl', () => {
  it('round-trips non-redacted card fields and strips redacted fields', () => {
    const profile = sampleProfile();
    const url = buildShareLink(profile, ['phone', 'taxId']);

    assert.ok(url.startsWith('https://sovereign.id/?card='));
    assert.ok(!url.includes('localhost'));

    const parsed = parseSharedCardFromUrl(url);
    assert.ok(parsed);
    assert.equal(parsed.fullName, 'Mary Jane Watson');
    assert.equal(parsed.company, 'Sovereign Labs, Inc.');
    assert.equal(parsed.email, 'mj@sovereign.id');
    assert.equal(parsed.phone, '');
    assert.equal(parsed.taxId, '');
    assert.equal(parsed.passSerial, 'SOV-4821-XK');
  });

  it('supports legacy ?holder=&org=&pass= links', () => {
    const parsed = parseSharedCardFromUrl('?holder=Ada+Lovelace&org=Analytical+Engine&pass=SOV-1843-AL');
    assert.ok(parsed);
    assert.equal(parsed.fullName, 'Ada Lovelace');
    assert.equal(parsed.company, 'Analytical Engine');
    assert.equal(parsed.passSerial, 'SOV-1843-AL');
  });
});

describe('buildMailtoHref & buildSmsHref', () => {
  it('preserves @ in mailto recipients and avoids malformed ?& in sms URIs', () => {
    const mailto = buildMailtoHref('user@example.com', 'Hello Card', 'Line 1\nLine 2');
    assert.ok(mailto.startsWith('mailto:user@example.com?subject=Hello%20Card&body='));

    const sms = buildSmsHref('+1 (415) 555-0199', 'My card link');
    assert.equal(sms, 'sms:+14155550199?body=My%20card%20link');
  });
});
