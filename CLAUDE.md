# Slektstrær

Program for å lage, tegne og spille av slektstrær. Bygges med Vite, TypeScript og React. All tekst i grensesnittet er på norsk bokmål.

## Filer
- `index.html`: markup og CSS. Farger er variabler med `light-dark()`.
- `src/main.ts`: starter programmet. `src/prove.ts`: det testene bruker for å se rett inn i det (`Core`, `App` og `app`), bare på localhost.
- `src/kjerne/`: kjernen i TypeScript, uten DOM. Ny kode importerer det den trenger fra modulene. `index.ts` samler alt i `Core` for testene og for `flett.js`.
  - `typer.ts`: typene for datamodellen og svarene. `Raw` er data som ikke er kontrollert ennå.
  - `modell.ts` (`clean`, `index`, `kids`, `rekey`), `hendelser.ts`, `datoer.ts`, `steder.ts`, `reise.ts` (`journey`, stedene i et liv i rekkefølge), `felles.ts` (mål og små hjelpere)
  - `plassering.ts` (`layout`), `rekkefolge.ts` (`untangle`, `tracks`), `vifte.ts` (`fan`, `rings`)
  - `slektskap.ts` (`kinship`, `ties`), `tid.ts` (`times`)
  - `kilder.ts` (`leads`, forslag til kilder i Digitalarkivet), `kommuner.ts` (`towns`)
  - `gedcom.ts`, `fletting.ts` (GEDCOM inn i treet), `samarbeid.ts` (`mergeTogether`, to utgaver av samme tre)
  - `tester/`: Vitest mot den samme oppdiktede slekten og tilfeldige slekter fra faste frø
- `src/tilstand/`: tilstanden, i TypeScript.
  - `lager.ts`: Zustand-lageret `store`, og `lager`, det samme som et vanlig objekt (`lager.sel` leser, `lager.sel = p` setter). Her ligger treet (`T`), alle trærne, historikken, det valgte, utsnittet og innstillingene. Innstillingene i `KEPT` huskes av seg selv.
  - `endringer.ts`: `change`, `undo`, `redo`, bytte og sletting av tre, og lagring. Grensesnittet kobles til med `connect`.
  - `disk.ts`: `readDisk`, `putTree` og `dropTree`, trærne på disken
  - `melding.ts`: `toast` og `hideToast`, den korte meldingen nederst
  - `felt.ts`: `plan` lagrer ett felt i panelet eller familietabellene, `dateIn` tolker datoer. `handlinger.ts`: nye personer, bytte av foreldre, løsing av par og sletting. `opplysninger.ts`: hendelser, notat, kilder og steder
  - `deling.ts`: sende og hente treet når flere arbeider i det
  - `flett.ts`: `readMerge` og `merge`, flettingen med sikkerhetskopi. `dialog.ts`: `openDialog` og `closeDialog`
  - `bilder.ts`: bildene i notatene (`addImage`, `imageUrl`, `packTree`, `unpack`, `moveOld`)
  - `koblinger.ts` (uthevingen `duo` for koblinger), `pref.ts` (`localStorage` for små valg)
- `src/flate/`: grensesnittet i React. `flate.tsx` setter det inn i `index.html` (`mount` i `main.ts`, før `boot`).
  - `Topplinje.tsx`, `VisningMeny.tsx`, `Utsnitt.tsx` (bryteren nederst i treet), `Meny.tsx` (åpning og lukking), `Ikon.tsx`
  - `Sidepanel.tsx`: velger mellom `Personpanel.tsx` og `Slektskap.tsx` (slektskap og koblinger). `Felt.tsx` er feltene som lagres når man er ferdig med dem, `Opplysninger.tsx` hendelser, notat og kilder, `Kildesok.tsx` «Finn i Digitalarkivet», og `Kartlenker.tsx` lenkene i tekst: steder og nettadresser (`webBits` i `tekst.ts`). `Bilder.tsx` viser bildene i et notat, og `useBilder` er feltet der man slipper, limer inn eller velger dem
  - `Familier.tsx`: familietabellene, enten alle eller rundt `lager.focus`. `farger.ts`: fargene
  - `dialoger/`: `Dialog.tsx` viser den som ligger i `lager.dialog`, og `Skjema.tsx` er rammen. `LeggTil.tsx`, `Opplysning.tsx` (hendelser og notat), `Kildefelt.tsx` (kildene som en liste, der «Endre» åpner én av dem), `Flett.tsx` (fletting og rapport), `Hent.tsx` (fletting av treet fra en annen), `sporsmal.ts` (slette og gi navn)
  - `stedvalg.ts`: åpner kartvelgeren for steder, notater og gårdsnavn
  - `tekst.ts`: navn, årstall, levetid og søk slik de vises. `varsler.ts`: årstall som ikke kan stemme
