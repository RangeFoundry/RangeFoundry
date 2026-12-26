import type { PrivacyPolicy } from './privacy.ts'

export const sv: PrivacyPolicy = {
  short:
    '**I korthet:** dina pass och foton stannar på din enhet. Det finns inget konto, inga kakor, ingen reklam och ingen statistik över vad du gör. När appen läses in ser vårt webbhotell GitHub din IP-adress.',
  scope: 'Den här sidan gäller Shotbook och RangeFoundrys startsida.',
  responsible: 'Personuppgiftsansvarig',
  device: {
    title: 'Det som stannar på din enhet',
    text: [
      '**Dina uppgifter:** webbläsaren sparar dina pass, egna tavlor och fotona av dina träffbilder på den här enheten. Vi får dem inte och kan inte se dem.',
      '**Dina inställningar:** till exempel språk, enheter och färger, och vilka tips du redan har sett.',
      '**Själva appen:** dess filer och träffsökningen, så att den fungerar utan anslutning.',
      'Utan detta kan appen inte göra det du öppnar den för. Därför frågar den inte om samtycke (i tysk lag: 25 § andra stycket 2 TDDDG).',
      'Det finns kvar tills du tar bort det. Pass, egna tavlor och foton kan du ta bort i appen, och allt på en gång genom att rensa webbplatsdata i webbläsaren. Vissa webbläsare tar också bort det själva om du inte har varit där på ett tag.',
    ],
  },
  photos: {
    title: 'Kamera och foton',
    text: [
      'Kameran startar bara när du vill, och webbläsaren frågar dig första gången. Appen bearbetar foton och hur du håller telefonen på din enhet, inte på en server.',
      'När du sparar en fil eller delar ett resultat som bild bestämmer du vart det tar vägen.',
    ],
  },
  hosting: {
    title: 'När appen läses in',
    text: [
      'Shotbook och startsidan ligger på GitHub Pages. När du öppnar dem, eller när appen uppdateras, får GitHub din IP-adress och vanliga tekniska uppgifter, till exempel tidpunkt, begärd fil och webbläsare. GitHub sparar IP-adressen av säkerhetsskäl. Vi ser inte de loggarna.',
      '**Varför:** utan en IP-adress kan ingen server svara. Den rättsliga grunden är vårt berättigade intresse av att erbjuda appen säkert och tillförlitligt (artikel 6.1 f GDPR).',
      '**Vilka får dem:** GitHub B.V. i Nederländerna, GitHub, Inc. i USA, koncernbolag som Microsoft och deras tjänsteleverantörer.',
      '**USA:** GitHub är certifierat enligt ramen för dataskydd mellan EU och Förenta staterna. EU-kommissionen har slagit fast att den ger ett tillräckligt skydd (artikel 45 GDPR). GitHub använder också EU:s standardavtalsklausuler (artikel 46 GDPR). GitHubs integritetspolicy länkar till båda.',
      '**Hur länge:** GitHub anger ingen fast tid. De sparar uppgifterna så länge syftet eller lagen kräver det.',
    ],
  },
  hostPolicy: 'GitHubs integritetspolicy (på engelska)',
  contact: {
    title: 'När du kontaktar oss',
    text: [
      'Vi använder ditt meddelande och dina kontaktuppgifter bara för att svara dig. Det är vårt berättigade intresse (artikel 6.1 f GDPR). Vår e-postleverantör hjälper oss med det. Vi tar bort båda när ärendet är klart och ingen lag kräver att vi sparar dem.',
    ],
  },
  links: {
    title: 'Länkar till andra sidor',
    text: [
      'Länkar, till exempel till GitHub, Discord eller YouTube, skickar ingenting förrän du öppnar dem. Då gäller den andra sidans regler.',
    ],
  },
  rights: {
    title: 'Dina rättigheter',
    text: [
      'Du kan fråga vilka uppgifter vi har om dig, få dem rättade eller raderade och få användningen begränsad. Där lagen ger dig rätt till det får du dem också i ett vanligt format (artiklarna 15–20 GDPR). Det räcker med ett mejl.',
      'Du kan klaga hos en dataskyddsmyndighet, till exempel där du bor (artikel 77 GDPR).',
      'Du behöver inte ge oss några uppgifter. Men utan en IP-adress kan appen inte läsas in, och utan kontaktuppgifter kan vi inte svara dig. Inga automatiska beslut fattas om dig.',
    ],
  },
  objection: {
    title: 'Din rätt att invända',
    text: [
      '**När vi använder uppgifter med stöd av ett berättigat intresse kan du när som helst invända, av skäl som rör din specifika situation (artikel 21 GDPR).** Det räcker med ett mejl. Då slutar vi, om inte tvingande berättigade skäl väger tyngre eller vi behöver uppgifterna för rättsliga anspråk.',
    ],
  },
  version: 'Version från {date}. Den tyska versionen gäller.',
}
