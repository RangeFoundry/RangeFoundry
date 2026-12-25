/** Who runs this copy of the app, from the build (README.md): the imprint and the texts on shared photos name them. Undefined in a build without an imprint. */
export const owner: string | undefined = import.meta.env.VITE_IMPRINT_NAME || undefined

/** What the texts that name the owner need. */
export const withOwner = { owner: owner ?? '' }