- `src/tegning/`: treet på skjermen, i TypeScript. Tegner rett i SVG-en, ikke gjennom React.
  - `felles.ts`: `tre`, treet slik det er tegnet nå (plasseringen `L`, kameraet `cam`, posisjonene `cur`, elementene `els` og `linkEls`), fargene og korte navn som `T()`, `nm` og `F()`
  - `strek.ts` (rene funksjoner for streken), `korning.ts` (gråblyanten), `kort.ts` (kortet, og `Shape` som skjerm og eksport deler), `linjer.ts` (`geo`, viften og årringene)
  - `tre.ts` (`draw`, `place`), `kamera.ts`, `utsnitt.ts` (utsnitt, og å åpne og lukke grener), `valg.ts` (valgt person, slektskap og koblinger)
  - `peker.ts` (flytte og zoome utsnittet, og klikk), `tidslinje.ts`
  - `eksport.ts` (SVG, PNG, PDF, JSON, GEDCOM), `filer.ts` (åpning og fletting), `visning.ts` (bytte av visning, Bla/Rediger, taster, oppstart)
- `server/`: den lille serverdelen, utvidelser av Vite som gjelder både `dev` og `preview`. `traer.ts` lagrer trærne i `data/<id>.json`, `bilder.ts` bildene i `bilder/`, og `felles.ts` har det de deler (`route` slipper bare til programmet selv). `SLEKT_DATA` og `SLEKT_BILDER` gir andre mapper.
  - `disk.ts`: lesing av trærne og låsen `data/.las`, som `traer.ts` og `mcp.ts` deler. Alt som leser eller skriver i `data/`, går gjennom `inTurn`.
  - `mcp.ts`: AI-tilgangen, se «AI-tilgang (MCP)»
- `src/kart/`: `kartflate.ts` (`slippy`: kartbilder, flytting og zoom), `velger.ts` (`pickMap`, kartvelgeren), `stedsnavn.ts` (regning med punkter, søk og navn rundt et punkt, uten DOM) og `stedskart.ts` (knappen «Kart», alle steder i slekten med navnemerkede markører)
- `verktoy/flett.js` (krever Node 22.18, som leser TypeScript direkte): fletter en GEDCOM-fil inn i en JSON-fil med Node, med de samme funksjonene som programmet.
- `GEDCOM-instruks.md` (bare lokalt, ikke i git): beskrivelsen feltene, importreglene og flettingen er laget etter.
- `tests/`: Playwright-skript mot en oppdiktet slekt (`berg.json`, og `felt.ged` med alle GEDCOM-felt). Skjermbilder havner i `tests/ut/`.

## Kjøre
- `npm install`, deretter `npm run dev`, og åpne http://localhost:8000. Porten er låst i `vite.config.ts`, fordi nettleseren knytter de lagrede trærne til adressen. `python -m http.server` virker ikke lenger.
- `Start slektstre.cmd` (dobbeltklikk i Windows) starter det samme, installerer bibliotekene første gang og åpner nettleseren. Kjører programmet alt, åpnes bare nettleseren.
- `Installer slektstre.cmd` gjør klar en ny Windows-maskin: `verktoy/installer.ps1` laster ned Node til `%LOCALAPPDATA%\Slektstre\node` når maskinen ikke har en ny nok, og kjører `npm ci`. Det krever ikke administrator. Startfilen leter der først. `installer.ps1` må ha BOM, ellers leser Windows PowerShell æøå feil.
- `npm run build` kontrollerer typene og bygger til `dist/`. `npm run preview` viser det bygde programmet.
- Tester: `pip install playwright`, og deretter `npm test`, som kjører Vitest, bygger, og kjører Playwright-testene samtidig (`tests/alle.py`). `npm run test:kjerne` kjører bare kjernen, på noen sekunder, og følger med på endringer. Hele utskriften havner i `tests/ut/`. Én test: `python tests/flyt.py`, `modus.py` og så videre. På Windows: sett `PYTHONIOENCODING=utf-8` først når én test kjøres alene.
- Testene bruker installert Chrome mot det bygde programmet. `tests/tjener.py` bygger når noe er endret, og velger en ledig port, så gamle servere aldri forstyrrer. `tjener.Ekte` starter Vite med tomme mapper, for det som gjelder disken (`disk.py`, `bilder.py` og `deling.py`).
- Noen tester skriver bare ut tall og stopper bare ved krasj (`utsnitt.py`, `koblinger.py`, `slektskap.py`), så les utskriften, eller sammenlign den med en eldre versjon. `flyt.py` skal vise `fuzz {'bad': 0, 'miss': 0 ...}`: ingen kort overlapper, og ingen personer mangler. `gedcom.py ekte` kontrollerer tallene i `slekt.GED` og `slekt.json` uten å skrive navn eller endre filene.

