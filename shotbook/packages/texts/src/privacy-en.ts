import type { PrivacyPolicy } from './privacy.ts'

export const en: PrivacyPolicy = {
  title: 'Privacy policy',
  scope: {
    title: '1. Scope',
    text: [
      'This policy provides information pursuant to Art. 13 and 14 of the General Data Protection Regulation (GDPR) on the processing of personal data when the app Shotbook and the start page of RangeFoundry are used, when the controller is contacted, when the presences of RangeFoundry at other providers are used and when the project is sponsored.',
    ],
  },
  controller: {
    title: '2. Controller',
    text: ['The controller within the meaning of Art. 4(7) GDPR is:'],
  },
  hosting: {
    title: '3. Provision of the app and the start page (hosting)',
    text: [
      '**Data processed:** The app and the start page are provided through the service GitHub Pages. For technical reasons, each request for a file discloses to that service your IP address, the time of the request, the file requested and the information that your browser sends along, in particular on the browser, operating system, language and page visited before. According to GitHub, the IP address of visitors is logged and stored for security purposes.',
      'Files are also requested when the browser looks for a new version of the app, loads it, or loads components in advance for use without an internet connection. The app and the start page do not embed files from servers of other providers. The controller does not itself store the data mentioned and receives no access logs from GitHub.',
      '**Purposes:** delivery and updating of the app and the start page, use of the app without an internet connection, security of operation.',
      '**Legal basis:** Art. 6(1)(f) GDPR. The legitimate interest of the controller is to make the app and the start page available securely and reliably. This is not technically possible without processing the IP address.',
      '**Recipients:** GitHub B.V., Prins Bernhardplein 200, 1097 JB Amsterdam, Netherlands, and GitHub, Inc., 88 Colin P. Kelly Jr. St., San Francisco, CA 94107, USA; according to GitHub also affiliates, including Microsoft, and service providers of GitHub. Details of the processing by GitHub are set out in its privacy statement.',
      '**Transfer to third countries:** According to its own statement, GitHub also processes personal data in the USA and in other countries. For the USA there is an adequacy decision of the European Commission in favour of companies certified under the EU-U.S. Data Privacy Framework (Art. 45 GDPR, Implementing Decision (EU) 2023/1795); GitHub is certified under it. For transfers to countries without an adequacy decision, GitHub states that it generally relies on the standard contractual clauses of the European Commission (Art. 46(2)(c) GDPR, Implementing Decision (EU) 2021/914). The text of the clauses is linked below.',
      '**Storage period:** GitHub does not specify a fixed period. According to GitHub, the period depends on the purpose of the collection and on legal obligations.',
      '**Provision of the data:** It is neither a statutory nor a contractual requirement, nor a requirement necessary to enter into a contract. However, the app and the start page cannot be retrieved without transmission of the IP address.',
    ],
  },
  hostPolicy: 'Privacy statement of GitHub',
  clauses: 'Standard contractual clauses, Implementing Decision (EU) 2021/914',
  device: {
    title: '4. Storage on your device',
    text: [
      'The app stores the following information in the storage areas that your browser provides for this (IndexedDB, Local Storage, Session Storage, Cache Storage). The app and the start page do not set cookies.',
      '**Records:** sessions with the details you enter, such as date, place, conditions, hits, velocities and notes, your own target faces, weapons, ammunition with any load data you enter, and disciplines, and the photos of your groups. The purpose is to keep your records.',
      '**Settings:** the language, units, display and favourites chosen, notices already read or closed, the time of the last save and, until the tab is closed, the scroll positions of the views opened. The purpose is to provide the app in the state you have chosen.',
      '**Program files:** the files of the app including the hole search. The purpose is the use of the app without an internet connection.',
      '**Access to information of the browser:** The app reads information from your browser, such as the preferred language, the type of browser, whether there is a camera and the type of internet connection. The purpose is to adapt the app to your device. The app neither stores nor transmits this information; what the browser itself sends along when files are requested is described in section 3.',
      '**Legal basis:** Storage and access are governed by § 25 of the German Telecommunications Digital Services Data Protection Act (TDDDG). Consent under § 25(1) TDDDG is not required. Shotbook is offered as an app that keeps your records on the device and that can be used, including the hole search, without an internet connection; storage and access serve solely to provide this service, which you have expressly requested, and are strictly necessary for it (§ 25(2) no. 2 TDDDG). The information is not used for other purposes, in particular not for recognising users, for audience measurement or for advertising. In so far as storage and access also constitute processing of personal data by the controller, the legal basis is Art. 6(1)(f) GDPR; the legitimate interest is the provision of this service.',
      '**Recipients:** none. The app transmits the stored information neither to the controller nor to GitHub or other third parties. The controller has no access to it and therefore cannot view, rectify, erase or restore it. Whether your browser or operating system includes it in a backup or synchronisation depends on their settings.',
      '**Storage period:** The information remains stored until you delete it. You can delete sessions, your own target faces, weapons, ammunition and disciplines and photos in the app; an own target face, weapon, ammunition or discipline that has been deleted is no longer offered, but its details remain stored for groups already recorded. You delete all information by clearing the site data in your browser. The app deletes program files of older versions after an update. If an update changes the format of the stored data, the app additionally keeps the previous copy of your records on this device, so that they are not lost after a faulty update. That copy may also contain entries that you have deleted in the meantime. It is deleted the first time the app saves after 30 days have elapsed, or earlier if storage space runs short. Some browsers delete the information by themselves after a longer period without use.',
      '**Provision of the data:** It is voluntary. Without the storage, your records and settings are not available when you open the app again.',
    ],
  },
  photos: {
    title: '5. Camera, motion sensor, photos and files',
    text: [
      '**Camera:** The app accesses the camera only when you open the camera in the app and access is permitted in the browser. Sound is not recorded.',
      '**Motion sensor:** While the camera is open in the app, the app evaluates the tilt of the device in order to display hints on how to hold it. The values are not stored.',
      '**Photos:** The app evaluates photos you take or select on your device in order to detect the target and the bullet holes. Of the capture data (Exif) of a photo it uses only the time at which it was taken and the orientation of the picture. The picture stored for a group contains neither location nor camera data. A photo that you hand over to Shotbook from another app is held on the device until it is taken over; if it is not taken over, it is deleted at a later start of the app.',
      '**Files and result pictures:** The app processes files that you open on your device. If you save a file or share a result as a picture, you determine the place of storage or the recipient.',
      '**Purpose, legal basis, recipients and storage period:** The purpose is to carry out the function you have chosen. In all other respects section 4 applies. The use of these functions is voluntary; hits can also be entered without a camera or a photo.',
    ],
  },
  contact: {
    title: '6. Contact',
    text: [
      '**Data processed:** If you make contact by email or by another means given in the imprint, the controller processes your contact details and the content and time of your message.',
      '**Purpose:** handling and answering your request and, where necessary, the establishment, exercise or defence of legal claims.',
      '**Legal basis:** Art. 6(1)(f) GDPR. The legitimate interest of the controller is to handle requests addressed to them and to establish, exercise or defend legal claims. If you exercise rights under the GDPR, the legal basis is Art. 6(1)(c) GDPR in conjunction with Art. 12 GDPR.',
      '**Recipients:** the email providers used by the controller, Proton AG (Proton Mail), Route de la Galaise 32, 1228 Plan-les-Ouates, Geneva, Switzerland, and Hetzner Online GmbH, Industriestr. 25, 91710 Gunzenhausen, Germany.',
      '**Transfer to third countries:** The transfer to Proton AG in Switzerland is based on the adequacy decision of the European Commission for Switzerland (Art. 45 GDPR, Decision 2000/518/EC). According to Proton, the servers of Proton Mail are located exclusively in Switzerland, Germany and Norway. According to Hetzner, it processes the data within the European Union.',
      '**Storage period:** The data are erased as soon as your request has been dealt with conclusively, unless a statutory provision requires their retention or the data are needed for the establishment, exercise or defence of legal claims.',
      '**Provision of the data:** It is neither a statutory nor a contractual requirement, nor a requirement necessary to enter into a contract. However, your request cannot be answered without contact details.',
    ],
  },
  links: {
    title: '7. Links to other providers and own presences',
    text: [
      'The app and the start page contain links to pages of other providers, such as GitHub, Discord, YouTube and shooting sports federations. Only when you open a link does your browser connect to the provider concerned and transmit to it, in particular, your IP address. The processing by those providers is governed by their privacy policies.',
      '**Own presences:** RangeFoundry maintains presences at GitHub (addresses in section 3), Discord (Discord Netherlands BV, Schiphol Boulevard 195, 1118 BG Schiphol, Netherlands) and YouTube (Google Ireland Limited, Gordon House, Barrow Street, Dublin 4, Ireland). If you take part there or contact the controller through them, the controller processes your user name, your public profile details and the content and time of your contributions and messages. The purposes are handling your request, the further development of the software and moderation; the legal basis is Art. 6(1)(f) GDPR, and the legitimate interest lies in these purposes. Public contributions, such as bug reports at GitHub, can be viewed by anyone, contributions on the Discord server by its members. By way of derogation from section 6, these contributions remain stored for as long as they are needed to keep the development or the exchange traceable; your right to erasure (Art. 17 GDPR) remains unaffected. For messages that are not public, the storage period in section 6 applies in so far as the controller is able to erase them at the provider.',
      '**Sponsorship through GitHub Sponsors:** If you sponsor the project, the controller receives from GitHub details of your sponsorship, in particular user name, amount and time and, in so far as GitHub discloses them, name and email address. The purposes are the handling and the documentation of the sponsorship. The legal basis is Art. 6(1)(f) GDPR, and the legitimate interest lies in these purposes; in so far as tax obligations exist, the legal basis is Art. 6(1)(c) GDPR. The details are erased as soon as they are no longer needed for this and statutory retention periods have expired.',
    ],
  },
  automated: {
    title: '8. Automated decision-making',
    text: [
      'There is no automated decision-making, including profiling, within the meaning of Art. 22(1) and (4) GDPR.',
    ],
  },
  rights: {
    title: '9. Rights of the data subject',
    text: [
      'Under the conditions laid down by law, you have the right to obtain from the controller access to the personal data concerning you (Art. 15 GDPR), rectification (Art. 16 GDPR), erasure (Art. 17 GDPR) and restriction of processing (Art. 18 GDPR). A right to data portability (Art. 20 GDPR) exists only in so far as the processing is based on consent or on a contract and is carried out by automated means.',
      'To exercise these rights, a message to the contact details given in section 2 is sufficient. The controller does not hold the data logged by GitHub; you can also exercise rights relating to those data directly against GitHub.',
    ],
  },
  objection: {
    title: '10. Right to object',
    text: [
      '**You have the right to object, on grounds relating to your particular situation, at any time to processing of personal data concerning you which is based on Art. 6(1)(f) GDPR (Art. 21(1) GDPR).** The controller will then no longer process the personal data unless the controller demonstrates compelling legitimate grounds for the processing which override your interests, rights and freedoms, or the processing serves the establishment, exercise or defence of legal claims. The objection can be sent informally to the contact details given in section 2.',
    ],
  },
  complaint: {
    title: '11. Right to lodge a complaint with a supervisory authority',
    text: [
      'Without prejudice to other remedies, you have the right to lodge a complaint with a supervisory authority, in particular in the Member State of your habitual residence, place of work or place of the alleged infringement, if you consider that the processing of personal data relating to you infringes the GDPR (Art. 77 GDPR). The supervisory authority competent for the controller is:',
    ],
  },
  changes: {
    title: '12. Changes to this policy',
    text: [
      'This policy is amended where changes to the app, to the services used or to the law so require. The version published on this page at the time applies.',
    ],
  },
  version: 'As of {date}. The German version is binding.',
}
