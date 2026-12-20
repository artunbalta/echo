export * from './types.ts';
export * from './paths.ts';
export * from './classify.ts';
export * from './features.ts';
export * from './redact.ts';
export { classifyShell, scriptType, scriptDanger, type Part } from './shellclass.ts';
export { parseShell } from './shell/parse.ts';
export { secondOpinion } from './shell/agree.ts';
export * from './describe.ts';
export { openLook, packLook, type Look } from './lookback.ts';
// reviews.ts has a door of its own (`@forenod/taxonomy/reviews.ts`): its rules take a while to load, and a hook never needs them
