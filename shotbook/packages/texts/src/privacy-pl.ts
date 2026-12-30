import type { PrivacyPolicy } from './privacy.ts'

export const pl: PrivacyPolicy = {
  title: 'Polityka prywatności',
  scope: {
    title: '1. Zakres stosowania',
    text: [
      'Niniejsza polityka informuje zgodnie z art. 13 i 14 ogólnego rozporządzenia o ochronie danych (RODO) o przetwarzaniu danych osobowych podczas korzystania z aplikacji Shotbook i strony startowej RangeFoundry oraz w przypadku kontaktu, korzystania z profili RangeFoundry u innych dostawców i wsparcia finansowego.',
    ],
  },
  controller: {
    title: '2. Administrator',
    text: ['Administratorem w rozumieniu art. 4 pkt 7 RODO jest:'],
  },
  hosting: {
    title: '3. Udostępnianie aplikacji i strony startowej (hosting)',
    text: [
      '**Przetwarzane dane:** Aplikacja i strona startowa są udostępniane za pośrednictwem usługi GitHub Pages. Przy każdym pobraniu pliku usługa ta ze względów technicznych otrzymuje adres IP użytkownika, czas pobrania, żądany plik oraz informacje wysyłane przez przeglądarkę, w szczególności o przeglądarce, systemie operacyjnym, języku i poprzednio odwiedzonej stronie. Według informacji GitHub adres IP odwiedzających jest rejestrowany i przechowywany w celach bezpieczeństwa.',
      'Pliki są pobierane również wtedy, gdy przeglądarka szuka nowej wersji aplikacji, wczytuje ją lub wczytuje z wyprzedzeniem składniki potrzebne do korzystania bez połączenia z internetem. Aplikacja i strona startowa nie dołączają plików z serwerów innych dostawców. Administrator sam nie przechowuje wymienionych danych i nie otrzymuje od GitHub dzienników dostępu.',
      '**Cele:** dostarczanie i aktualizacja aplikacji i strony startowej, korzystanie z aplikacji bez połączenia z internetem, bezpieczeństwo działania.',
      '**Podstawa prawna:** art. 6 ust. 1 lit. f) RODO. Prawnie uzasadniony interes administratora polega na bezpiecznym i niezawodnym udostępnianiu aplikacji i strony startowej. Bez przetwarzania adresu IP nie jest to technicznie możliwe.',
      '**Odbiorcy:** GitHub B.V., Prins Bernhardplein 200, 1097 JB Amsterdam, Niderlandy, oraz GitHub, Inc., 88 Colin P. Kelly Jr. St., San Francisco, CA 94107, USA; według informacji GitHub także spółki powiązane, w tym Microsoft, oraz usługodawcy GitHub. Szczegóły przetwarzania przez GitHub zawiera jego oświadczenie o ochronie prywatności.',
      '**Przekazywanie do państw trzecich:** Według własnych informacji GitHub przetwarza dane osobowe także w USA i w innych państwach. W odniesieniu do USA Komisja Europejska wydała decyzję stwierdzającą odpowiedni stopień ochrony w przypadku przedsiębiorstw certyfikowanych zgodnie z ramami ochrony danych UE–USA (art. 45 RODO, decyzja wykonawcza (UE) 2023/1795); GitHub posiada taką certyfikację. Przy przekazywaniu do państw, dla których nie wydano takiej decyzji, GitHub według własnych informacji stosuje co do zasady standardowe klauzule umowne Komisji Europejskiej (art. 46 ust. 2 lit. c) RODO, decyzja wykonawcza (UE) 2021/914). Link do treści klauzul znajduje się poniżej.',
      '**Okres przechowywania:** GitHub nie podaje stałego okresu. Według informacji GitHub okres ten zależy od celu zbierania danych i obowiązków prawnych.',
      '**Podanie danych:** Nie jest wymogiem ustawowym ani umownym ani warunkiem zawarcia umowy. Bez przesłania adresu IP nie można jednak wczytać aplikacji ani strony startowej.',
    ],
  },
  hostPolicy: 'Oświadczenie GitHub o ochronie prywatności (po angielsku)',
  clauses: 'Standardowe klauzule umowne, decyzja wykonawcza (UE) 2021/914',
  device: {
    title: '4. Przechowywanie na urządzeniu użytkownika',
    text: [
      'Aplikacja przechowuje następujące informacje w przeznaczonej do tego pamięci przeglądarki (IndexedDB, Local Storage, Session Storage, Cache Storage). Aplikacja i strona startowa nie zapisują plików cookie.',
      '**Zapisy:** treningi z podanymi przez użytkownika informacjami, takimi jak data, miejsce, warunki, trafienia, prędkości i notatki, własne tarcze, broń, amunicja wraz z wprowadzonymi danymi elaboracji i konkurencje oraz zdjęcia grup. Celem jest prowadzenie zapisów użytkownika.',
      '**Ustawienia:** wybrany język, jednostki, sposób wyświetlania i ulubione pozycje, przeczytane lub zamknięte wskazówki, czas ostatniego zapisu oraz, do zamknięcia karty, pozycje przewijania otwartych widoków. Celem jest udostępnianie aplikacji w stanie wybranym przez użytkownika.',
      '**Pliki programu:** pliki aplikacji wraz z wyszukiwaniem przestrzelin. Celem jest korzystanie z aplikacji bez połączenia z internetem.',
      '**Dostęp do informacji przeglądarki:** Aplikacja odczytuje informacje z przeglądarki, takie jak preferowany język, rodzaj przeglądarki, obecność aparatu i rodzaj połączenia z internetem. Celem jest dostosowanie aplikacji do urządzenia. Aplikacja nie przechowuje ani nie przesyła tych informacji; to, co przy pobieraniu plików wysyła sama przeglądarka, opisano w punkcie 3.',
      '**Podstawa prawna:** Przechowywanie i dostęp reguluje § 25 niemieckiej ustawy o ochronie danych w telekomunikacji i usługach cyfrowych (TDDDG). Zgoda, o której mowa w § 25 ust. 1 TDDDG, nie jest wymagana. Shotbook jest oferowany jako aplikacja, która prowadzi zapisy użytkownika na jego urządzeniu i z której, wraz z wyszukiwaniem przestrzelin, można korzystać bez połączenia z internetem; przechowywanie i dostęp służą wyłącznie świadczeniu tej usługi, której użytkownik wyraźnie zażądał, i są do tego bezwzględnie konieczne (§ 25 ust. 2 pkt 2 TDDDG). Informacje nie są wykorzystywane do innych celów, w szczególności do rozpoznawania użytkowników, pomiaru oglądalności ani do celów reklamowych. W zakresie, w jakim przechowywanie i dostęp stanowią zarazem przetwarzanie danych osobowych przez administratora, podstawą prawną jest art. 6 ust. 1 lit. f) RODO; prawnie uzasadniony interes polega na świadczeniu tej usługi.',
      '**Odbiorcy:** brak. Aplikacja nie przesyła przechowywanych informacji administratorowi, GitHub ani innym stronom trzecim. Administrator nie ma do nich dostępu i dlatego nie może ich przeglądać, sprostować, usunąć ani przywrócić. To, czy przeglądarka lub system operacyjny obejmie je kopią zapasową lub synchronizacją, zależy od ich ustawień.',
      '**Okres przechowywania:** Informacje są przechowywane do czasu usunięcia ich przez użytkownika. Treningi, własne tarcze, broń, amunicję i konkurencje oraz zdjęcia można usunąć w aplikacji; usunięta własna tarcza, broń, amunicja lub konkurencja nie jest już proponowana, jej dane pozostają jednak przechowywane dla zapisanych już grup. Wszystkie informacje usuwa się wraz z danymi witryn w przeglądarce. Pliki programu starszych wersji aplikacja usuwa po aktualizacji. Jeżeli aktualizacja zmienia format przechowywanych danych, aplikacja dodatkowo przechowuje na tym urządzeniu poprzednią kopię zapisów użytkownika, aby nie zostały one utracone po wadliwej aktualizacji. Kopia ta może zawierać także wpisy, które użytkownik w międzyczasie usunął. Zostaje usunięta przy pierwszym zapisie po upływie 30 dni, a w razie braku miejsca w pamięci także wcześniej. Niektóre przeglądarki same usuwają informacje po dłuższym okresie nieużywania.',
      '**Podanie danych:** Jest dobrowolne. Bez przechowywania zapisy i ustawienia nie są dostępne przy późniejszym otwarciu aplikacji.',
    ],
  },
  photos: {
    title: '5. Aparat, czujnik ruchu, zdjęcia i pliki',
    text: [
      '**Aparat:** Aplikacja uzyskuje dostęp do aparatu tylko wtedy, gdy użytkownik otworzy w niej robienie zdjęcia, a dostęp jest dozwolony w przeglądarce. Dźwięk nie jest nagrywany.',
      '**Czujnik ruchu:** Gdy aparat jest otwarty w aplikacji, analizuje ona nachylenie urządzenia, aby wyświetlać wskazówki co do jego trzymania. Wartości nie są przechowywane.',
      '**Zdjęcia:** Aplikacja analizuje zrobione i wybrane zdjęcia na urządzeniu użytkownika, aby rozpoznać tarczę i przestrzeliny. Z danych o wykonaniu zdjęcia (Exif) wykorzystuje tylko czas jego wykonania i orientację obrazu. Obraz przechowywany dla grupy nie zawiera danych o lokalizacji ani danych aparatu. Zdjęcie przekazane do Shotbook z innej aplikacji jest tymczasowo przechowywane na urządzeniu do chwili przejęcia; jeżeli nie zostanie przejęte, jest usuwane przy późniejszym uruchomieniu aplikacji.',
      '**Pliki i obrazy wyników:** Pliki otwierane przez użytkownika aplikacja przetwarza na jego urządzeniu. Gdy użytkownik zapisuje plik lub udostępnia wynik jako obraz, sam określa miejsce zapisu lub odbiorcę.',
      '**Cel, podstawa prawna, odbiorcy i okres przechowywania:** Celem jest wykonanie funkcji wybranej przez użytkownika. W pozostałym zakresie obowiązuje punkt 4. Korzystanie z tych funkcji jest dobrowolne; trafienia można wprowadzić także bez aparatu i bez zdjęcia.',
    ],
  },
  contact: {
    title: '6. Kontakt',
    text: [
      '**Przetwarzane dane:** W przypadku kontaktu pocztą elektroniczną lub w inny sposób podany w nocie prawnej administrator przetwarza dane kontaktowe oraz treść i czas wiadomości.',
      '**Cel:** rozpatrzenie sprawy i udzielenie odpowiedzi oraz, w razie potrzeby, ustalenie, dochodzenie lub obrona roszczeń.',
      '**Podstawa prawna:** art. 6 ust. 1 lit. f) RODO. Prawnie uzasadniony interes administratora polega na rozpatrywaniu kierowanych do niego spraw oraz na ustalaniu, dochodzeniu lub obronie roszczeń. W przypadku wykonywania praw wynikających z RODO podstawą prawną jest art. 6 ust. 1 lit. c) RODO w związku z art. 12 RODO.',
      '**Odbiorcy:** dostawcy poczty elektronicznej, z których korzysta administrator: Proton AG (Proton Mail), Route de la Galaise 32, 1228 Plan-les-Ouates, Genewa, Szwajcaria, oraz Hetzner Online GmbH, Industriestr. 25, 91710 Gunzenhausen, Niemcy.',
      '**Przekazywanie do państw trzecich:** Przekazanie danych spółce Proton AG w Szwajcarii odbywa się na podstawie decyzji Komisji Europejskiej stwierdzającej odpowiedni stopień ochrony w Szwajcarii (art. 45 RODO, decyzja 2000/518/WE). Według informacji spółki Proton serwery usługi Proton Mail znajdują się wyłącznie w Szwajcarii, Niemczech i Norwegii. Według własnych informacji Hetzner przetwarza dane na terenie Unii Europejskiej.',
      '**Okres przechowywania:** Dane są usuwane po ostatecznym załatwieniu sprawy, chyba że przepis prawa wymaga ich przechowywania lub dane są potrzebne do ustalenia, dochodzenia lub obrony roszczeń.',
      '**Podanie danych:** Nie jest wymogiem ustawowym ani umownym ani warunkiem zawarcia umowy. Bez danych kontaktowych nie można jednak udzielić odpowiedzi.',
    ],
  },
  links: {
    title: '7. Linki do innych dostawców i własne profile',
    text: [
      'Aplikacja i strona startowa zawierają linki do stron innych dostawców, na przykład GitHub, Discord, YouTube i związków strzeleckich. Dopiero po otwarciu linku przeglądarka nawiązuje połączenie z danym dostawcą i przesyła mu w szczególności adres IP użytkownika. Przetwarzanie przez tych dostawców podlega ich zasadom ochrony danych.',
      '**Własne profile:** RangeFoundry prowadzi profile w serwisach GitHub (adresy w punkcie 3), Discord (Discord Netherlands BV, Schiphol Boulevard 195, 1118 BG Schiphol, Niderlandy) i YouTube (Google Ireland Limited, Gordon House, Barrow Street, Dublin 4, Irlandia). Jeżeli użytkownik bierze w nich udział lub kontaktuje się za ich pośrednictwem z administratorem, administrator przetwarza jego nazwę użytkownika, publiczne dane profilu oraz treść i czas jego wpisów i wiadomości. Celami są rozpatrzenie sprawy, dalszy rozwój oprogramowania i moderacja; podstawą prawną jest art. 6 ust. 1 lit. f) RODO, a prawnie uzasadniony interes polega na realizacji tych celów. Wpisy publiczne, na przykład zgłoszenia błędów w serwisie GitHub, może przeglądać każdy, a wpisy na serwerze Discord jego członkowie. W drodze odstępstwa od punktu 6 wpisy te pozostają przechowywane, dopóki są potrzebne do odtworzenia przebiegu rozwoju lub wymiany informacji; prawo do usunięcia danych (art. 17 RODO) pozostaje nienaruszone. Do wiadomości niepublicznych stosuje się okres przechowywania określony w punkcie 6, o ile administrator może je usunąć u dostawcy.',
      '**Wsparcie przez GitHub Sponsors:** Jeżeli użytkownik wspiera projekt finansowo, administrator otrzymuje od GitHub dane o tym wsparciu, w szczególności nazwę użytkownika, kwotę i czas oraz, o ile GitHub je przekazuje, imię i nazwisko oraz adres e-mail. Celami są obsługa i udokumentowanie wsparcia. Podstawą prawną jest art. 6 ust. 1 lit. f) RODO, a prawnie uzasadniony interes polega na realizacji tych celów; w zakresie, w jakim istnieją obowiązki podatkowe, podstawą prawną jest art. 6 ust. 1 lit. c) RODO. Dane są usuwane, gdy nie są już do tego potrzebne i upłynęły ustawowe okresy przechowywania.',
    ],
  },
  automated: {
    title: '8. Zautomatyzowane podejmowanie decyzji',
    text: [
      'Nie dochodzi do zautomatyzowanego podejmowania decyzji, w tym profilowania, w rozumieniu art. 22 ust. 1 i 4 RODO.',
    ],
  },
  rights: {
    title: '9. Prawa osób, których dane dotyczą',
    text: [
      'Na warunkach określonych w przepisach użytkownikowi przysługuje wobec administratora prawo dostępu do dotyczących go danych osobowych (art. 15 RODO), prawo do ich sprostowania (art. 16 RODO), do usunięcia (art. 17 RODO) i do ograniczenia przetwarzania (art. 18 RODO). Prawo do przenoszenia danych (art. 20 RODO) przysługuje tylko w zakresie, w jakim przetwarzanie odbywa się na podstawie zgody lub umowy i w sposób zautomatyzowany.',
      'Aby skorzystać z tych praw, wystarczy wiadomość na dane kontaktowe podane w punkcie 2. Administrator nie dysponuje danymi zarejestrowanymi przez GitHub; prawa dotyczące tych danych można wykonywać także bezpośrednio wobec GitHub.',
    ],
  },
  objection: {
    title: '10. Prawo do sprzeciwu',
    text: [
      '**Użytkownik ma prawo w dowolnym momencie wnieść sprzeciw – z przyczyn związanych z jego szczególną sytuacją – wobec przetwarzania dotyczących go danych osobowych opartego na art. 6 ust. 1 lit. f) RODO (art. 21 ust. 1 RODO).** Administratorowi nie wolno już wtedy przetwarzać tych danych osobowych, chyba że wykaże on istnienie ważnych prawnie uzasadnionych podstaw do przetwarzania, nadrzędnych wobec interesów, praw i wolności użytkownika, lub podstaw do ustalenia, dochodzenia lub obrony roszczeń. Sprzeciw można przesłać bez zachowania szczególnej formy na dane kontaktowe podane w punkcie 2.',
    ],
  },
  complaint: {
    title: '11. Prawo do wniesienia skargi do organu nadzorczego',
    text: [
      'Bez uszczerbku dla innych środków ochrony prawnej użytkownik ma prawo wnieść skargę do organu nadzorczego, w szczególności w państwie członkowskim swojego zwykłego pobytu, swojego miejsca pracy lub miejsca popełnienia domniemanego naruszenia, jeżeli sądzi, że przetwarzanie dotyczących go danych osobowych narusza RODO (art. 77 RODO). Organem nadzorczym właściwym dla administratora jest:',
    ],
  },
  changes: {
    title: '12. Zmiany niniejszej polityki',
    text: [
      'Niniejsza polityka jest dostosowywana, gdy wymagają tego zmiany aplikacji, używanych usług lub stanu prawnego. Obowiązuje wersja opublikowana w danym czasie na tej stronie.',
    ],
  },
  version: 'Wersja z dnia {date}. Wiążąca jest wersja niemiecka.',
}
