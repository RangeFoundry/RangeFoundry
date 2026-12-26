import type { Guide } from '../index.ts'

export const data: Guide = {
  result: 'Your sessions are in a file, and you can take them to another device.',
  steps: [
    {
      text: 'Open {nav.sessions} and tap {file.save}. Do this after every day at the range.',
      note: 'Your sessions are only in this browser, on this device. There is no account, so nobody else has a copy. On a phone, you find {file.save} in the ⋮ menu beside the title.',
      see: 'a file with a name that ends in .shotbook.json.',
      pictures: [{ name: 'menu' }],
    },
    {
      text: 'On another device, open Shotbook, tap {file.open} and choose that file.',
      note: '**A file with several sessions replaces those on the device,** so save them first. On a phone with sessions, you find {file.open} in the ⋮ menu too.',
      pictures: [{ name: 'transfer' }],
    },
    {
      text: 'For one session only, tap ⋮ beside it, then {session.saveFile}.',
      note: 'On a computer, that is the arrow ↓ beside it. {file.open} adds a file with one session to those on the other device.',
      pictures: [{ name: 'session' }],
    },
    {
      text: 'On an iPhone or iPad, put Shotbook on the Home Screen.',
      note: '**Safari can delete your sessions if you do not visit for a week.** It does not do this to Shotbook on the Home Screen. Open Shotbook in Safari, tap {install.action} at the top (the phone with an arrow) or in {nav.settings}, and follow the steps. On the Home Screen, Shotbook starts empty, so open your file in it.',
      pictures: [{ name: 'homeScreen' }],
    },
  ],
  more: {
    title: 'Good to know',
    points: [
      '**Offline?** After your first visit, Shotbook opens without a connection. The hole search for photos loads once: by itself soon after Shotbook opens, or with your first photo.',
      '**To show somebody a result,** open the group, tap ⋮ at the top and then {result.picture}.',
      '**On paper or as a PDF:** open a session, a group, a comparison or the results of a discipline and tap {print}. For a session or a group, it can be in the ⋮ menu. The print window can also save a PDF. Shotbook on the Home Screen of an iPhone or iPad cannot print. Save a file there, open it in Safari or on a computer, and print from there.',
      '**Photos are not in the file.** They stay on the device where you took them.',
      '**An older Shotbook** replaces all its sessions, even with a file of one session. Update it first.',
    ],
  },
  trouble: [
    '{save.notSaved} **is at the top.** Tap {save.toFile} before you close the page.',
    '**You use a private window, or a browser that blocks site data.** It keeps nothing. Save a file before you close it.',
    '**You want to clear the browser data.** This deletes your sessions too. Save a file first.',
  ],
}
