import type { PrivacyPolicy } from './privacy.ts'

export const cs: PrivacyPolicy = {
  title: 'Zásady ochrany soukromí',
  scope: {
    title: '1. Oblast působnosti',
    text: [
      'Tyto zásady informují podle čl. 13 a 14 obecného nařízení o ochraně osobních údajů (GDPR) o zpracování osobních údajů při používání aplikace Shotbook a úvodní stránky RangeFoundry, při navázání kontaktu, při používání prezentací RangeFoundry u jiných poskytovatelů a při finanční podpoře.',
    ],
  },
  controller: {
    title: '2. Správce',
    text: ['Správcem ve smyslu čl. 4 bodu 7 GDPR je:'],
  },
  hosting: {
    title: '3. Poskytování aplikace a úvodní stránky (hosting)',
    text: [
      '**Zpracovávané údaje:** Aplikace a úvodní stránka jsou poskytovány prostřednictvím služby GitHub Pages. Při každém vyžádání souboru jsou této službě z technických důvodů sděleny vaše IP adresa, čas vyžádání, vyžádaný soubor a údaje, které odesílá váš prohlížeč, zejména o prohlížeči, operačním systému, jazyce a dříve navštívené stránce. Podle údajů společnosti GitHub se IP adresa návštěvníků zaznamenává a ukládá pro účely bezpečnosti.',
      'Soubory se vyžadují také tehdy, když prohlížeč hledá novou verzi aplikace, načítá ji nebo předem načítá součásti pro používání bez připojení k internetu. Aplikace a úvodní stránka nevkládají soubory ze serverů jiných poskytovatelů. Správce uvedené údaje sám neukládá a od společnosti GitHub nedostává žádné záznamy o přístupech.',
      '**Účely:** poskytování a aktualizace aplikace a úvodní stránky, používání aplikace bez připojení k internetu, bezpečnost provozu.',
      '**Právní základ:** čl. 6 odst. 1 písm. f) GDPR. Oprávněný zájem správce spočívá v bezpečném a spolehlivém poskytování aplikace a úvodní stránky. Bez zpracování IP adresy to není technicky možné.',
      '**Příjemci:** GitHub B.V., Prins Bernhardplein 200, 1097 JB Amsterdam, Nizozemsko, a GitHub, Inc., 88 Colin P. Kelly Jr. St., San Francisco, CA 94107, USA; podle údajů společnosti GitHub také přidružené společnosti, včetně společnosti Microsoft, a poskytovatelé služeb společnosti GitHub. Podrobnosti o zpracování společností GitHub obsahuje její prohlášení o ochraně soukromí.',
      '**Předání do třetích zemí:** GitHub podle vlastních údajů zpracovává osobní údaje také v USA a v dalších zemích. Pro USA existuje rozhodnutí Evropské komise o odpovídající ochraně ve prospěch společností certifikovaných podle rámce EU–USA pro ochranu údajů (čl. 45 GDPR, prováděcí rozhodnutí (EU) 2023/1795); GitHub je podle něj certifikován. Pro předání do zemí bez rozhodnutí o odpovídající ochraně používá GitHub podle vlastních údajů zpravidla standardní smluvní doložky Evropské komise (čl. 46 odst. 2 písm. c) GDPR, prováděcí rozhodnutí (EU) 2021/914). Na znění doložek vede odkaz níže.',
      '**Doba uložení:** GitHub neuvádí pevnou lhůtu. Podle údajů společnosti GitHub závisí doba na účelu shromáždění a na zákonných povinnostech.',
      '**Poskytnutí údajů:** Není zákonným ani smluvním požadavkem ani požadavkem nutným pro uzavření smlouvy. Bez přenosu IP adresy však aplikaci ani úvodní stránku nelze načíst.',
    ],
  },
  hostPolicy: 'Prohlášení společnosti GitHub o ochraně soukromí (anglicky)',
  clauses: 'Standardní smluvní doložky, prováděcí rozhodnutí (EU) 2021/914',
  device: {
    title: '4. Ukládání ve vašem zařízení',
    text: [
      'Aplikace ukládá následující informace do úložišť, která k tomu má váš prohlížeč (IndexedDB, Local Storage, Session Storage, Cache Storage). Aplikace ani úvodní stránka neukládají soubory cookie.',
      '**Záznamy:** střelby s vašimi údaji, například datem, místem, podmínkami, zásahy, rychlostmi a poznámkami, vlastní terče, zbraně, střelivo včetně vámi zadaných laboračních údajů a disciplíny a fotografie vašich skupin. Účelem je vedení vašich záznamů.',
      '**Nastavení:** zvolený jazyk, jednotky, zobrazení a oblíbené položky, již přečtená nebo zavřená upozornění, čas posledního uložení a do zavření karty také pozice posunu otevřených zobrazení. Účelem je poskytování aplikace ve stavu, který jste zvolili.',
      '**Soubory programu:** soubory aplikace včetně hledání zásahů. Účelem je používání aplikace bez připojení k internetu.',
      '**Přístup k údajům prohlížeče:** Aplikace zjišťuje údaje vašeho prohlížeče, například preferovaný jazyk, druh prohlížeče, přítomnost fotoaparátu a druh připojení k internetu. Účelem je přizpůsobení aplikace vašemu zařízení. Aplikace tyto údaje neukládá ani nepřenáší; co při vyžádání souborů odesílá sám prohlížeč, je popsáno v oddílu 3.',
      '**Právní základ:** Ukládání a přístup se řídí § 25 německého zákona o ochraně údajů v telekomunikacích a digitálních službách (TDDDG). Souhlas podle § 25 odst. 1 TDDDG není nutný. Shotbook se nabízí jako aplikace, která vede vaše záznamy v zařízení a kterou lze včetně hledání zásahů používat bez připojení k internetu; ukládání a přístup slouží výhradně k poskytování této služby, kterou si výslovně přejete, a jsou k tomu nezbytně nutné (§ 25 odst. 2 č. 2 TDDDG). K jiným účelům, zejména k rozpoznávání uživatelů, k měření návštěvnosti nebo k reklamě, se informace nepoužívají. Pokud je ukládání a přístup zároveň zpracováním osobních údajů správcem, je právním základem čl. 6 odst. 1 písm. f) GDPR; oprávněný zájem spočívá v poskytování této služby.',
      '**Příjemci:** žádní. Aplikace nepřenáší uložené informace správci, společnosti GitHub ani jiným třetím stranám. Správce k nim nemá přístup, a proto je nemůže zobrazit, opravit, vymazat ani obnovit. Zda je váš prohlížeč nebo operační systém zahrne do zálohy nebo synchronizace, závisí na jejich nastavení.',
      '**Doba uložení:** Informace zůstávají uloženy, dokud je nevymažete. Střelby, vlastní terče, zbraně, střelivo a disciplíny a fotografie můžete vymazat v aplikaci; vymazaný vlastní terč, vymazaná vlastní zbraň, vymazané vlastní střelivo nebo vymazaná vlastní disciplína se již nenabízí, jejich údaje však zůstávají uloženy pro již zaznamenané skupiny. Všechny informace vymažete s daty webů ve svém prohlížeči. Soubory programu starších verzí aplikace po aktualizaci maže. Změní-li aktualizace formát uložených dat, aplikace navíc uchovává v tomto zařízení předchozí kopii vašich záznamů, aby se po chybné aktualizaci neztratily. Tato kopie může obsahovat i položky, které jste mezitím vymazali. Vymaže se při prvním uložení po uplynutí 30 dnů, při nedostatku úložného prostoru i dříve. Některé prohlížeče mažou informace po delší době nepoužívání samy.',
      '**Poskytnutí údajů:** Je dobrovolné. Bez uložení nejsou vaše záznamy a nastavení při pozdějším otevření k dispozici.',
    ],
  },
  photos: {
    title: '5. Fotoaparát, pohybový senzor, fotografie a soubory',
    text: [
      '**Fotoaparát:** Aplikace přistupuje k fotoaparátu jen tehdy, když v aplikaci otevřete fotografování a přístup je v prohlížeči povolen. Zvuk se nezaznamenává.',
      '**Pohybový senzor:** Dokud je fotoaparát v aplikaci otevřený, vyhodnocuje aplikace náklon zařízení, aby mohla zobrazovat pokyny k jeho držení. Hodnoty se neukládají.',
      '**Fotografie:** Aplikace vyhodnocuje pořízené a vybrané fotografie ve vašem zařízení, aby rozpoznala terč a zásahy. Z údajů o pořízení (Exif) fotografie používá jen čas pořízení a orientaci obrázku. Obrázek uložený ke skupině neobsahuje údaje o poloze ani o fotoaparátu. Fotografie, kterou předáte aplikaci Shotbook z jiné aplikace, se do převzetí dočasně ukládá v zařízení; není-li převzata, vymaže se při pozdějším spuštění aplikace.',
      '**Soubory a obrázky výsledků:** Soubory, které otevřete, zpracovává aplikace ve vašem zařízení. Když uložíte soubor nebo sdílíte výsledek jako obrázek, určujete místo uložení nebo příjemce vy.',
      '**Účel, právní základ, příjemci a doba uložení:** Účelem je provedení funkce, kterou jste zvolili. V ostatním platí oddíl 4. Používání těchto funkcí je dobrovolné; zásahy lze zadat i bez fotoaparátu a bez fotografie.',
    ],
  },
  contact: {
    title: '6. Navázání kontaktu',
    text: [
      '**Zpracovávané údaje:** Obrátíte-li se na správce e-mailem nebo jiným způsobem uvedeným na stránce Provozovatel, zpracovává správce vaše kontaktní údaje a obsah a čas vašeho sdělení.',
      '**Účel:** vyřízení a zodpovězení vaší žádosti a v případě potřeby určení, výkon nebo obhajoba právních nároků.',
      '**Právní základ:** čl. 6 odst. 1 písm. f) GDPR. Oprávněný zájem správce spočívá ve vyřizování žádostí, které jsou mu určeny, a v určení, výkonu nebo obhajobě právních nároků. Uplatňujete-li práva podle GDPR, je právním základem čl. 6 odst. 1 písm. c) GDPR ve spojení s čl. 12 GDPR.',
      '**Příjemci:** poskytovatelé e-mailu, které správce používá: Proton AG (Proton Mail), Route de la Galaise 32, 1228 Plan-les-Ouates, Ženeva, Švýcarsko, a Hetzner Online GmbH, Industriestr. 25, 91710 Gunzenhausen, Německo.',
      '**Předání do třetích zemí:** Předání společnosti Proton AG ve Švýcarsku je založeno na rozhodnutí Evropské komise o odpovídající ochraně pro Švýcarsko (čl. 45 GDPR, rozhodnutí 2000/518/ES). Podle údajů společnosti Proton se servery služby Proton Mail nacházejí výhradně ve Švýcarsku, v Německu a v Norsku. Společnost Hetzner podle vlastních údajů zpracovává údaje v rámci Evropské unie.',
      '**Doba uložení:** Údaje se vymažou, jakmile je vaše žádost s konečnou platností vyřízena, ledaže právní předpis vyžaduje jejich uchování nebo jsou údaje potřebné pro určení, výkon nebo obhajobu právních nároků.',
      '**Poskytnutí údajů:** Není zákonným ani smluvním požadavkem ani požadavkem nutným pro uzavření smlouvy. Bez kontaktních údajů však na vaši žádost nelze odpovědět.',
    ],
  },
  links: {
    title: '7. Odkazy na jiné poskytovatele a vlastní prezentace',
    text: [
      'Aplikace a úvodní stránka obsahují odkazy na stránky jiných poskytovatelů, například GitHub, Discord, YouTube a střelecké svazy. Teprve když odkaz otevřete, naváže váš prohlížeč spojení s příslušným poskytovatelem a předá mu zejména vaši IP adresu. Zpracování těmito poskytovateli se řídí jejich zásadami ochrany údajů.',
      '**Vlastní prezentace:** RangeFoundry má prezentace u poskytovatelů GitHub (adresy v oddílu 3), Discord (Discord Netherlands BV, Schiphol Boulevard 195, 1118 BG Schiphol, Nizozemsko) a YouTube (Google Ireland Limited, Gordon House, Barrow Street, Dublin 4, Irsko). Pokud se tam zapojíte nebo se jejich prostřednictvím obrátíte na správce, zpracovává správce vaše uživatelské jméno, veřejné údaje vašeho profilu a obsah a čas vašich příspěvků a sdělení. Účelem je vyřízení vaší žádosti, další vývoj softwaru a moderování; právním základem je čl. 6 odst. 1 písm. f) GDPR, oprávněný zájem spočívá v těchto účelech. Veřejné příspěvky, například hlášení chyb na GitHubu, si může prohlížet kdokoli, příspěvky na serveru Discord jeho členové. Odchylně od oddílu 6 zůstávají tyto příspěvky uloženy, dokud jsou potřebné pro doložení průběhu vývoje nebo výměny názorů; vaše právo na výmaz (čl. 17 GDPR) tím není dotčeno. Pro neveřejná sdělení platí doba uložení podle oddílu 6, pokud je správce může u poskytovatele vymazat.',
      '**Podpora přes GitHub Sponsors:** Pokud projekt finančně podpoříte, obdrží správce od společnosti GitHub údaje o vaší podpoře, zejména uživatelské jméno, částku a čas a, pokud je GitHub sdělí, také jméno a e-mailovou adresu. Účelem je vyřízení a doložení podpory. Právním základem je čl. 6 odst. 1 písm. f) GDPR, oprávněný zájem spočívá v těchto účelech; pokud existují daňové povinnosti, je právním základem čl. 6 odst. 1 písm. c) GDPR. Údaje se vymažou, jakmile k tomu již nejsou potřebné a uplynuly zákonné lhůty pro uchovávání.',
    ],
  },
  automated: {
    title: '8. Automatizované rozhodování',
    text: ['K automatizovanému rozhodování, včetně profilování, ve smyslu čl. 22 odst. 1 a 4 GDPR nedochází.'],
  },
  rights: {
    title: '9. Práva subjektů údajů',
    text: [
      'Za podmínek stanovených právními předpisy máte vůči správci právo na přístup k osobním údajům, které se vás týkají (čl. 15 GDPR), na opravu (čl. 16 GDPR), na výmaz (čl. 17 GDPR) a na omezení zpracování (čl. 18 GDPR). Právo na přenositelnost údajů (čl. 20 GDPR) existuje jen tehdy, pokud je zpracování založeno na souhlasu nebo na smlouvě a provádí se automatizovaně.',
      'K jejich uplatnění stačí sdělení na kontaktní údaje uvedené v oddílu 2. Údaje zaznamenané společností GitHub správce nemá k dispozici; práva k těmto údajům můžete uplatnit i přímo vůči společnosti GitHub.',
    ],
  },
  objection: {
    title: '10. Právo vznést námitku',
    text: [
      '**Z důvodů týkajících se vaší konkrétní situace máte právo kdykoli vznést námitku proti zpracování osobních údajů, které se vás týkají, na základě čl. 6 odst. 1 písm. f) GDPR (čl. 21 odst. 1 GDPR).** Správce pak osobní údaje dále nezpracovává, pokud neprokáže závažné oprávněné důvody pro zpracování, které převažují nad vašimi zájmy nebo právy a svobodami, nebo pokud zpracování neslouží k určení, výkonu nebo obhajobě právních nároků. Námitku lze zaslat neformálně na kontaktní údaje uvedené v oddílu 2.',
    ],
  },
  complaint: {
    title: '11. Právo podat stížnost u dozorového úřadu',
    text: [
      'Aniž jsou dotčeny jiné prostředky ochrany, máte právo podat stížnost u dozorového úřadu, zejména v členském státě svého obvyklého bydliště, místa výkonu zaměstnání nebo místa, kde došlo k údajnému porušení, pokud se domníváte, že zpracováním osobních údajů, které se vás týkají, je porušeno GDPR (čl. 77 GDPR). Dozorovým úřadem příslušným pro správce je:',
    ],
  },
  changes: {
    title: '12. Změny těchto zásad',
    text: [
      'Tyto zásady se upravují, vyžadují-li to změny aplikace, používaných služeb nebo právního stavu. Rozhodující je znění zveřejněné v dané době na této stránce.',
    ],
  },
  version: 'Znění ze dne {date}. Závazné je německé znění.',
}
