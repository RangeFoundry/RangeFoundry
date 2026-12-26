import type { PrivacyPolicy } from './privacy.ts'

export const de: PrivacyPolicy = {
  short:
    '**Kurz gesagt:** Deine Sitzungen und Fotos bleiben auf deinem Gerät. Es gibt kein Konto, keine Cookies, keine Werbung und keine Statistik darüber, was du tust. Beim Laden der App sieht unser Anbieter GitHub deine IP-Adresse.',
  scope: 'Diese Seite gilt für Shotbook und für die Startseite von RangeFoundry.',
  responsible: 'Verantwortlich',
  device: {
    title: 'Was auf deinem Gerät bleibt',
    text: [
      '**Deine Einträge:** Sitzungen, eigene Scheiben und die Fotos deiner Gruppen speichert dein Browser auf diesem Gerät. Wir bekommen sie nicht und können sie nicht sehen.',
      '**Deine Einstellungen:** zum Beispiel Sprache, Einheiten und Farben, und welche Hinweise du schon gesehen hast.',
      '**Die App selbst:** ihre Dateien und die Lochsuche, damit sie ohne Verbindung läuft.',
      'Ohne das könnte die App nicht tun, wofür du sie öffnest. Deshalb gibt es keine Abfrage dazu (§ 25 Abs. 2 Nr. 2 TDDDG).',
      'Es bleibt, bis du es löschst. Sitzungen, eigene Scheiben und Fotos kannst du in der App löschen, alles auf einmal mit den Websitedaten in deinem Browser. Manche Browser löschen es auch von selbst, wenn du länger nicht da warst.',
    ],
  },
  photos: {
    title: 'Kamera und Fotos',
    text: [
      'Die Kamera geht nur an, wenn du das willst, und dein Browser fragt dich beim ersten Mal. Fotos und die Lage deines Telefons wertet die App auf deinem Gerät aus, nicht auf einem Server.',
      'Wenn du eine Datei sicherst oder ein Ergebnis als Bild teilst, entscheidest du, wohin es geht.',
    ],
  },
  hosting: {
    title: 'Wenn die App lädt',
    text: [
      'Shotbook und die Startseite liegen bei GitHub Pages. Wenn du sie öffnest oder die App sich aktualisiert, bekommt GitHub deine IP-Adresse und übliche technische Angaben, zum Beispiel Zeitpunkt, angefragte Datei und Browser. GitHub speichert die IP-Adresse zur Sicherheit. Wir sehen diese Protokolle nicht.',
      '**Warum:** Ohne IP-Adresse kann kein Server antworten. Rechtsgrundlage ist unser berechtigtes Interesse, die App sicher und zuverlässig anzubieten (Art. 6 Abs. 1 Buchst. f DSGVO).',
      '**Wer sie bekommt:** GitHub B.V. in den Niederlanden, GitHub, Inc. in den USA, verbundene Unternehmen wie Microsoft und deren Dienstleister.',
      '**USA:** GitHub ist nach dem Datenschutzrahmen EU-USA zertifiziert. Für ihn hat die EU-Kommission ein angemessenes Schutzniveau festgestellt (Art. 45 DSGVO). Außerdem nutzt GitHub die Standardvertragsklauseln der EU (Art. 46 DSGVO). Beides ist in der Datenschutzerklärung von GitHub verlinkt.',
      '**Wie lange:** GitHub nennt keine feste Frist, sondern speichert so lange, wie es für den Zweck oder nach dem Gesetz nötig ist.',
    ],
  },
  hostPolicy: 'Datenschutzerklärung von GitHub (Englisch)',
  contact: {
    title: 'Wenn du dich bei uns meldest',
    text: [
      'Wir verwenden deine Nachricht und deine Kontaktdaten nur, um dir zu antworten. Das ist unser berechtigtes Interesse (Art. 6 Abs. 1 Buchst. f DSGVO). Dabei hilft uns unser E-Mail-Anbieter. Wir löschen beides, sobald die Sache erledigt ist und kein Gesetz verlangt, dass wir es behalten.',
    ],
  },
  links: {
    title: 'Links zu anderen Seiten',
    text: [
      'Links, zum Beispiel zu GitHub, Discord oder YouTube, übertragen erst etwas, wenn du sie öffnest. Dann gelten die Regeln der anderen Seite.',
    ],
  },
  rights: {
    title: 'Deine Rechte',
    text: [
      'Du kannst Auskunft über deine Daten verlangen, sie berichtigen oder löschen lassen und ihre Verarbeitung einschränken lassen. Wo das Gesetz es vorsieht, bekommst du sie auch in einem gängigen Format (Art. 15 bis 20 DSGVO). Eine E-Mail an uns genügt.',
      'Du kannst dich bei einer Datenschutzbehörde beschweren, zum Beispiel an deinem Wohnort (Art. 77 DSGVO).',
      'Du musst uns keine Daten geben. Ohne IP-Adresse kann die App aber nicht laden, und ohne Kontaktdaten können wir dir nicht antworten. Automatische Entscheidungen über dich gibt es nicht.',
    ],
  },
  objection: {
    title: 'Dein Recht auf Widerspruch',
    text: [
      '**Verarbeiten wir Daten aus berechtigtem Interesse, kannst du jederzeit widersprechen, aus Gründen, die sich aus deiner besonderen Situation ergeben (Art. 21 DSGVO).** Eine E-Mail an uns genügt. Wir hören dann damit auf, es sei denn, zwingende schutzwürdige Gründe wiegen schwerer oder wir brauchen die Daten für Rechtsansprüche.',
    ],
  },
  version: 'Stand: {date}',
}
