// Illustrative one-pot water budget. Do not turn model thresholds into ADC values.
export function budget(day, dailyLoss, threshold, dose, reserve) {
  const capacity = 180;
  let water = 108,
    remaining = reserve,
    spill = 0,
    pulses = 0,
    last = false,
    skipped = 0;
  for (let i = 1; i <= day; i++) {
    water = Math.max(0, water - dailyLoss);
    last = false;
    if (100 * water < threshold * capacity) {
      if (remaining < dose) {
        skipped++;
        continue;
      }
      remaining -= dose;
      pulses++;
      last = true;
      spill += Math.max(0, water + dose - capacity);
      water = Math.min(capacity, water + dose);
    }
  }
  return { water, percent: Math.round((water * 100) / capacity), remaining, spill, pulses, last, skipped };
}
export function pose(index, views, tilt) {
  return { yaw: (360 * (index % views)) / views, elevation: index < views ? 0 : tilt };
}