## Eldre versjoner
Taggene finnes bare lokalt hos eieren. Taggen `for-react` er siste versjon i ren JavaScript, uten byggesteg. Taggen `med-effekter` er siste versjon med linsene, minikartet, dypzoom, reisen mellom to, segl, plakat, film og 3D-visningene. De var utforsking og er fjernet, og kan utvikles på nytt senere. Hent ikke inn igjen noe av dette uten at eieren ber om det. Programmet skal virke og testene være grønne etter hvert steg, og hvert steg får egne commits på grenen `main`.

## Datamodell
`{name, people: {id: {name, born, died, o}}, unions: {id: {partners: [a, b?], children: [], together, married, divorced, ex, o}}}`
- Barn hører til en union (et foreldrepar), aldri direkte til en person. Slik kan en person ha flere partnere.
- Et barn står i høyst én union. `Core.clean` rydder alt som leses inn. `o` er rekkefølgen ting ble lagt til.
- `together` er året paret ble samboere, `married` året de giftet seg. `Core.since` gir det som kom først, og styrer når partneren vises i tidslinjen.
- Valgfrie felt, som bare finnes når de har innhold: person `sex` (`m`/`f`/`x`), `dead` (død, ukjent år), `aka`, `ev`, `src`, `note`, `img`, `altPar` (andre oppgitte foreldre), `ged`, `rest`. Union `wed` (gift, ukjent år), `ev`, `src`, `note`, `img`, `ged`, `rest`.
- **Hendelser** `ev: [{t, date, place, v, note, src, img, rest}]`. Typene står i `Core.PEV` og `Core.UEV`. Dato er `{y, m, d, q: 'ca'|'før'|'etter'|'mellom', y2, alt, unsure, raw}`.
- **Bilder** `img: [{id, name}]` på hendelser, personer og par. `id` er en kontrollsum med filtype, og selve bildene er filer i mappen `bilder/` (ikke i git), aldri i treet eller `localStorage`. De lagres slik de er, opptil 50 MB. Alt som lager en JSON-fil av treet, skal gå gjennom `packTree`, som legger dem i `bilder` i filen, og `unpack` tar dem inn igjen. GEDCOM får bare filnavnet (`OBJE`). Programmet sletter aldri filer i mappen, for et tre i en annen nettleser kan bruke dem. `moveOld` flytter bilder fra IndexedDB, der de lå først.
- **Årstallene styrer alt som tegnes**, hendelsene bærer detaljene. `sync` i `Core.clean` holder dem like. Endre derfor datoer med `Core.setDate`, les med `Core.eventOf`, og hent en hendelse som skal endres med `Core.ensure`. Flyttes eller løses et par, brukes `Core.takeBond`. `Core.isDead` svarer på om noen er død, ikke `died` alene.
- Alle endringer skal gå gjennom `change()`, som gir angring, tegning og lagring. Funksjonen man gir den, endrer `lager.T` på stedet. Etterpå setter `change` et nytt, ryddet tre, så alt som følger med på `T`, får vite det. Ikke behold personer eller par fra `T` på tvers av endringer.

