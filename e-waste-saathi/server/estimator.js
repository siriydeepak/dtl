const DEVICE_PROFILES = {
  Smartphone: { baseValue: 9000, weightKg: 0.2, co2Kg: 3.4 },
  Laptop: { baseValue: 22000, weightKg: 1.9, co2Kg: 8.5 },
  Tablet: { baseValue: 11000, weightKg: 0.5, co2Kg: 4.2 },
  'Desktop / monitor': { baseValue: 14000, weightKg: 5.5, co2Kg: 14.0 },
  Television: { baseValue: 16000, weightKg: 9.0, co2Kg: 18.5 },
  'Charger / cables': { baseValue: 400, weightKg: 0.15, co2Kg: 0.6 },
  Battery: { baseValue: 500, weightKg: 0.25, co2Kg: 1.4 },
  'Other electronics': { baseValue: 3500, weightKg: 0.8, co2Kg: 2.5 },
};

const ROUTE_POINTS = {
  Recycle: 80,
  Donate: 100,
  Reuse: 60,
  Repair: 50,
};

export function estimateDevice({ device_type, condition, age_years = 2 }) {
  const profile = DEVICE_PROFILES[device_type] || DEVICE_PROFILES['Other electronics'];
  const ageFactor = Math.max(0.15, 1 - Number(age_years || 2) * 0.14);

  let condMultiplier = 0.6;
  let recommended_route = 'Reuse';
  let reason = 'Working devices extend their lifespan best through reuse or donation.';

  if (condition === 'Working') {
    condMultiplier = 0.65;
    recommended_route =
      device_type === 'Charger / cables' || device_type === 'Battery' ? 'Reuse' : 'Donate';
    reason =
      recommended_route === 'Donate'
        ? 'Your working device can directly support students or NGOs, or fetch good resale value.'
        : 'Still working! Reuse at home or swap in the community electronics library.';
  } else if (condition === 'Partially working') {
    condMultiplier = 0.28;
    recommended_route =
      device_type === 'Battery' || device_type === 'Charger / cables' ? 'Recycle' : 'Repair';
    reason =
      recommended_route === 'Repair'
        ? 'Partially working electronics often need an affordable battery, port, or screen repair.'
        : 'Damaged power accessories and batteries should be safely recycled at an authorized point.';
  } else {
    condMultiplier = 0.06;
    recommended_route = 'Recycle';
    reason =
      'Non-working devices contain recoverable metals and should go to an authorized e-waste recycler.';
  }

  const mid = Math.round(profile.baseValue * ageFactor * condMultiplier);
  const estimated_value_min = Math.max(50, Math.round((mid * 0.75) / 50) * 50);
  const estimated_value_max = Math.max(estimated_value_min + 100, Math.round((mid * 1.25) / 50) * 50);

  const reuse_ideas = getReuseIdeas(device_type, condition);
  const repair_tips = getRepairTips(device_type, condition);

  return {
    device_type,
    condition,
    age_years: Number(age_years || 2),
    estimated_value_min,
    estimated_value_max,
    recommended_route,
    reason,
    weight_kg: profile.weightKg,
    co2_saved_kg: profile.co2Kg,
    points_preview: ROUTE_POINTS[recommended_route] || 50,
    reuse_ideas,
    repair_tips,
  };
}

export function getRouteRewards(route, device_type, shredding_requested = false) {
  const profile = DEVICE_PROFILES[device_type] || DEVICE_PROFILES['Other electronics'];
  const basePoints = ROUTE_POINTS[route] || 50;
  const bonus = shredding_requested ? 20 : 0;
  return {
    points: basePoints + bonus,
    weight_kg: profile.weightKg,
    co2_saved_kg: profile.co2Kg,
  };
}

function getReuseIdeas(device_type, condition) {
  if (condition === 'Not working') {
    return [
      'Recover intact RAM, SSD, or display modules via a qualified technician or maker lab.',
      'Send remaining circuit boards to an authorized recycler for copper and gold recovery.',
    ];
  }
  const map = {
    Smartphone: [
      'Turn into a dedicated offline study timer, alarm clock, or MP3 player.',
      'Use as a home security camera or Wi-Fi hotspot device.',
      'List on Peer-to-Peer Community Swap or check Amazon/Flipkart exchange.',
    ],
    Laptop: [
      'Install lightweight Linux (e.g., Mint XFCE) for coding, browsing, or student notes.',
      'Convert into a home media server or shared family study workstation.',
      'Donate to a school digital classroom via e-Vidyaloka or Goonj.',
    ],
    Tablet: [
      'Use as a dedicated e-book / PDF textbook reader or digital recipe screen.',
      'Repurpose as a smart home dashboard or secondary monitor.',
    ],
  };
  return (
    map[device_type] || [
      'List in the Community Electronics Library for temporary student borrowing.',
      'Offer working peripherals to local makerspaces or campus labs.',
    ]
  );
}

function getRepairTips(device_type, condition) {
  if (condition === 'Working') {
    return ['Device is working — consider preventive cleaning or battery health check before resale/donation.'];
  }
  const map = {
    Smartphone: [
      'Swollen battery? Do not press or charge — take directly to a specialist.',
      'Charging issues are often lint in the port or a ₹400–₹900 daughterboard swap.',
    ],
    Laptop: [
      'Slow boot times are usually solved by an SSD upgrade rather than replacing the laptop.',
      'Overheating? Thermal paste replacement & fan cleaning restores performance.',
    ],
    Battery: [
      'Never repair or puncture damaged lithium batteries — route directly to authorized recycling.',
    ],
  };
  return (
    map[device_type] || [
      'Get a diagnostic quote from a nearby repair shop before deciding to discard.',
    ]
  );
}
