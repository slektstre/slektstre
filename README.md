# Slektstre

Program for å lage, tegne og spille av slektstrær. Det kjører på din egen maskin, og slekten din lagres bare der.

## Ta det i bruk (Windows)
1. [Last ned programmet](https://github.com/slektstre/slektstre/archive/refs/heads/main.zip).
2. Høyreklikk på zip-filen, velg «Pakk ut alle», og legg mappen der du vil ha den, for eksempel under Dokumenter.
3. Dobbeltklikk på `Installer slektstre.cmd`. Advarer Windows om en ukjent utgiver, velger du «Mer info» og «Kjør likevel».
4. Dobbeltklikk på `Start slektstre.cmd` hver gang du vil bruke programmet.

## Finne kilder i Digitalarkivet
Klikk på en person, og åpne «Finn i Digitalarkivet» i panelet til høyre. Programmet foreslår dåp, konfirmasjon, vigsel, begravelse, folketellinger og utvandring ut fra årstallene, stedene og familien som er lagt inn.

- **Søk** åpner digitalarkivet.no med navn, år og sted fylt ut, og finner det som er skrevet av til søkbar tekst.
- **Hele landet** er det samme søket uten sted. Prøv det når personen kan ha flyttet.
- **Skannede bøker** viser kirkebøkene for stedet og tiden, også dem som bare finnes som bilder.

Dåpen oppgir foreldrene, og fra 1877 som regel også fødselsårene deres. Legg dem inn, så foreslår programmet dåpen til foreldrene, og slik kommer du ett ledd bakover om gangen.

Ingenting sendes før du klikker på en lenke. Personer som kan være i live, får ingen forslag.

## Bruke Claude i slektstreet
Claude kan lese, bygge, utvide og redigere trærne dine. Du trenger appen [Claude for Windows](https://claude.com/download), og Slektstre må være installert som beskrevet over.

**Merk:** Det Claude leser fra treet, sendes til Anthropic. Tenk særlig på opplysninger om personer som lever.

### Koble til (én gang)
1. Åpne Claude, og velg «Settings» og «Desktop app».
2. Klikk på «Manage» ved siden av «Extensions», helt nederst på siden.
3. Klikk på «Advanced settings», og deretter «Install Extension…» under «Extension Developer».
4. Velg filen `slektstre.mcpb` i mappen til Slektstre, og godta installeringen.
5. Når Claude spør etter «Mappen med Slektstre», velger du mappen der `Start slektstre.cmd` ligger.
6. **Slå på utvidelsen** med bryteren på siden til Slektstre under «Extensions». Claude gjør det ikke selv.
7. Start en ny chat, og skriv: «Vis trærne i Slektstre.»

I eldre utgaver av Claude ligger «Extensions» rett under «Settings».

### Bruke det
Skriv hva du vil ha gjort, og hvilket tre det gjelder: «Legg til Kari Moe, født 1901, i treet Slekten Vik» eller «Finn årstall som ikke kan stemme». Slektstre trenger ikke å være åpent. Er det åpent, vises endringene av seg selv etter et par sekunder.

Første gang Claude endrer et tre i en økt, legges det en kopi i `data/sikkerhetskopi`. Du kan også be Claude angre.

### Virker det ikke?
- **Claude leter andre steder, for eksempel i filer eller Notion:** Da er utvidelsen som regel slått av. Slå den på (punkt 6), og start en ny chat. Hjelper ikke det, avslutt Claude helt (høyreklikk på ikonet ved klokken og velg «Quit»), og start på nytt.
- **Utvidelsen gir feil:** Kontroller at riktig mappe er valgt i innstillingene for utvidelsen, og kjør `Installer slektstre.cmd` på nytt. Årsaken står i filen som begynner med `mcp-server-`, i mappen `%LOCALAPPDATA%\Claude\logs`.
- **«Install Extension…» mangler:** I en jobb- eller skolekonto kan administratoren ha sperret for egne utvidelser.
- **Du har flyttet mappen:** Velg den nye plasseringen i innstillingene for utvidelsen.

### Claude Code
Start `claude` i mappen til Slektstre, og godkjenn serveren `slektstre`. Den er alt satt opp i `.mcp.json`.

## Hente ny utgave
Programmet ser etter en ny utgave på GitHub hver gang det starter, og spør om du vil oppdatere. Det sender ingenting om slekten din. Du kan også lukke programmet og dobbeltklikke på `Oppdater slektstre.cmd`.

Trærne og bildene dine blir liggende. Ikke slett mappen, for de ligger i den (`data` og `bilder`).
