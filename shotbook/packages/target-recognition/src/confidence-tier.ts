/** The confidence tier edge: a proposal below it is a maybe, at or above it sure; the learned detector maps the manifest's `sure` peak onto it. */
export const MAYBE_BELOW = 0.5
/** The most confidence of a mark that a further look added: it is never sure. */
export const UNSURE: number = MAYBE_BELOW - 0.001
