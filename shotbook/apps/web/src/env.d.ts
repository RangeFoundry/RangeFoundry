interface ImportMetaEnv {
  /** Where shared photos are sent (apps/intake); a build without it offers no sharing and cannot delete. */
  readonly VITE_INTAKE_URL?: string
  /** The public key of the bot check, which the upload address needs. */
  readonly VITE_BOT_CHECK_KEY?: string
  /** `1`: no photo is sent, also none that waits; those already shared can still be deleted. */
  readonly VITE_SHARING_OFF?: string
  /** The imprint: who runs this copy of the app. Name, address and email go together, and sharing needs them. */
  readonly VITE_IMPRINT_NAME?: string
  readonly VITE_IMPRINT_ADDRESS?: string
  readonly VITE_IMPRINT_EMAIL?: string
  readonly VITE_IMPRINT_PHONE?: string
  readonly VITE_IMPRINT_BUSINESS_ID?: string
  /** The commit of this repository that is built, for the link to the source; `main` without it. */
  readonly VITE_SOURCE_COMMIT?: string
}