## Steder på kartet
- `T.places` er `{stedet slik det er skrevet: {lat, lon, name, u}}`, der `name` er stedet i dag og `u` betyr at plasseringen er en antakelse. Dette er de felles punktene: de gjelder alle med samme skrivemåte som ikke har et eget.
- **Egne punkter** `at: {stedet slik det er skrevet: punkt}` ligger på hendelsen, personen eller paret (for notatet) og går foran `places`, for «Lindås» kan være et tettsted for noen og et bestemt hus for andre. Et punkt som velges i kartet, blir eget. Bare når man krysser av for alle, blir det felles. Slå derfor alltid opp med `placeOf(T, sted, e.at)`. `Core.clean` fjerner egne punkter for steder som ikke lenger står der.
- Gårdsnavn i personnavn ligger på personen, `loc: {ord i navnet: nøkkel i places}`, fordi samme etternavn kan komme fra ulike gårder.
- `Core.placeOf`, `placeBits` og `nameBits` finner stedene. `Kartlenker.tsx` lager lenken til Google Maps, som bare inneholder koordinater. Antakelser merkes med «?». Steder uten treff er vanlig tekst.
- Posisjonene er funnet én gang i Kartverkets stedsnavnregister, som ble lastet ned per kommune og søkt i lokalt. 
- **Velge i kart** (bare i Rediger): `mapPlace` for fødested, dødssted og vielsessted, `noteSpot` for notater og merknader, `mapName` for gårdsnavn (alle i `stedvalg.ts`). I dialogene samles valgene i `pend` og lagres først med resten. Et punkt gjelder bare hendelsen, notatet eller personen (gårdsnavn), eventuelt alle med samme navn når man krysser av. Kjente steder i notater blir lenker (`Tekst`).
- **Kart** (`stedskart.ts`) legger seg over treet eller familiene. `Core.spots(T)` gir ett punkt per plassering med hvem som hører til og hvorfor (hendelse, `gard` eller `notat`). `build` samler steder som ligger for tett, og setter navnene der det er plass. Navn uten plass (`.tight`) vises når man peker på markøren. Mens kartet er åpent, viser søket øverst bare stedene til den man velger. Da sier markørene hva som skjedde der, med nummer, og `arrows` tegner buer med pil mellom stoppene i `journey`: etter årstall, og for dåp, konfirmasjon, vielse, død og begravelse uten årstall etter den vanlige rekkefølgen i et liv. Har ikke stedfeltet til en hendelse noe punkt, brukes det ene egne punktet i notatet dens (`whereOf`). Alt annet uten årstall (yrke, bosted, gårdsnavn, steder nevnt i notater) står på kartet uten nummer og pil.
- Kartvelgeren og «Kart» bruker nettet: kartbilder og navn fra Kartverket, OpenStreetMap som valgfritt kart og for søk Kartverket ikke har svar på. Den henter ingenting før den åpnes, og søket sendes bare når brukeren trykker Søk. Testene bruker etterlignede svar.
- I GEDCOM skrives de som `PLAC.MAP` med `LATI` og `LONG`, og som notater på formen «Kart: …» (`mapNote`, `readMapNote`): stedet i dag under `PLAC`, gårdsnavn på personen, og steder ingen hendelse bruker, i `HEAD`. Egne punkter merkes «(eget punkt)» under `PLAC`, og «Kart her: …» for steder i notater. Import gjør dem tilbake til `places` og `loc`, og flettingen fyller inn dem som mangler.

## Plassering
`Core.layout(T, hid, start)` bygger blokker rekursivt fra øverste stamforelder. `hid.up` og `hid.down` er lukkede grener, `hid.only` er et utsnitt. Generasjon 0 er øverst. Speiling («eldste nederst») og retningen skjer først i tegningen (`F()`, `sideways()`, `rowAt(g)`). I et vannrett tre (`lager.sideways`, `slekt.sideways`) er leddene kolonner, og avstanden mellom søsken er `DENSE` av den i et loddrett. Kortene er lave, med navnet på én linje og årstallene under, og så brede som det lengste navnet som vises, krever. Bruk derfor `size()` for målene på et kort i `tegning/`, ikke `W` og `H` (de gjelder plasseringen og viften). `geoSide()` tegner linjene: en fra kanten av hver forelder til et felles punkt (`tx`, `ty`), der knappen for grenen står, og derfra til barna. Viften har ingen retning.

Deretter rydder `untangle` rekkefølgen i radene: færrest mulig kryssende linjer og søsken samlet, foran fødselsrekkefølge. Hele grener flyttes og snus. `settle` gir deretter plassene vannrett: foreldre midt over barna, og alle fra første til siste søsken trekkes sammen. Trær uten kryssinger røres ikke. Arbeidet har et tak (`budget`), ikke en klokke, så samme slekt alltid gir samme tre, og svaret huskes (`memo`). `tracks` fordeler høyden på søskenlinjene etter samme prinsipp.

