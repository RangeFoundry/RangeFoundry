/** The values a strip can pin. Apart from `Stats`, as the settings read them at the start. */

/** The values of `GroupStats`, in order. */
export const groupStatKeys = ['shots', 'score', 'extremeSpread', 'meanRadius', 'cep', 'size', 'offset'] as const
export type GroupStatKey = (typeof groupStatKeys)[number]

/** The values of `VelocityStats`, in order. */
export const velocityStatKeys = ['velocityMean', 'velocitySd', 'velocityEs'] as const
export type VelocityStatKey = (typeof velocityStatKeys)[number]
