import type { Guide } from '../index.ts'

export const data: Guide = {
  result: 'Your sessions are in a file, and you can take them to another device.',
  steps: [
    {
      text: 'Your sessions are in this browser, on this device. There is no account, so nobody else has a copy.',
    },
    {
      text: 'Open {nav.sessions} and tap {file.save}. On a phone it is in the ⋮ menu beside the title. Do this after every day at the range.',
      see: 'a file with a name that ends in .shotbook.json.',
    },
    {
      text: 'On another device, open Shotbook, tap {file.open} and choose that file. On a phone with sessions, it is in the ⋮ menu too. **A file with several sessions replaces those on the device,** so save them first.',
    },
    {
      text: 'For one session only, tap ⋮ beside it, then {session.saveFile}. On a computer, that is the arrow ↓ beside it. {file.open} adds a file with one session to those on the other device.',
    },
    {
      text: 'On an iPhone or iPad, put Shotbook on the Home Screen: in Safari, tap Share, then Add to Home Screen. **Safari can delete your sessions if you do not visit for a week.** It does not do this to the app on the Home Screen. That app starts empty, so open your file there.',
    },
  ],
  more: {
    title: 'Good to know',
    points: [
      '**Offline:** after your first visit, Shotbook opens without a connection. The hole search for photos loads once: by itself soon after the app opens, or with your first photo.',
      '**To show somebody a result,** open the group, tap ⋮ at the top and then {result.picture}.',
      '**Photos are not in the file.** They stay on the device where you took them.',
      '**An older Shotbook** replaces all its sessions, even with a file of one session. Update it first.',
    ],
  },
  trouble: [
    '{save.notSaved} **is at the top:** tap {save.toFile} before you close the page.',
    '**A private window, or a browser that blocks site data,** keeps nothing. Save a file before you close it.',
    '**You clear the browser data:** this deletes your sessions too. Save a file first.',
  ],
}
