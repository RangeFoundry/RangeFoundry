import type { PrivacyPolicy } from './privacy.ts'

export const en: PrivacyPolicy = {
  short:
    '**In short:** your sessions and photos stay on your device. There is no account, and there are no cookies, no ads and no statistics on what you do. When the app loads, our host GitHub sees your IP address.',
  scope: 'This page covers Shotbook and the start page of RangeFoundry.',
  responsible: 'Who is responsible',
  device: {
    title: 'What stays on your device',
    text: [
      '**Your entries:** your browser stores your sessions, your own target faces and the photos of your groups on this device. We do not get them and cannot see them.',
      '**Your settings:** for example language, units and colors, and which notes you have already seen.',
      '**The app itself:** its files and the hole search, so that it works without a connection.',
      'Without this the app could not do what you open it for. That is why it does not ask for consent (in German law: § 25(2) no. 2 TDDDG).',
      'It stays until you delete it. You can delete sessions, your own target faces and photos in the app, and everything at once by clearing the site data in your browser. Some browsers also delete it by themselves when you have not visited for a while.',
    ],
  },
  photos: {
    title: 'Camera and photos',
    text: [
      'The camera only starts when you want it to, and your browser asks you the first time. The app works on your photos, and on how you hold your phone, on your device and not on a server.',
      'When you save a file or share a result as a picture, you decide where it goes.',
    ],
  },
  hosting: {
    title: 'When the app loads',
    text: [
      'Shotbook and the start page are hosted on GitHub Pages. When you open them, or when the app updates itself, GitHub gets your IP address and the usual technical details, for example the time, the file asked for and the browser. GitHub stores the IP address for security. We do not see these logs.',
      '**Why:** without an IP address no server can answer. The legal basis is our legitimate interest in offering the app safely and reliably (Art. 6(1)(f) GDPR).',
      '**Who gets them:** GitHub B.V. in the Netherlands, GitHub, Inc. in the USA, affiliated companies such as Microsoft, and their service providers.',
      '**USA:** GitHub is certified under the EU-U.S. Data Privacy Framework. The EU Commission has found that this framework gives adequate protection (Art. 45 GDPR). GitHub also uses the standard contractual clauses of the EU (Art. 46 GDPR). The privacy statement of GitHub links to both.',
      '**How long:** GitHub names no fixed period. It stores data for as long as the purpose or the law requires.',
    ],
  },
  hostPolicy: 'Privacy statement of GitHub',
  contact: {
    title: 'When you contact us',
    text: [
      'We use your message and your contact details only to answer you. That is our legitimate interest (Art. 6(1)(f) GDPR). Our email provider helps us with it. We delete both once the matter is settled and no law requires us to keep them.',
    ],
  },
  links: {
    title: 'Links to other sites',
    text: [
      'Links, for example to GitHub, Discord or YouTube, send nothing until you open them. Then the rules of the other site apply.',
    ],
  },
  rights: {
    title: 'Your rights',
    text: [
      'You can ask which data we have about you, have them corrected or deleted, and have their use restricted. Where the law provides for it, you also get them in a common format (Art. 15 to 20 GDPR). An email to us is enough.',
      'You can complain to a data protection authority, for example where you live (Art. 77 GDPR).',
      'You do not have to give us any data. But the app cannot load without an IP address, and we cannot answer you without your contact details. There are no automated decisions about you.',
    ],
  },
  objection: {
    title: 'Your right to object',
    text: [
      '**Where we use data based on a legitimate interest, you can object at any time, on grounds relating to your particular situation (Art. 21 GDPR).** An email to us is enough. We then stop, unless compelling legitimate grounds outweigh yours or we need the data for legal claims.',
    ],
  },
  version: 'As of {date}. The German version counts.',
}
