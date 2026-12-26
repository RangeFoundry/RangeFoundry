/** What the imprint covers, in each language, apart from the other texts so that only its page loads it. Another copy of the app needs other words. */
import type { Language } from './text.ts'

export const imprintScope: Record<Language, string> = {
  en: 'This imprint applies to the app Shotbook, the start page rangefoundry.github.io and the presences of RangeFoundry at GitHub, Discord and YouTube.',
  de: 'Dieses Impressum gilt für die App Shotbook, die Startseite rangefoundry.github.io und die Auftritte von RangeFoundry bei GitHub, Discord und YouTube.',
  fr: 'Les présentes mentions légales s’appliquent à l’app Shotbook, à la page d’accueil rangefoundry.github.io et aux présences de RangeFoundry chez GitHub, Discord et YouTube.',
  it: 'Le presenti note legali si applicano all’app Shotbook, alla pagina iniziale rangefoundry.github.io e alle presenze di RangeFoundry presso GitHub, Discord e YouTube.',
  es: 'El presente aviso legal se aplica a la aplicación Shotbook, a la página de inicio rangefoundry.github.io y a las presencias de RangeFoundry en GitHub, Discord y YouTube.',
  cs: 'Tyto údaje o provozovateli platí pro aplikaci Shotbook, úvodní stránku rangefoundry.github.io a prezentace RangeFoundry u poskytovatelů GitHub, Discord a YouTube.',
  pl: 'Niniejsza nota prawna dotyczy aplikacji Shotbook, strony startowej rangefoundry.github.io oraz profili RangeFoundry w serwisach GitHub, Discord i YouTube.',
  sv: 'Dessa uppgifter om utgivaren gäller för appen Shotbook, startsidan rangefoundry.github.io och RangeFoundrys sidor hos GitHub, Discord och YouTube.',
}