`Core.fan(L)` gjør radene om til en vifte (`lager.fan`, `slekt.fan` i `localStorage`): samme rekkefølge, men hvert ledd på en bue rundt stamforeldrene nederst. `geoFan()` tegner linjene i vinkel og radius. Kort skal aldri overlappe. `Core.rings(T, L)` er varianten «årringer» (`ring`, `slekt.ring`): radius = `base + (fødselsår - y0) * s`, og bare vinkelen justeres. Partnere som står sammen, flyttes som én enhet (`Unit`), og streken mellom dem og stammen til barna er med i det som skal ha plass, så ingen andre kan bli stående mellom dem. Stamforeldrene står alltid i midten. Manglende år anslås med `Core.times`.

## Strek
`lager.hand` velger mellom rett og håndtegnet strek (`slekt.hand` i `localStorage`). Ujevnhetene kommer fra faste frø per person og par (`rnd`), aldri `Math.random()`, ellers flimrer streken når treet flytter seg. Grenene er fylte former som smalner mot barnet (`taper`), ikke streker; `geo().kids[].P` er midtlinjen. `geo()` og `card()` brukes av både skjerm og eksport. Håndtegnet er gråblyant: strekene fylles med en kornet flis (`lead`), som mønsteret `#blyL`/`#blyD` i SVG og `createPattern` i PNG/PDF.

## Tidslinje
`grow()` lar grenen til et barn gro fra `tm.sprout[barn]` og bli ferdig nøyaktig i fødselsåret, når kortet vises. Veksten følger `year`, ikke CSS-overganger, så glidebryteren virker begge veier. Selve kortet tegnes deretter med CSS-overganger: ramme (`.bx`) og tekst (`.tx`). Kortet har bare navn og år, og et lite ark øverst til høyre når personen, eller et par personen er med i, har kilder, bilder eller nettadresser i et notat (`documented` i `tekst.ts`). Vanlig tekst i et notat gir ikke noe merke. Inngiftede er helt skjult til de blir partnere (`joined`), men plassen er reservert. Kameraet (`camAt(year)`) holder roten i ro midt på og zoomer bare utover, med blikket `AHEAD` sekunder frem.

## Farger
Farge betyr «dette er valgt». Linjer og kort er ellers nøytrale (`STONE`). `duoMark()` merker rett linje fra den valgte personen, eller fra den utsnittet er rundt (`tre.line`, `.sc0`, `.sc1`), og linjene mellom dem (`.lit`). Slektskap og koblinger får samme farge. Partnere som står ved siden av hverandre, har et svakt, nøytralt felt bak seg (`couples` i kjernen, `pairs` og `pairBox` i `linjer.ts`), så de skiller seg fra søsknene. Det finnes ikke i viften og i tidslinjen. Annethvert ledd kan få farget bakgrunn (`lager.bands`, «Striper» i «Visning»). Det er av fra start. Ikke gi grener egne farger: det ble prøvd, og ingen kunne se hva de betydde.

## Slektskap
Shift+klikk på en person til gir `lager.duo`, svaret fra `Core.kinship(T, a, b)`: benevnelse, tekst, og hvilke personer (`people`), barnegrener (`lines`, `union|barn`) og parlinjer (`couples`) som ligger på veien. Resten tones ned med `.duo`. Rekkefølgen er blodslekt (nærmeste felles forfedre), par, inngiftet, felles etterkommere, og til slutt korteste vei. Er kjønnet kjent, brukes det («onkel», «svigermor»). Ellers, og for `x`, brukes nøytrale ord som «onkel/tante».

## Koblinger
«Koblinger» i menyen «Visning» uthever par som var i slekt, eller der familiene var knyttet sammen fra før. `Core.ties(T)` legger parene til i tidsrekkefølge (`times`, men aldri før foreldrenes par): er de to alt forbundet når turen kommer, er det en kobling. Hver ring i treet gir altså ett par, det siste. Blodslekt sjekkes uavhengig av årstall. Visningen bruker `duo` med `ties`: `ends` betyr at alle er uthevet, `at` er den valgte. De nummererte merkene (`#ties`) har fast størrelse på skjermen, så de synes også når 800 personer er zoomet helt ut.

