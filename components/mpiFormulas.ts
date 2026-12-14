/**
 * Formules du MyRep Power Index — fonctions pures, sans dépendance à Supabase ni à
 * React Native (testables en Node, réutilisables côté serveur).
 */

export interface MPIComponents {
  loadKg: number;
  avgConcentricVelocity: number;
  bodyWeightKg: number;
  amplitudeFactor?: number; // 0-1, quality of ROM
  regularityFactor?: number; // 0-1, consistency of reps
}

export interface MPIScore {
  basic: number;
  advanced: number;
  percentile?: number;
}

// ============================================================================
// MPI CALCULATION
// ============================================================================

/**
 * Calculate Basic MPI
 * Formula: (Load × Velocity) / Body Weight
 */
export function calculateBasicMPI(components: MPIComponents): number {
  const { loadKg, avgConcentricVelocity, bodyWeightKg } = components;

  if (!bodyWeightKg || bodyWeightKg <= 0) {
    console.warn('Invalid body weight for MPI calculation');
    return 0;
  }

  if (!avgConcentricVelocity || avgConcentricVelocity <= 0) {
    console.warn('Invalid velocity for MPI calculation');
    return 0;
  }

  const mpi = (loadKg * avgConcentricVelocity) / bodyWeightKg;
  return Math.round(mpi * 1000) / 1000; // Round to 3 decimals
}

/**
 * Calculate Advanced MPI
 * Formula: (Load × Velocity × Amplitude × Regularity) / Body Weight
 */
export function calculateAdvancedMPI(components: MPIComponents): number {
  const {
    loadKg,
    avgConcentricVelocity,
    bodyWeightKg,
    amplitudeFactor = 1.0,
    regularityFactor = 1.0
  } = components;

  if (!bodyWeightKg || bodyWeightKg <= 0) {
    console.warn('Invalid body weight for MPI calculation');
    return 0;
  }

  if (!avgConcentricVelocity || avgConcentricVelocity <= 0) {
    console.warn('Invalid velocity for MPI calculation');
    return 0;
  }

  const mpi = (loadKg * avgConcentricVelocity * amplitudeFactor * regularityFactor) / bodyWeightKg;
  return Math.round(mpi * 1000) / 1000; // Round to 3 decimals
}

/**
 * Calculate complete MPI scores
 */
export function calculateMPIScores(components: MPIComponents): MPIScore {
  return {
    basic: calculateBasicMPI(components),
    advanced: calculateAdvancedMPI(components)
  };
}

// ============================================================================
// MPI FACTORS CALCULATION
// ============================================================================

/**
 * Calculate amplitude factor based on ROM percentage
 * Returns value between 0 and 1
 */
export function calculateAmplitudeFactor(romPercent: number): number {
  if (romPercent >= 95) return 1.0;
  if (romPercent >= 85) return 0.95;
  if (romPercent >= 75) return 0.85;
  if (romPercent >= 65) return 0.75;
  return 0.6;
}

/**
 * Calculate regularity factor based on rep-to-rep consistency
 * Returns value between 0 and 1
 */
export function calculateRegularityFactor(repVelocities: number[]): number {
  if (repVelocities.length < 2) return 1.0;

  const mean = repVelocities.reduce((a, b) => a + b, 0) / repVelocities.length;
  const variance = repVelocities.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / repVelocities.length;
  const stdDev = Math.sqrt(variance);
  const coefficientOfVariation = (stdDev / mean) * 100;

  // Lower CV = higher consistency
  if (coefficientOfVariation < 5) return 1.0;
  if (coefficientOfVariation < 10) return 0.95;
  if (coefficientOfVariation < 15) return 0.85;
  if (coefficientOfVariation < 20) return 0.75;
  return 0.6;
}

