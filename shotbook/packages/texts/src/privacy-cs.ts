import type { PrivacyPolicy } from './privacy.ts'

export const cs: PrivacyPolicy = {
  short:
    '**Stručně:** vaše střelby a fotky zůstávají ve vašem zařízení. Není tu žádný účet, žádné cookies, žádná reklama ani statistiky o tom, co děláte. Když se aplikace načítá, náš poskytovatel hostingu GitHub vidí vaši IP adresu.',
  scope: 'Tato stránka platí pro Shotbook a pro úvodní stránku RangeFoundry.',
  responsible: 'Správce údajů',
  device: {
    title: 'Co zůstává ve vašem zařízení',
    text: [
      '**Vaše záznamy:** prohlížeč ukládá do tohoto zařízení vaše střelby, vlastní terče a fotky vašich skupin. My je nedostáváme a nevidíme.',
      '**Vaše nastavení:** například jazyk, jednotky a barvy a to, která upozornění jste už viděli.',
      '**Samotná aplikace:** její soubory a hledání zásahů, aby fungovala bez připojení.',
      'Bez toho by aplikace nemohla dělat to, kvůli čemu ji otevíráte. Proto se neptá na souhlas (v německém právu § 25 odst. 2 č. 2 TDDDG).',
      'Vše zůstává, dokud to nesmažete. Střelby, vlastní terče a fotky můžete smazat v aplikaci, všechno najednou smazáním dat webu v prohlížeči. Některé prohlížeče to smažou i samy, když delší dobu nepřijdete.',
    ],
  },
  photos: {
    title: 'Fotoaparát a fotky',
    text: [
      'Fotoaparát se zapne, jen když chcete, a prohlížeč se vás napoprvé zeptá. Fotky a náklon telefonu aplikace vyhodnocuje ve vašem zařízení, ne na serveru.',
      'Když uložíte soubor nebo sdílíte výsledek jako obrázek, rozhodujete vy, kam půjde.',
    ],
  },
  hosting: {
    title: 'Když se aplikace načítá',
    text: [
      'Shotbook a úvodní stránka jsou umístěny na GitHub Pages. Když je otevřete nebo když se aplikace aktualizuje, GitHub dostane vaši IP adresu a obvyklé technické údaje, například čas, požadovaný soubor a prohlížeč. GitHub ukládá IP adresu kvůli bezpečnosti. My tyto záznamy nevidíme.',
      '**Proč:** bez IP adresy nemůže žádný server odpovědět. Právním základem je náš oprávněný zájem nabízet aplikaci bezpečně a spolehlivě (čl. 6 odst. 1 písm. f) GDPR).',
      '**Kdo je dostane:** GitHub B.V. v Nizozemsku, GitHub, Inc. v USA, propojené společnosti jako Microsoft a jejich poskytovatelé služeb.',
      '**USA:** GitHub je certifikován podle rámce EU–USA pro ochranu údajů. Evropská komise rozhodla, že tento rámec zajišťuje odpovídající ochranu (čl. 45 GDPR). GitHub používá také standardní smluvní doložky EU (čl. 46 GDPR). Na obojí odkazuje prohlášení GitHubu o ochraně soukromí.',
      '**Jak dlouho:** GitHub neuvádí pevnou dobu. Údaje uchovává, dokud to vyžaduje jejich účel nebo zákon.',
    ],
  },
  hostPolicy: 'Prohlášení GitHubu o ochraně soukromí (anglicky)',
  contact: {
    title: 'Když se nám ozvete',
    text: [
      'Vaši zprávu a kontaktní údaje používáme jen k tomu, abychom vám odpověděli. To je náš oprávněný zájem (čl. 6 odst. 1 písm. f) GDPR). Pomáhá nám s tím náš poskytovatel e-mailu. Obojí smažeme, jakmile je věc vyřízená a žádný zákon nám neukládá je uchovat.',
    ],
  },
  links: {
    title: 'Odkazy na jiné stránky',
    text: [
      'Odkazy, například na GitHub, Discord nebo YouTube, nic nepřenášejí, dokud je neotevřete. Pak platí pravidla dané stránky.',
    ],
  },
  rights: {
    title: 'Vaše práva',
    text: [
      'Můžete se zeptat, jaké údaje o vás máme, nechat je opravit nebo smazat a nechat omezit jejich zpracování. Kde to zákon stanoví, dostanete je také v běžném formátu (čl. 15 až 20 GDPR). Stačí e-mail.',
      'Můžete si stěžovat u úřadu pro ochranu osobních údajů, například tam, kde bydlíte (čl. 77 GDPR).',
      'Nemusíte nám dávat žádné údaje. Bez IP adresy se ale aplikace nenačte a bez kontaktních údajů vám nemůžeme odpovědět. Žádná automatická rozhodnutí o vás se nedělají.',
    ],
  },
  objection: {
    title: 'Vaše právo vznést námitku',
    text: [
      '**Když údaje zpracováváme na základě oprávněného zájmu, můžete kdykoli vznést námitku z důvodů týkajících se vaší konkrétní situace (čl. 21 GDPR).** Stačí e-mail. Pak s tím přestaneme, ledaže převáží závažné oprávněné důvody nebo údaje potřebujeme pro právní nároky.',
    ],
  },
  version: 'Verze ze dne {date}. Rozhodující je německé znění.',
}
