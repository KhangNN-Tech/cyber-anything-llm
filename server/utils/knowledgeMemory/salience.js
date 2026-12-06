const DECAY_FLOOR = 0.75;
const HALF_LIFE_DAYS = 45;
const MAX_SALIENCE = 5.0;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Compute effective retrieval Salience for a Material at a given point in time.
 * Unconfirmed (IDEA/PROPOSED) Materials decay smoothly when unused;
 * CONFIRMED or pinned Materials never drop below DECAY_FLOOR.
 *
 * @param {{ salience?: number, status?: string|null, pinned?: boolean, lastUsedAt?: Date|string|null, updatedAt?: Date|string|null, createdAt?: Date|string|null }} material
 * @param {Date} [now=new Date()]
 * @returns {number}
 */
function computeEffectiveSalience(material = {}, now = new Date()) {
  const base = Number.isFinite(material.salience) ? material.salience : 1.0;
  const refDate = new Date(
    material.lastUsedAt || material.updatedAt || material.createdAt || now
  );
  const elapsedDays = Math.max(0, (now.getTime() - refDate.getTime()) / MS_PER_DAY);
  const decayFactor = Math.pow(0.5, elapsedDays / HALF_LIFE_DAYS);
  const decayed = base * decayFactor;

  const isProtected = material.status === "CONFIRMED" || Boolean(material.pinned);
  if (isProtected) {
    return Math.max(DECAY_FLOOR, decayed);
  }
  return Math.max(0.05, decayed);
}

/**
 * Increase a Material's stored Salience on reinforcement (duplicate hit or useful recall).
 * @param {number} currentSalience
 * @param {number} [step=0.25]
 * @returns {number}
 */
function reinforceSalience(currentSalience = 1.0, step = 0.25) {
  const base = Number.isFinite(currentSalience) ? currentSalience : 1.0;
  return Number(Math.min(MAX_SALIENCE, base + step).toFixed(4));
}

module.exports = {
  DECAY_FLOOR,
  HALF_LIFE_DAYS,
  MAX_SALIENCE,
  computeEffectiveSalience,
  reinforceSalience,
};
