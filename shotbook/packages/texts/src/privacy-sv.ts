import type { PrivacyPolicy } from './privacy.ts'

export const sv: PrivacyPolicy = {
  title: 'Integritetspolicy',
  scope: {
    title: '1. Tillämpningsområde',
    text: [
      'Denna policy informerar enligt artiklarna 13 och 14 i den allmänna dataskyddsförordningen (GDPR) om behandlingen av personuppgifter vid användning av appen Shotbook och RangeFoundrys startsida samt vid kontakt, vid användning av RangeFoundrys sidor hos andra leverantörer och vid sponsring.',
    ],
  },
  controller: {
    title: '2. Personuppgiftsansvarig',
    text: ['Personuppgiftsansvarig i den mening som avses i artikel 4.7 GDPR är:'],
  },
  hosting: {
    title: '3. Tillhandahållande av appen och startsidan (webbhotell)',
    text: [
      '**Uppgifter som behandlas:** Appen och startsidan tillhandahålls genom tjänsten GitHub Pages. Vid varje hämtning av en fil får tjänsten av tekniska skäl din IP-adress, tidpunkten för hämtningen, den begärda filen och de uppgifter som din webbläsare skickar med, särskilt om webbläsare, operativsystem, språk och tidigare besökt sida. Enligt GitHub loggas och lagras besökarnas IP-adress av säkerhetsskäl.',
      'Filer hämtas även när webbläsaren söker efter en ny version av appen, laddar den eller i förväg laddar delar för användning utan internetanslutning. Appen och startsidan bäddar inte in filer från andra leverantörers servrar. Den personuppgiftsansvarige lagrar inte själv de nämnda uppgifterna och får inga åtkomstloggar från GitHub.',
      '**Ändamål:** leverans och uppdatering av appen och startsidan, användning av appen utan internetanslutning, driftsäkerhet.',
      '**Rättslig grund:** artikel 6.1 f GDPR. Den personuppgiftsansvariges berättigade intresse är att tillhandahålla appen och startsidan på ett säkert och tillförlitligt sätt. Det är tekniskt omöjligt utan behandling av IP-adressen.',
      '**Mottagare:** GitHub B.V., Prins Bernhardplein 200, 1097 JB Amsterdam, Nederländerna, och GitHub, Inc., 88 Colin P. Kelly Jr. St., San Francisco, CA 94107, USA; enligt GitHub även närstående företag, däribland Microsoft, och GitHubs tjänsteleverantörer. Närmare uppgifter om GitHubs behandling finns i dess integritetsmeddelande.',
      '**Överföring till tredjeländer:** Enligt egna uppgifter behandlar GitHub personuppgifter även i USA och i andra länder. För USA finns ett beslut av Europeiska kommissionen om adekvat skyddsnivå till förmån för företag som är certifierade enligt ramen för dataskydd mellan EU och Förenta staterna (artikel 45 GDPR, genomförandebeslut (EU) 2023/1795); GitHub är certifierat enligt denna. För överföringar till länder utan beslut om adekvat skyddsnivå använder GitHub enligt egna uppgifter i regel Europeiska kommissionens standardavtalsklausuler (artikel 46.2 c GDPR, genomförandebeslut (EU) 2021/914). Klausulernas lydelse är länkad nedan.',
      '**Lagringstid:** GitHub anger ingen fast tid. Enligt GitHub beror tiden på ändamålet med insamlingen och på rättsliga skyldigheter.',
      '**Tillhandahållande av uppgifterna:** Det är varken ett lagstadgat eller avtalsenligt krav eller ett krav som är nödvändigt för att ingå ett avtal. Utan överföring av IP-adressen kan appen och startsidan dock inte hämtas.',
    ],
  },
  hostPolicy: 'GitHubs integritetsmeddelande (på engelska)',
  clauses: 'Standardavtalsklausuler, genomförandebeslut (EU) 2021/914',
  device: {
    title: '4. Lagring på din enhet',
    text: [
      'Appen lagrar följande information i de lagringsutrymmen som din webbläsare har för detta (IndexedDB, Local Storage, Session Storage, Cache Storage). Appen och startsidan använder inga kakor.',
      '**Anteckningar:** skjutpass med dina uppgifter, till exempel datum, plats, förhållanden, träffar, hastigheter och noteringar, egna tavlor, vapen, ammunition med de laddningsdata du anger och grenar samt fotona av dina träffbilder. Ändamålet är att föra dina anteckningar.',
      '**Inställningar:** valt språk, enheter, visning och favoriter, meddelanden som redan lästs eller stängts, tidpunkten för den senaste lagringen samt, tills fliken stängs, rullningslägena i de vyer som öppnats. Ändamålet är att tillhandahålla appen i det läge du har valt.',
      '**Programfiler:** appens filer inklusive hålsökningen. Ändamålet är användning av appen utan internetanslutning.',
      '**Åtkomst till uppgifter i webbläsaren:** Appen läser uppgifter från din webbläsare, till exempel önskat språk, typ av webbläsare, om det finns en kamera och typ av internetanslutning. Ändamålet är att anpassa appen till din enhet. Appen varken lagrar eller överför dessa uppgifter; vad webbläsaren själv skickar med när filer hämtas beskrivs i avsnitt 3.',
      '**Rättslig grund:** Lagring och åtkomst regleras i § 25 i den tyska lagen om dataskydd inom telekommunikation och digitala tjänster (TDDDG). Samtycke enligt § 25.1 TDDDG krävs inte. Shotbook erbjuds som en app där dina anteckningar förs på enheten och som, inklusive hålsökningen, kan användas utan internetanslutning; lagring och åtkomst tjänar endast till att tillhandahålla denna tjänst, som du uttryckligen har begärt, och är absolut nödvändiga för detta (§ 25.2 nr 2 TDDDG). Informationen används inte för andra ändamål, särskilt inte för att känna igen användare, för räckviddsmätning eller för reklam. I den mån lagring och åtkomst samtidigt utgör den personuppgiftsansvariges behandling av personuppgifter är den rättsliga grunden artikel 6.1 f GDPR; det berättigade intresset är att tillhandahålla denna tjänst.',
      '**Mottagare:** inga. Appen överför den lagrade informationen varken till den personuppgiftsansvarige eller till GitHub eller andra tredje parter. Den personuppgiftsansvarige har ingen tillgång till den och kan därför varken se, rätta, radera eller återställa den. Om din webbläsare eller ditt operativsystem tar med den i en säkerhetskopia eller synkronisering beror på deras inställningar.',
      '**Lagringstid:** Informationen förblir lagrad tills du raderar den. Skjutpass, egna tavlor, vapen, ammunition och grenar samt foton kan du radera i appen; en raderad egen tavla, ett raderat eget vapen, raderad egen ammunition eller en raderad egen gren erbjuds inte längre, men uppgifterna om dem förblir lagrade för träffbilder som redan registrerats. All information raderar du med webbplatsdata i din webbläsare. Programfiler från äldre versioner raderar appen efter en uppdatering. Om en uppdatering ändrar formatet på de lagrade uppgifterna behåller appen dessutom den föregående kopian av dina uppgifter på den här enheten, så att de inte går förlorade efter en felaktig uppdatering. Kopian kan även innehålla poster som du har raderat under tiden. Den raderas första gången appen sparar efter att 30 dagar har gått, vid brist på lagringsutrymme även tidigare. Vissa webbläsare raderar informationen själva efter en längre tid utan användning.',
      '**Tillhandahållande av uppgifterna:** Det är frivilligt. Utan lagringen är dina anteckningar och inställningar inte tillgängliga när du öppnar appen igen.',
    ],
  },
  photos: {
    title: '5. Kamera, rörelsesensor, foton och filer',
    text: [
      '**Kamera:** Appen använder kameran endast när du öppnar fotograferingen i appen och åtkomsten är tillåten i webbläsaren. Ljud spelas inte in.',
      '**Rörelsesensor:** Medan kameran är öppen i appen utvärderar appen enhetens lutning för att visa hur den bör hållas. Värdena lagras inte.',
      '**Foton:** Appen utvärderar tagna och valda foton på din enhet för att känna igen tavlan och träffarna. Av ett fotos tagningsuppgifter (Exif) använder den endast tidpunkten då det togs och bildens orientering. Bilden som lagras för en träffbild innehåller varken platsuppgifter eller kamerauppgifter. Ett foto som du lämnar över till Shotbook från en annan app lagras tillfälligt på enheten tills det tas emot; om det inte tas emot raderas det vid en senare start av appen.',
      '**Filer och resultatbilder:** Filer som du öppnar behandlar appen på din enhet. Om du sparar en fil eller delar ett resultat som bild bestämmer du lagringsplatsen eller mottagaren.',
      '**Ändamål, rättslig grund, mottagare och lagringstid:** Ändamålet är att utföra den funktion som du har valt. I övrigt gäller avsnitt 4. Det är frivilligt att använda dessa funktioner; träffar kan även föras in utan kamera och foto.',
    ],
  },
  contact: {
    title: '6. Kontakt',
    text: [
      '**Uppgifter som behandlas:** Om du tar kontakt via e-post eller på något annat sätt som anges på sidan Utgivare behandlar den personuppgiftsansvarige dina kontaktuppgifter samt innehållet i och tidpunkten för ditt meddelande.',
      '**Ändamål:** att handlägga och besvara ditt ärende samt, vid behov, fastställande, utövande eller försvar av rättsliga anspråk.',
      '**Rättslig grund:** artikel 6.1 f GDPR. Den personuppgiftsansvariges berättigade intresse är att handlägga de ärenden som riktas till denne och att fastställa, utöva eller försvara rättsliga anspråk. Om du utövar rättigheter enligt GDPR är den rättsliga grunden artikel 6.1 c GDPR jämförd med artikel 12 GDPR.',
      '**Mottagare:** de e-postleverantörer som den personuppgiftsansvarige använder, Proton AG (Proton Mail), Route de la Galaise 32, 1228 Plan-les-Ouates, Genève, Schweiz, och Hetzner Online GmbH, Industriestr. 25, 91710 Gunzenhausen, Tyskland.',
      '**Överföring till tredjeländer:** Överföringen till Proton AG i Schweiz grundar sig på Europeiska kommissionens beslut om adekvat skyddsnivå för Schweiz (artikel 45 GDPR, beslut 2000/518/EG). Enligt Proton finns servrarna för Proton Mail uteslutande i Schweiz, Tyskland och Norge. Enligt egna uppgifter behandlar Hetzner uppgifterna inom Europeiska unionen.',
      '**Lagringstid:** Uppgifterna raderas så snart ditt ärende är slutligt handlagt, om inte en rättslig bestämmelse kräver att de bevaras eller uppgifterna behövs för fastställande, utövande eller försvar av rättsliga anspråk.',
      '**Tillhandahållande av uppgifterna:** Det är varken ett lagstadgat eller avtalsenligt krav eller ett krav som är nödvändigt för att ingå ett avtal. Utan kontaktuppgifter kan ditt ärende dock inte besvaras.',
    ],
  },
  links: {
    title: '7. Länkar till andra leverantörer och egna sidor',
    text: [
      'Appen och startsidan innehåller länkar till andra leverantörers sidor, till exempel GitHub, Discord, YouTube och skyttesportförbund. Först när du öppnar en länk upprättar din webbläsare en anslutning till leverantören i fråga och överför då särskilt din IP-adress. Dessa leverantörers behandling regleras av deras egna dataskyddsbestämmelser.',
      '**Egna sidor:** RangeFoundry har sidor hos GitHub (adresser i avsnitt 3), Discord (Discord Netherlands BV, Schiphol Boulevard 195, 1118 BG Schiphol, Nederländerna) och YouTube (Google Ireland Limited, Gordon House, Barrow Street, Dublin 4, Irland). Om du deltar där eller via dessa vänder dig till den personuppgiftsansvarige, behandlar denne ditt användarnamn, dina offentliga profiluppgifter samt innehållet i och tidpunkten för dina inlägg och meddelanden. Ändamålen är att handlägga ditt ärende, att vidareutveckla programvaran och att moderera; den rättsliga grunden är artikel 6.1 f GDPR, och det berättigade intresset består i dessa ändamål. Offentliga inlägg, till exempel felrapporter på GitHub, kan läsas av alla, inlägg på Discord-servern av dess medlemmar. Med avvikelse från avsnitt 6 lagras dessa inlägg så länge de behövs för att utvecklingen eller utbytet ska kunna följas i efterhand; din rätt till radering (artikel 17 GDPR) påverkas inte. För meddelanden som inte är offentliga gäller lagringstiden enligt avsnitt 6, i den mån den personuppgiftsansvarige kan radera dem hos leverantören.',
      '**Sponsring via GitHub Sponsors:** Om du sponsrar projektet får den personuppgiftsansvarige uppgifter om din sponsring från GitHub, särskilt användarnamn, belopp och tidpunkt samt, i den mån GitHub lämnar ut dem, namn och e-postadress. Ändamålen är att hantera och dokumentera sponsringen. Den rättsliga grunden är artikel 6.1 f GDPR, och det berättigade intresset består i dessa ändamål; i den mån det finns skatterättsliga skyldigheter är den rättsliga grunden artikel 6.1 c GDPR. Uppgifterna raderas så snart de inte längre behövs för detta och lagstadgade bevarandetider har löpt ut.',
    ],
  },
  automated: {
    title: '8. Automatiserat beslutsfattande',
    text: [
      'Inget automatiserat beslutsfattande, inbegripet profilering, i den mening som avses i artikel 22.1 och 22.4 GDPR förekommer.',
    ],
  },
  rights: {
    title: '9. De registrerades rättigheter',
    text: [
      'Under de förutsättningar som anges i lag har du gentemot den personuppgiftsansvarige rätt till tillgång till de personuppgifter som rör dig (artikel 15 GDPR), rätt till rättelse (artikel 16 GDPR), rätt till radering (artikel 17 GDPR) och rätt till begränsning av behandling (artikel 18 GDPR). Rätt till dataportabilitet (artikel 20 GDPR) föreligger endast i den mån behandlingen grundar sig på samtycke eller på ett avtal och sker automatiserat.',
      'För att utöva rättigheterna räcker det med ett meddelande till kontaktuppgifterna i avsnitt 2. Den personuppgiftsansvarige har inte tillgång till de uppgifter som GitHub loggar; rättigheter som gäller dessa uppgifter kan du även utöva direkt gentemot GitHub.',
    ],
  },
  objection: {
    title: '10. Rätt att göra invändningar',
    text: [
      '**Du har, av skäl som hänför sig till din specifika situation, rätt att när som helst göra invändningar mot behandling av personuppgifter avseende dig som grundar sig på artikel 6.1 f GDPR (artikel 21.1 GDPR).** Den personuppgiftsansvarige får då inte längre behandla personuppgifterna såvida denne inte kan påvisa tvingande berättigade skäl för behandlingen som väger tyngre än dina intressen, rättigheter och friheter eller om det sker för fastställande, utövande eller försvar av rättsliga anspråk. Invändningen kan skickas formlöst till kontaktuppgifterna i avsnitt 2.',
    ],
  },
  complaint: {
    title: '11. Rätt att lämna in klagomål till en tillsynsmyndighet',
    text: [
      'Utan att det påverkar andra rättsmedel har du rätt att lämna in ett klagomål till en tillsynsmyndighet, särskilt i den medlemsstat där du har din hemvist eller din arbetsplats eller där det påstådda intrånget begicks, om du anser att behandlingen av personuppgifter som avser dig strider mot GDPR (artikel 77 GDPR). Den tillsynsmyndighet som är behörig för den personuppgiftsansvarige är:',
    ],
  },
  changes: {
    title: '12. Ändringar av denna policy',
    text: [
      'Denna policy anpassas när ändringar av appen, av de tjänster som används eller av rättsläget kräver det. Den version som vid varje tidpunkt är publicerad på denna sida gäller.',
    ],
  },
  version: 'Version av den {date}. Den tyska versionen är bindande.',
}
