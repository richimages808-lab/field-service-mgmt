/**
 * Pure company rate-card and catalog suggestion helpers shared across quoting and settings.
 */

function firstPositiveNumber(...candidates: any[]): number | null {
  for (const c of candidates) {
    const num = typeof c === 'number' ? c : parseFloat(String(c ?? ''));
    if (Number.isFinite(num) && num > 0) return num;
  }
  return null;
}

function firstNonNegativeNumber(...candidates: any[]): number | null {
  for (const c of candidates) {
    if (c === '' || c === null || c === undefined) continue;
    const num = typeof c === 'number' ? c : parseFloat(String(c));
    if (Number.isFinite(num) && num >= 0) return num;
  }
  return null;
}

/**
 * Resolve the effective hourly labor rate from a tech/org rate card or organization defaults.
 */
export function resolveOrgHourlyRate(rateCard?: any, orgData?: any, fallback = 100): number {
  return (
    firstPositiveNumber(
      rateCard?.baseHourlyRate,
      rateCard?.standardHourlyRate,
      orgData?.rateCard?.baseHourlyRate,
      orgData?.rateCard?.standardHourlyRate,
      orgData?.settings?.defaultHourlyRate,
      orgData?.workflow?.defaultLaborRate
    ) ?? fallback
  );
}

/**
 * Resolve the effective material markup percentage from rate card or organization defaults.
 */
export function resolveOrgMaterialMarkup(rateCard?: any, orgData?: any, fallback = 30): number {
  return (
    firstNonNegativeNumber(
      rateCard?.materialMarkup,
      orgData?.rateCard?.materialMarkup,
      orgData?.settings?.materialMarkup,
      orgData?.workflow?.defaultMaterialMarkup
    ) ?? fallback
  );
}

/**
 * Resolve the flat trip / travel fee from tech/org rate card or organization settings.
 */
export function resolveOrgTravelFee(rateCard?: any, orgData?: any): number {
  const directRateCard = typeof rateCard?.driveTimeCharge === 'number'
    ? rateCard.driveTimeCharge
    : (rateCard?.driveTimeCharge?.enabled ? (rateCard.driveTimeCharge.rate || 50) : rateCard?.driveTimeCost);

  const orgRateCard = typeof orgData?.rateCard?.driveTimeCharge === 'number'
    ? orgData.rateCard.driveTimeCharge
    : (orgData?.rateCard?.driveTimeCharge?.enabled ? (orgData.rateCard.driveTimeCharge.rate || 50) : orgData?.rateCard?.driveTimeCost);

  return (
    firstNonNegativeNumber(
      directRateCard,
      orgRateCard,
      orgData?.settings?.driveTimeCharge
    ) ?? 0
  );
}

/**
 * Return tailored quick prompt presets for AI service/rate auto-fill based on company trade.
 */
export function getTradeAutoFillPresets(industry?: string, businessType?: string): Array<{ label: string; prompt: string }> {
  const combined = `${industry || ''} ${businessType || ''}`.toLowerCase();

  if (/plumb|drain|sewer|water heater/.test(combined)) {
    return [
      { label: 'Typical Residential Plumbing', prompt: 'Typical residential plumbing service calls, drain snaking, faucet/toilet repairs, and water heater work' },
      { label: 'Drain & Main Line Clearing', prompt: 'Main sewer cleanout clearing, camera inspections, hydro-jetting, and sink/tub drain clogs' },
      { label: 'Water Heaters & Repipes', prompt: 'Standard & tankless water heater maintenance, flushes, replacements, and copper/PEX pipe leak repairs' },
      { label: 'Emergency After-Hours', prompt: 'Emergency shutoffs, burst pipe containment, after-hours dispatch fee, and backup clearing' },
    ];
  }
  if (/hvac|air condition|heating|cooling/.test(combined)) {
    return [
      { label: 'Typical Residential HVAC', prompt: 'AC diagnostics, seasonal precision tune-ups, capacitor/contactor swaps, and drain line flushes' },
      { label: 'AC Repairs & Parts', prompt: 'Common condenser repairs, dual-run capacitors, contactors, blower motors, and thermostat installs' },
      { label: 'Preventive Maintenance', prompt: 'Spring cooling & fall heating tune-ups, coil cleaning, filter swaps, and airflow checks' },
    ];
  }
  if (/electric|wiring|panel|lighting/.test(combined)) {
    return [
      { label: 'Typical Residential Electrical', prompt: 'Circuit troubleshooting, GFCI outlets, breaker replacements, switches, and ceiling fan installs' },
      { label: 'Panels & High Power', prompt: 'Breaker replacements, surge protectors, dedicated 240V circuits, and Level 2 EV charger installs' },
      { label: 'Lighting & Fixtures', prompt: 'Recessed lights, vanity/chandelier swaps, dimmer switches, and outdoor security lighting' },
    ];
  }

  return [
    { label: 'Typical Standard Jobs', prompt: `Typical diagnostic fees, flat-rate repairs, maintenance visits, and common parts for ${businessType || industry || 'our company'}` },
    { label: 'Diagnostics & Labor Rates', prompt: `Standard service call fee, hourly technician rates, and initial troubleshooting for ${businessType || industry || 'our trade'}` },
    { label: 'Common Parts & Materials', prompt: `Most frequently replaced parts, consumables, and standard hardware for ${businessType || industry || 'our field jobs'}` },
  ];
}
