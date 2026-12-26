import type { Guide } from '../index.ts'

export const data: Guide = {
  result: 'Dina pass finns i en fil, och du kan ta med dem till en annan enhet.',
  steps: [
    {
      text: 'Dina pass finns i den här webbläsaren, på den här enheten. Det finns inget konto, så ingen annan har en kopia.',
    },
    {
      text: 'Öppna {nav.sessions} och tryck på {file.save}. På en telefon finns det i menyn ⋮ bredvid rubriken. Gör det efter varje dag på skjutbanan.',
      see: 'en fil vars namn slutar på .shotbook.json.',
    },
    {
      text: 'På en annan enhet öppnar du Shotbook, trycker på {file.open} och väljer den filen. På en telefon som redan har pass finns även det i menyn ⋮. **En fil med flera pass ersätter dem på enheten,** så spara dem först.',
    },
    {
      text: 'För ett enda pass trycker du på ⋮ bredvid det och sedan på {session.saveFile}. På en dator är det pilen ↓ bredvid. {file.open} lägger till en fil med ett pass bland dem på den andra enheten.',
    },
    {
      text: 'På en iPhone eller iPad lägger du Shotbook på hemskärmen: tryck på ”Dela” i Safari och sedan på ”Lägg till på hemskärmen”. **Safari kan ta bort dina pass om du inte är där på en vecka.** Det gör den inte med appen på hemskärmen. Den appen är tom från början, så öppna din fil där.',
    },
  ],
  more: {
    title: 'Bra att veta',
    points: [
      '**Utan anslutning:** efter ditt första besök öppnas Shotbook utan anslutning. Träffsökningen för foton laddas en gång: av sig själv strax efter att appen har öppnats, eller med ditt första foto.',
      '**Vill du visa någon ett resultat?** Öppna träffbilden, tryck på ⋮ högst upp och sedan på {result.picture}.',
      '**Fotona finns inte i filen.** De stannar på enheten där du tog dem.',
      '**Ett äldre Shotbook** ersätter alla sina pass, även med en fil med ett enda pass. Uppdatera det först.',
    ],
  },
  trouble: [
    '{save.notSaved} **står högst upp:** tryck på {save.toFile} innan du stänger sidan.',
    '**Ett privat fönster, eller en webbläsare som blockerar webbplatsdata,** behåller inget. Spara en fil innan du stänger det.',
    '**Du rensar webbläsarens data:** då försvinner även dina pass. Spara en fil först.',
  ],
}