## Grensesnittet
Topplinjen har fem ting: treet, «Visning», «Kart», søk og «Fil», pluss bryteren Bla/Rediger. Linjen nederst i treet har bare zoom, bryteren «Vis alle / Vis utsnitt» og, når utsnittet er rundt en person, bryteren «Vis sidegrener». Utsnittet begynner med ett ledd over og ett under, uten sidegrener, Ctrl+klikk på et kort flytter det til den personen, og antallet velges i menyen som åpnes med et nytt klikk på bryteren (`Utsnitt.tsx`). Nye valg skal inn i en av disse, ikke som nye knapper.
- **Bla og Rediger** (`lager.edit`, `slekt.edit`): de to har de samme opplysningene på de samme plassene. I Bla er feltene `readonly` eller `disabled` og tegnes som ren tekst (`.browse` i CSS), tomme felt er en strek, foreldre og barn er lenker i feltet «Slektskap» (lukket fra start, `slekt.kin`), og knappene som endrer noe, tegnes ikke (`edit` i `Personpanel.tsx`). Angring er skjult. Kort kan aldri dras, heller ikke i Rediger, for det førte til flyttinger ved et uhell: et drag flytter bare utsnittet, og partnere løses i panelet. Nye personer legges til med knappene ved kortet (`#acts`), ikke i panelet. Alt som endrer treet fra en knapp, skal sjekke `can()`. Bla er utgangspunktet, og den første personen i et tomt tre slår på Rediger.
- **Livshendelser** (`Livet` og `Livshendelse` i `Personpanel.tsx`): Født, Døpt, Konfirmert, Gift og Død står alltid i panelet, i den rekkefølgen, også når de er tomme. De er lukket for hver ny person og viser da bare årstallet. Åpne har de dato og sted. Ikonet ved siden av åpner notatet og kildene til hendelsen (`notat` med `t`), som bare kan leses i Bla. Gift er vielsen til paret, med én rad per partner, eller `marr` på personen når ingen partner er kjent. Alle andre hendelser står i listen under, med knappen «Legg til andre hendelser».
- **Visning** er det eneste stedet man bytter visning. Menyen (`VisningMeny.tsx`) har formen på treet (tre, vifte, årringer, familier), det som kan vises i det (koblinger og tidslinjen) og brytere. `work()` går tilbake til en arbeidsvisning og lukker kartet og tidslinjen. Brytere (`role="menuitemcheckbox"`) lar menyen stå åpen.
- En ny dialog får en egen type i `tilstand/dialog.ts` og åpnes med `openDialog`.
- `panelOpen(lager)` sier om sidepanelet vises. Spør aldri DOM-en om det, for React tegner litt etter at lageret er endret, og kameraet trenger svaret med en gang.
- Det React tegner, endres bare gjennom lageret, aldri direkte i DOM-en. `lager.menu` er den åpne menyen, og `timeOn` og `atlasOn` sier hva som er åpent. Innholdet i en meny finnes bare mens den er åpen.
- Familietabellene følger også Bla/Rediger. Radene er like, men navn og år blir felt i Rediger.

## Bak menyvalgene
Menyvalg er funksjoner i `adv` (`visning.ts`) og går gjennom `runMenu`. Slektskap og koblinger følger med i PDF, PNG og SVG (`look` og `lineLook` i `eksport.ts`). Kartet får vite om endringer i treet gjennom `placesChanged`. Modulene i `tegning/` og `kart/` importerer hverandre på kryss, så kode som kjører når en modul lastes, skal bare bruke `felles.ts` og sin egen modul.

## GEDCOM og fletting
- `Core.readGedcom` gir `{T, report}`. Rapporten sier hva som ble tolket annerledes enn feltet sier. Særreglene (`CHR` som gård, bosted eller dåp, årstall i stedfeltet) gjelder bare filer fra BROSKEEP. Ukjente linjer havner i `rest` og skrives ut igjen. Panelet teller bare dem `unread` slipper gjennom, ikke interne id-er og endringstidspunkter.
- Import, eksport og ny import skal gi samme tre, og samme fil.
- `Core.matchGedcom`, `mergePlan` og `applyMerge` er rene funksjoner. Treet vinner alltid: bare det som mangler, fylles inn, og forskjeller krever et valg. Er det tvil om hvem noen er, gjettes det aldri.
- I programmet: «Flett inn GEDCOM …». Sikkerhetskopien må lastes ned før noe endres.
- `node verktoy/flett.js slekt.json slekt.GED` viser bare oppsummeringen (`--tall` skjuler navn). `--skriv` lager sikkerhetskopi og `slekt.flettet.json`. `slekt.json` og `slekt.GED` skal aldri overskrives, og `--skriv` kjøres ikke på dem uten at eieren har sagt ja.
- Navn fra den ekte slekten skal ikke inn i tester, kode eller dokumentasjon.

