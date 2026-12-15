import type { Difficulty, Problem } from '../types/dsa';

export const DIFFICULTY_POINTS: Record<Difficulty, number> = {
  Easy: 10,
  Medium: 25,
  Hard: 50,
};

export interface StarTier {
  stars: number;
  label: string;
  minPoints: number;
  nextPoints: number | null;
}

const STAR_TIERS: StarTier[] = [
  { stars: 0, label: 'Starter', minPoints: 0, nextPoints: 10 },
  { stars: 1, label: 'Bronze Solver', minPoints: 10, nextPoints: 50 },
  { stars: 2, label: 'Silver Solver', minPoints: 50, nextPoints: 120 },
  { stars: 3, label: 'Gold Solver', minPoints: 120, nextPoints: 250 },
  { stars: 4, label: 'Platinum Solver', minPoints: 250, nextPoints: 500 },
  { stars: 5, label: 'Grandmaster', minPoints: 500, nextPoints: null },
];

export function getProblemPoints(difficulty: Difficulty): number {
  return DIFFICULTY_POINTS[difficulty] ?? 10;
}

export interface ScoreSummary {
  totalPoints: number;
  solvedStars: number;
  tier: StarTier;
  progressToNextPct: number;
}

export function calculateScoreSummary(problems: Problem[]): ScoreSummary {
  let totalPoints = 0;
  let solvedStars = 0;

  for (const p of problems) {
    if (p.status === 'Solved') {
      totalPoints += getProblemPoints(p.difficulty);
      solvedStars += 1;
    }
  }

  let tier = STAR_TIERS[0];
  for (const candidate of STAR_TIERS) {
    if (totalPoints >= candidate.minPoints) {
      tier = candidate;
    }
  }

  let progressToNextPct = 100;
  if (tier.nextPoints !== null) {
    const span = tier.nextPoints - tier.minPoints;
    const earnedInTier = totalPoints - tier.minPoints;
    progressToNextPct = Math.min(100, Math.max(0, Math.round((earnedInTier / span) * 100)));
  }

  return {
    totalPoints,
    solvedStars,
    tier,
    progressToNextPct,
  };
}
