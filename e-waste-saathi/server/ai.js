import { estimateDevice } from './estimator.js';

const DEVICE_KEYWORDS = [
  { key: 'Smartphone', words: ['phone', 'smartphone', 'mobile', 'android', 'iphone', 'pixel', 'samsung', 'oneplus', 'redmi'] },
  { key: 'Laptop', words: ['laptop', 'macbook', 'notebook', 'thinkpad', 'dell', 'hp', 'lenovo'] },
  { key: 'Tablet', words: ['tablet', 'ipad', 'tab'] },
  { key: 'Desktop / monitor', words: ['desktop', 'monitor', 'pc', 'cpu', 'screen'] },
  { key: 'Television', words: ['tv', 'television', 'led tv'] },
  { key: 'Charger / cables', words: ['charger', 'cable', 'adapter', 'usb', 'wire', 'cord'] },
  { key: 'Battery', words: ['battery', 'batteries', 'powerbank', 'power bank', 'lithium', 'swollen'] },
];

const WIPE_GUIDES = {
  Android: [
    'Back up photos, WhatsApp chats, and contacts to Google Drive or your PC.',
    'Remove your Google account first (Settings → Passwords & accounts) to disable Factory Reset Protection (FRP).',
    'Remove SIM and microSD cards physically.',
    'Verify device encryption is enabled (default on modern Android), then run Settings → System → Reset options → Erase all data.',
  ],
  iPhone: [
    'Back up to iCloud or Finder/iTunes on your computer.',
    'Sign out of iCloud & Apple ID and turn off Find My iPhone (Activation Lock).',
    'Remove physical SIM / delete eSIM plan during reset.',
    'Go to Settings → General → Transfer or Reset iPhone → Erase All Content and Settings.',
  ],
  Laptop: [
    'Back up personal folders, browser passwords, and license keys to an external SSD or cloud.',
    'Deauthorize/sign out of Microsoft, Apple, Steam, and cloud sync apps.',
    'For Windows: Settings → Recovery → Reset this PC → Remove everything → Enable "Clean data" (multi-pass overwrite) or BitLocker cryptographic wipe.',
    'For Mac: Use Erase All Content and Settings (Apple Silicon/T2) or Disk Utility secure erase.',
  ],
};

function detectDeviceType(text) {
  const lower = text.toLowerCase();
  for (const item of DEVICE_KEYWORDS) {
    if (item.words.some((w) => lower.includes(w))) return item.key;
  }
  return null;
}

function detectCondition(text) {
  const lower = text.toLowerCase();
  if (lower.includes('not working') || lower.includes('dead') || lower.includes('broken') || lower.includes('swollen') || lower.includes('damaged')) {
    return 'Not working';
  }
  if (lower.includes('slow') || lower.includes('crack') || lower.includes('partial') || lower.includes('battery drain') || lower.includes('issue')) {
    return 'Partially working';
  }
  return 'Working';
}