## To som arbeider i samme tre
`Core.mergeTogether(base, mine, theirs, answers)` fletter to utgaver ut fra den siste felles. Den er en ren funksjon. Man sender filer til hverandre, for eksempel på e-post, uten Git.
- Det bare én har endret, tas med. Har begge endret det samme ulikt, blir det et valg i `clashes`, også når den ene har slettet noe den andre har endret. `twins` er nye personer som kan være lagt inn av begge.
- Svarene gis i `answers`, og funksjonen kjøres på nytt til `done` er sann, for et svar kan gi nye spørsmål. Lagre aldri `T` før det.
- «Send til en annen» og «Hent fra en annen» under «Fil» (`tilstand/deling.ts`, dialogen i `Hent.tsx`). Hver fil som sendes, er en utgave med egen id (`sent`). Den beholder id-ene, mens en vanlig JSON-fil får nye når den åpnes, og kan ikke flettes.
- `T.share` er `{id, has}`: hvilket delt tre dette er, og utgavene det bygger på. Det ligger i treet, så angring av en fletting også glemmer utgaven. Ellers ville det angrede sett ut som slettet neste gang. `markShared` fører opp en sending i hele angrehistorikken.
- Utgavene ligger i `data/utgaver/`, og `lastCommon` finner den siste felles. Mangler den, flettes ingenting. Slett dem aldri.
- Før hver fletting lagres en sikkerhetskopi i `data/sikkerhetskopi/`. Går ikke det, endres ingenting. Etterpå blir man bedt om å sende treet tilbake, om ikke den andre alt har det samme (`compare`).
- Bildene går gjennom `packTree` og `unpack` som ellers. Eieren planlegger å flytte dem til en felles tjeneste på nett, så treet bare har id eller adresse.
- Hendelser har ikke id-er, og kobles etter innhold (`align`). Foreldre velges per barn, så ingen havner hos to par, og `ring` hindrer at noen blir sin egen forfader.

## Kilder i Digitalarkivet
`leads(T, p, now)` i `kjerne/kilder.ts` foreslår kilder til en person, og lager lenker til ferdig utfylte søk. Den er en ren funksjon og henter ingenting. `Kildesok.tsx` viser dem i «Finn i Digitalarkivet» i personpanelet.
- **Hent aldri noe fra digitalarkivet.no med AI-verktøy eller skript.** Nettstedet har ikke noe API, og `robots.txt` stenger ute KI-roboter, også Claude. Brukeren åpner lenkene selv. Lenkeformatet er lest ut av åpne prosjekter på GitHub: `/search/persons/advanced` (avskrifter: `firstname`, `lastname`, `related_first_name`, `roles[]`, `related_roles[]`, `event_year_from`/`_to`, `birth_year_from`/`_to`, `m[]` kommune, `jt[]` folketelling, `sc[]=em` utvandring) og `/search/sources` (bøker: `from`, `to`, `m[]`, `lt[]`).
- Barn står ofte uten etternavn i dåpen, så den søkes med fornavnet og faren. Ellers brukes farsnavnet uten endelse (`Hans*` finner både Hansen og Hansdatter). `genders[]` skal ikke brukes, for det skjuler alle uten oppgitt kjønn.
- `towns` i `kommuner.ts` finner den historiske kommunen fra stedet slik det er skrevet. Finnes navnet flere steder, tas alle med når fylket ikke står der.
- Den som kan være i live (ikke død, og født for under 100 år siden), får ingen forslag, så navnet ikke havner i en lenke. Sperrede år (`OPEN`) foreslås ikke.

