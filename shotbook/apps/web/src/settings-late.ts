/** What Settings adds to the English texts. Not in the route file: a call there runs with the first screen, which then loads the texts too. */
import { addEnglish, enLicences } from '@rangefoundry/shotbook-texts'

addEnglish(enLicences)

/** Of the very commit this copy was built from, as the AGPL asks. */
export const sourceUrl = `https://github.com/RangeFoundry/RangeFoundry/tree/${import.meta.env.VITE_SOURCE_COMMIT || 'main'}/shotbook`