export function answerSaathiAI({ message = '', deviceType = '', condition = '', locality = 'Bengaluru' }) {
  const q = String(message || '').trim();
  const lower = q.toLowerCase();

  // Safety guard for swollen batteries
  if (lower.includes('swollen') || lower.includes('bulging') || lower.includes('leaking')) {
    return {
      reply:
        '⚠️ **Safety First:** Do not charge, press, or puncture a swollen lithium battery. Store it in a cool, non-flammable spot away from sunlight and hand it over directly to an **Authorized E-Waste Recycler** (never drop it in an unstaffed bin if damaged).',
      recommendedRoute: 'Recycle',
      deviceType: detectDeviceType(q) || deviceType || 'Battery',
      privacyTips: [
        'If the phone still powers on safely without charging, quickly unlink your Google/Apple account remotely via Find My / Google Account Security.',
        'Do not attempt to pry out a swollen glued battery yourself.',
      ],
      actions: [
        { label: 'Find Authorized Recyclers', action: 'dispose', route: 'Recycle', deviceType: 'Battery' },
        { label: 'Open Privacy Shield', action: 'shield' },
      ],
    };
  }

  // Privacy / wiping questions
  if (
    lower.includes('wipe') ||
    lower.includes('erase') ||
    lower.includes('privacy') ||
    lower.includes('data') ||
    lower.includes('factory reset') ||
    lower.includes('iphone') ||
    lower.includes('android')
  ) {
    const os = lower.includes('iphone') || lower.includes('ios')
      ? 'iPhone'
      : lower.includes('laptop') || lower.includes('windows') || lower.includes('mac')
      ? 'Laptop'
      : 'Android';

    return {
      reply:
        `🔒 **Saathi Privacy Shield — ${os} Wiping Guidance:**\n` +
        `A quick factory reset alone only removes file pointers on older or unencrypted storage. For true safety, unlink accounts, encrypt first, and use full secure erasure (or request professional witnessed data wiping).`,
      recommendedRoute: null,
      deviceType: os === 'Laptop' ? 'Laptop' : 'Smartphone',
      privacyTips: WIPE_GUIDES[os],
      actions: [
        { label: `Open ${os} Privacy Shield`, action: 'shield', os },
      ],
    };
  }

  const detectedDevice = detectDeviceType(q) || deviceType || 'Laptop';
  const detectedCond = detectCondition(q) || condition || 'Working';
  const est = estimateDevice({ device_type: detectedDevice, condition: detectedCond, age_years: 3 });

  // Route-specific questions
  if (lower.includes('donate') || lower.includes('ngo') || lower.includes('school')) {
    return {
      reply:
        `💚 **Donation Guidance for ${detectedDevice}:**\n` +
        `Working laptops, tablets, and smartphones are in high demand at verified NGOs like **e-Vidyaloka** and **Goonj** near ${locality}. Before handing over, complete the Privacy Shield checklist and you will receive an official **Donation Confirmation Receipt** + **100 eco points**.`,
      recommendedRoute: 'Donate',
      deviceType: detectedDevice,
      privacyTips:
        detectedDevice === 'Laptop' ? WIPE_GUIDES.Laptop : WIPE_GUIDES.Android,
      actions: [
        { label: 'Browse Verified NGOs', action: 'dispose', route: 'Donate', deviceType: detectedDevice },
        { label: 'Prepare Data in Privacy Shield', action: 'shield' },
      ],
    };
  }

  if (lower.includes('repair') || lower.includes('fix')) {
    return {
      reply:
        `🔧 **Repair Guidance for ${detectedDevice} (${detectedCond}):**\n` +
        `${est.repair_tips.join(' ')} Estimated current value if repaired/working: **₹${est.estimated_value_min}–₹${est.estimated_value_max}**.`,
      recommendedRoute: 'Repair',
      deviceType: detectedDevice,
      privacyTips: [
        'Enable Guest / Maintenance Mode or back up and sign out of banking apps before handing your device to a repair shop.',
      ],
      actions: [
        { label: 'Find Verified Repair Shops', action: 'dispose', route: 'Repair', deviceType: detectedDevice },
      ],
    };
  }

  if (lower.includes('reuse') || lower.includes('swap') || lower.includes('sell') || lower.includes('resale')) {
    return {
      reply:
        `♻️ **Reuse & Resale Ideas for ${detectedDevice}:**\n` +
        est.reuse_ideas.map((x) => `• ${x}`).join('\n') +
        `\n\nEstimated value: **₹${est.estimated_value_min}–₹${est.estimated_value_max}**. You can also list it on our **Community Gadget Swap**!`,
      recommendedRoute: 'Reuse',
      deviceType: detectedDevice,
      privacyTips:
        detectedDevice === 'Laptop' ? WIPE_GUIDES.Laptop : WIPE_GUIDES.Android,
      actions: [
        { label: 'Explore Reuse & Community Swap', action: 'dispose', route: 'Reuse', deviceType: detectedDevice },
      ],
    };
  }

  // General recommendation (e.g. "What should I do with my old laptop?")
  return {
    reply:
      `✨ **Saathi AI Recommendation for your ${detectedDevice} (${detectedCond}):**\n` +
      `Best option: **${est.recommended_route}** — ${est.reason}\n` +
      `• Estimated Value: **₹${est.estimated_value_min} – ₹${est.estimated_value_max}**\n` +
      `• Environmental Impact: Diverts **${est.weight_kg} kg** e-waste & saves **${est.co2_saved_kg} kg CO₂**\n` +
      `• Reward: **+${est.points_preview} eco points**`,
    recommendedRoute: est.recommended_route,
    deviceType: detectedDevice,
    privacyTips:
      detectedDevice === 'Laptop'
        ? WIPE_GUIDES.Laptop.slice(0, 3)
        : WIPE_GUIDES.Android.slice(0, 3),
    actions: [
      {
        label: `Start ${est.recommended_route} Flow`,
        action: 'dispose',
        route: est.recommended_route,
        deviceType: detectedDevice,
      },
      { label: 'Open Privacy Shield', action: 'shield' },
    ],
  };
}
