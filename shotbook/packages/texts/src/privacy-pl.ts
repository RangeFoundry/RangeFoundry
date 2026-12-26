import type { PrivacyPolicy } from './privacy.ts'

export const pl: PrivacyPolicy = {
  short:
    '**W skrócie:** Twoje treningi i zdjęcia zostają na Twoim urządzeniu. Nie ma konta, plików cookie, reklam ani statystyk o tym, co robisz. Gdy aplikacja się wczytuje, nasz dostawca hostingu GitHub widzi Twój adres IP.',
  scope: 'Ta strona dotyczy Shotbooka i strony startowej RangeFoundry.',
  responsible: 'Administrator danych',
  device: {
    title: 'Co zostaje na Twoim urządzeniu',
    text: [
      '**Twoje wpisy:** przeglądarka zapisuje na tym urządzeniu Twoje treningi, własne tarcze i zdjęcia Twoich grup. Nie dostajemy ich i nie możemy ich zobaczyć.',
      '**Twoje ustawienia:** na przykład język, jednostki i kolory oraz to, które wskazówki już znasz.',
      '**Sama aplikacja:** jej pliki i wyszukiwanie przestrzelin, żeby działała bez internetu.',
      'Bez tego aplikacja nie mogłaby robić tego, po co ją otwierasz. Dlatego nie pyta o zgodę (w prawie niemieckim: § 25 ust. 2 pkt 2 TDDDG).',
      'Wszystko zostaje, dopóki tego nie usuniesz. Treningi, własne tarcze i zdjęcia możesz usunąć w aplikacji, a wszystko naraz, usuwając dane witryny w przeglądarce. Niektóre przeglądarki usuwają to też same po dłuższej nieobecności.',
    ],
  },
  photos: {
    title: 'Aparat i zdjęcia',
    text: [
      'Aparat włącza się tylko wtedy, gdy tego chcesz, a przeglądarka pyta Cię o to za pierwszym razem. Zdjęcia i nachylenie telefonu aplikacja analizuje na Twoim urządzeniu, a nie na serwerze.',
      'Gdy zapisujesz plik lub udostępniasz wynik jako obraz, to Ty decydujesz, dokąd trafi.',
    ],
  },
  hosting: {
    title: 'Gdy aplikacja się wczytuje',
    text: [
      'Shotbook i strona startowa są umieszczone na GitHub Pages. Gdy je otwierasz albo gdy aplikacja się aktualizuje, GitHub otrzymuje Twój adres IP i zwykłe dane techniczne, na przykład godzinę, żądany plik i przeglądarkę. GitHub zapisuje adres IP ze względów bezpieczeństwa. My nie widzimy tych dzienników.',
      '**Dlaczego:** bez adresu IP żaden serwer nie może odpowiedzieć. Podstawą prawną jest nasz prawnie uzasadniony interes, czyli bezpieczne i niezawodne udostępnianie aplikacji (art. 6 ust. 1 lit. f RODO).',
      '**Kto je otrzymuje:** GitHub B.V. w Niderlandach, GitHub, Inc. w USA, spółki powiązane, takie jak Microsoft, i ich usługodawcy.',
      '**USA:** GitHub ma certyfikat Ram ochrony danych UE–USA. Komisja Europejska stwierdziła, że zapewniają one odpowiednią ochronę (art. 45 RODO). GitHub stosuje też standardowe klauzule umowne UE (art. 46 RODO). Oświadczenie GitHuba o ochronie prywatności zawiera linki do obu.',
      '**Jak długo:** GitHub nie podaje stałego okresu. Przechowuje dane tak długo, jak wymaga tego ich cel lub prawo.',
    ],
  },
  hostPolicy: 'Oświadczenie GitHuba o ochronie prywatności (po angielsku)',
  contact: {
    title: 'Gdy się z nami kontaktujesz',
    text: [
      'Twojej wiadomości i danych kontaktowych używamy tylko po to, żeby Ci odpowiedzieć. To nasz prawnie uzasadniony interes (art. 6 ust. 1 lit. f RODO). Pomaga nam w tym nasz dostawca poczty e-mail. Usuwamy jedno i drugie, gdy sprawa jest załatwiona i żadne prawo nie nakazuje nam ich zachować.',
    ],
  },
  links: {
    title: 'Linki do innych stron',
    text: [
      'Linki, na przykład do GitHuba, Discorda lub YouTube, niczego nie przesyłają, dopóki ich nie otworzysz. Potem obowiązują zasady tamtej strony.',
    ],
  },
  rights: {
    title: 'Twoje prawa',
    text: [
      'Możesz zapytać, jakie dane o Tobie mamy, poprosić o ich poprawienie lub usunięcie oraz o ograniczenie ich przetwarzania. Gdy przewiduje to prawo, dostaniesz je też w powszechnie używanym formacie (art. 15–20 RODO). Wystarczy e-mail.',
      'Możesz złożyć skargę do organu ochrony danych, na przykład tam, gdzie mieszkasz (art. 77 RODO).',
      'Nie musisz podawać nam żadnych danych. Bez adresu IP aplikacja jednak się nie wczyta, a bez danych kontaktowych nie możemy Ci odpowiedzieć. Nie podejmujemy zautomatyzowanych decyzji na Twój temat.',
    ],
  },
  objection: {
    title: 'Twoje prawo do sprzeciwu',
    text: [
      '**Gdy przetwarzamy dane na podstawie prawnie uzasadnionego interesu, możesz w każdej chwili wnieść sprzeciw z przyczyn związanych z Twoją szczególną sytuacją (art. 21 RODO).** Wystarczy e-mail. Wtedy przestajemy, chyba że przeważą ważne, prawnie uzasadnione podstawy albo potrzebujemy danych do roszczeń prawnych.',
    ],
  },
  version: 'Wersja z dnia {date}. Rozstrzyga wersja niemiecka.',
}
