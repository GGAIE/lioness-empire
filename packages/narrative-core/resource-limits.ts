/** The authored political-resource ceiling (distinct from legacy politicalScore). */
export const POLITICAL_POINTS_MAX = 1000;
export const capPoliticalPoints = (value: number) => Math.min(POLITICAL_POINTS_MAX, value);