## AI-tilgang (MCP)
`server/mcp.ts` er en egen prosess som AI-programmet starter (`node server/mcp.ts`, stdio), uavhengig av om programmet kjører. `.mcp.json` kobler den til Claude Code. Den bruker `@modelcontextprotocol/server` og `zod`, som ikke er med i det bygde programmet.
- Alle endringer går gjennom `edit(T, edits)` i `kjerne/redigering.ts`: en ren funksjon, alt eller ingenting, som kaster en melding skrevet for AI-en. Nye måter å endre på blir en ny `op` der og i skjemaet `change` i `mcp.ts`.
- Skjemaene er strenge, så et feilskrevet felt gir feil og ikke blir oversett. Navn på verktøy og felt er engelske, beskrivelsene norske.
- Første endring av et tre i hver prosess lagrer `data/sikkerhetskopi/ai-<id>-<tid>.json`. `undo_edit` virker bare når filen er slik AI-en etterlot den. Hele trær kan ikke slettes herfra.
- Det åpne programmet viser endringene av seg selv, se «Lagring». Er noe ulagret der, blir det en kopi (`fork`).
- Skriv aldri til stdout i `mcp.ts`, for der går protokollen. Bruk `console.error`.
- `slektstre.mcpb` er utvidelsen for Claude Desktop, pakket av `verktoy/claude/` med `npm run utvidelse`. Den er bare en starter (`start.js`) som kjører `server/mcp.ts` i mappen brukeren velger, så den sjelden må endres. Pakk den på nytt når noe i `verktoy/claude/` er endret.
- Tester: `kjerne/tester/redigering.test.ts` og `tests/mcp.py`, som også kjører den pakkede utvidelsen.

## Lagring
- Ekte slektsdata skal aldri inn i git. `.gitignore` stopper `.json` og `.ged` i prosjektroten.
- **Disken er fasit**: ett tre per fil i `data/`. `endringer.ts` lagrer et halvt sekund etter siste endring. `slekt.local` i `localStorage` er en kopi, `slekt.vent` er trærne som ikke har kommet til disken, og `slekt.rev` utgavene de bygger på. `loadTrees` fletter dem ved oppstart (`start`).
- Hver lagring oppgir utgaven den bygger på. Er filen endret et annet sted (412), lagres vårt som et eget tre, «… (kopi)» (`fork`). Ingenting overskrives i det stille. `refresh` henter nye utgaver når vinduet får fokus, og `follow` ser etter dem hele tiden: `watch` i `visning.ts` spør om `data/merke` hvert 1,5 sekund, og trærne hentes bare når merket er nytt. Det venter mens man drar, skriver i et felt, har en dialog åpen eller bruker tidslinjen. Endringer utenfra beholder utsnittet og det valgte, og kan angres.
- Slettede trær flyttes til `data/slettet/`. En fil som bare er borte, lagres på nytt fra kopien.
- Finnes ikke serverdelen (404 på `data/`, som i de fleste testene), lagres det bare i nettleseren.
- `unsaved()` er sann til alt ligger på disken. `beforeunload` i `visning.ts` stopper lukking av fanen, også for et halvskrevet felt eller en påbegynt dialog (`data-changed`).
- Egne skript mot port 8000 må svare 404 på `**/data/**`, ellers skriver de til de ekte trærne. `give()` laster ned filer.

## GitHub og oppdatering
- Repoet https://github.com/slektstre/slektstre er **offentlig**. Grenen `main` er det brukerne får: alt som sendes dit med `git push`, hentes av `Oppdater slektstre.cmd`. Send bare når eieren ber om det og testene er grønne.
- Ingenting fra den ekte slekten skal dit: ikke navn, steder, årstall eller id-er, heller ikke i commit-meldinger. `GEDCOM-instruks.md` bygger på den ekte filen og ligger derfor bare lokalt.
- `react`, `master` og taggene er historikken fra før repoet ble offentlig. De ligger bare lokalt, og skal aldri sendes.
- `verktoy/oppdater.ps1` henter `main` som zip og bytter ut mappene og filene i den, men aldri `data` og `bilder`. Den tar først en kopi av trærne i `data/sikkerhetskopi/oppdatering-…`, og setter den gamle utgaven tilbake hvis noe går galt. Mapper med `.git` røres ikke. `sjekk.ps1` kjøres av startfilen og sammenligner `utgave.txt` med siste commit på `main`. GitHub fyller ut `utgave.txt` i zip-filen (`export-subst`), så den skal stå urørt i git. `felles.ps1` har det den deler med `installer.ps1`.

## claude.ai
Programmet er bare lokalt. Den gamle artifacten oppdateres ikke lenger.
