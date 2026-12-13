const BLOCKED = new Set([
  'ASS',
  'FUK',
  'FUQ',
  'FCK',
  'FKU',
  'CNT',
  'KKK',
  'NIG',
  'FAG',
  'DYK',
  'SEX',
  'XXX',
  'WTF',
  'SHT',
  'DAM',
  'CUM',
  'JIZ',
  'TIT',
  'DIK',
  'KKK',
]);

export function sanitizeCallsign(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3);
}

export function isCallsignAllowed(callsign: string): boolean {
  if (!/^[A-Z]{3}$/.test(callsign)) return false;
  if (BLOCKED.has(callsign)) return false;
  if (/^([A-Z])\1{2}$/.test(callsign)) return false;
  return true;
}
