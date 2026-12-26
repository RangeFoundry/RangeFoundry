import type { Guide } from '../index.ts'

export const data: Guide = {
  result: 'Dina pass finns i en fil, och du kan ta med dem till en annan enhet.',
  steps: [
    {
      text: 'Öppna {nav.sessions} och tryck på {file.save}. Gör det efter varje dag på skjutbanan.',
      note: 'Dina pass finns bara i den här webbläsaren, på den här enheten. Det finns inget konto, så ingen annan har en kopia. På en telefon finns {file.save} i menyn ⋮ bredvid rubriken.',
      see: 'en fil vars namn slutar på .shotbook.json.',
      pictures: [{ name: 'menu' }],
    },
    {
      text: 'På en annan enhet öppnar du Shotbook, trycker på {file.open} och väljer den filen.',
      note: '**En fil med flera pass ersätter passen på enheten,** så spara dem först. Har du redan pass på telefonen finns även {file.open} i menyn ⋮.',
      pictures: [{ name: 'transfer' }],
    },
    {
      text: 'För ett enda pass trycker du på ⋮ bredvid det och sedan på {session.saveFile}.',
      note: 'På en dator är det pilen ↓ bredvid passet. Öppnar du filen med {file.open} på den andra enheten läggs passet till bland dem som redan finns där.',
      pictures: [{ name: 'session' }],
    },
    {
      text: 'På en iPhone eller iPad lägger du Shotbook på hemskärmen.',
      note: '**Safari kan ta bort dina pass om du inte öppnar Shotbook på en vecka.** Det gör den inte med Shotbook på hemskärmen. Öppna Shotbook i Safari, tryck på {install.action} högst upp (telefonen med en pil) eller under {nav.settings} och följ stegen. På hemskärmen är Shotbook tomt från början, så öppna din fil där.',
      pictures: [{ name: 'homeScreen' }],
    },
  ],
  more: {
    title: 'Bra att veta',
    points: [
      '**Utan anslutning?** Efter ditt första besök öppnas Shotbook utan anslutning. Träffsökningen för foton laddas en gång: av sig själv strax efter att Shotbook har öppnats, eller med ditt första foto.',
      '**Vill du visa någon ett resultat?** Öppna träffbilden, tryck på ⋮ högst upp och sedan på {result.picture}.',
      '**På papper eller som PDF:** öppna ett pass, en träffbild, en jämförelse eller resultaten i en gren och tryck på {print}. För ett pass eller en träffbild kan det finnas i menyn ⋮. I utskriftsfönstret kan du också spara en PDF. Shotbook på hemskärmen på en iPhone eller iPad kan inte skriva ut. Spara en fil där, öppna den i Safari eller på en dator och skriv ut därifrån.',
      '**Fotona finns inte i filen.** De stannar på enheten där du tog dem.',
      '**En äldre version av Shotbook** ersätter alla sina pass, även när filen bara har ett enda pass. Uppdatera den först.',
    ],
  },
  trouble: [
    '{save.notSaved} **står högst upp.** Tryck på {save.toFile} innan du stänger sidan.',
    '**Du använder ett privat fönster, eller en webbläsare som blockerar webbplatsdata.** Där sparas inget. Spara en fil innan du stänger det.',
    '**Du vill rensa webbläsarens data.** Då försvinner även dina pass. Spara en fil först.',
  ],
}
