export const DEVICE_TYPES = [
  'Smartphone',
  'Laptop',
  'Tablet',
  'Desktop / monitor',
  'Television',
  'Charger / cables',
  'Battery',
  'Other electronics',
];

export const CONDITIONS = ['Working', 'Partially working', 'Not working'];

export const LOCALITIES = [
  'Bengaluru, Jayanagar',
  'RVCE / Kengeri, Bengaluru',
  'Koramangala, Bengaluru',
  'Indiranagar, Bengaluru',
  'Whitefield, Bengaluru',
];

export const PRIVACY_ITEMS = [
  'Back up important files, photos, and contacts',
  'Sign out of Google / Apple / Microsoft accounts and unlink Find My',
  'Remove SIM cards and external SD / memory cards',
  'Perform factory reset or secure data wipe (confirm backup first)',
];

export const OS_PRIVACY_GUIDES = {
  Android: {
    label: 'Android',
    steps: [
      'Back up photos, contacts, and WhatsApp chats to Google Drive or a PC.',
      'Remove your Google account under Settings → Passwords & accounts (prevents Factory Reset Protection lock).',
      'Remove physical SIM and microSD memory cards.',
      'Verify full-disk encryption is active, then run Settings → System → Reset options → Erase all data.',
    ],
  },
  iPhone: {
    label: 'iPhone / iPad',
    steps: [
      'Back up device to iCloud or Finder/iTunes.',
      'Sign out of iCloud & Apple ID and disable Find My iPhone (Activation Lock).',
      'Remove physical SIM card or delete eSIM profile during reset.',
      'Go to Settings → General → Transfer or Reset iPhone → Erase All Content and Settings.',
    ],
  },
  Laptop: {
    label: 'Laptop (Windows / Mac)',
    steps: [
      'Copy personal folders, SSH/license keys, and browser bookmarks to an external drive.',
      'Sign out and deauthorize Microsoft, Apple ID, Office, and cloud-sync apps.',
      'Windows: Reset this PC → Remove everything → Enable "Clean data" (multi-pass overwrite) or BitLocker cryptographic wipe.',
      'Mac: Use Erase All Content and Settings (Apple Silicon/T2) or Disk Utility secure erase.',
    ],
  },
};

export const HANDOVER_STAGES = [
  'Registered',
  'Collected',
  'Privacy Verification',
  'Reuse/Recycling',
  'Completed',
];

export const ROUTE_META = {
  Repair: {
    subtitle: 'Nearby shops · Pickup',
    className: 'repair',
  },
  Reuse: {
    subtitle: 'Reuse ideas · Resale · Swap',
    className: 'reuse',
  },
  Donate: {
    subtitle: 'Verified NGOs · Receipts',
    className: 'donate',
  },
  Recycle: {
    subtitle: 'Authorized · Van · Smart bins',
    className: 'recycle',
  },
};

export function mapsSearchUrl(query, location) {
  return (
    'https://www.google.com/maps/search/?api=1&query=' +
    encodeURIComponent(`${query} ${location || 'Bengaluru'}`)
  );
}
