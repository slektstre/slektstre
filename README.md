# Slektstre

Program for å lage, tegne og spille av slektstrær. Det kjører på din egen maskin, og slekten din lagres bare der.

## Ta det i bruk (Windows)
1. [Last ned programmet](https://github.com/slektstre/slektstre/archive/refs/heads/main.zip).
2. Høyreklikk på zip-filen, velg «Pakk ut alle», og legg mappen der du vil ha den, for eksempel under Dokumenter.
3. Dobbeltklikk på `Installer slektstre.cmd`. Advarer Windows om en ukjent utgiver, velger du «Mer info» og «Kjør likevel».
4. Dobbeltklikk på `Start slektstre.cmd` hver gang du vil bruke programmet.

## La en AI hjelpe til
En AI som støtter MCP, kan lese, bygge, utvide og redigere trærne dine. Den bruker de samme filene som programmet, og programmet trenger ikke å være åpent.

**Merk:** Det AI-en leser fra treet, sendes til leverandøren av AI-en. Tenk særlig på opplysninger om personer som lever.

- **Claude Code:** Start `claude` i denne mappen, og godkjenn serveren `slektstre`.
- **Claude Desktop:** Velg «Settings», «Developer» og «Edit Config», og legg inn dette med stien til din egen mappe. Start deretter Claude på nytt.

```json
{
  "mcpServers": {
    "slektstre": {
      "command": "node",
      "args": ["C:\\Users\\navn\\Documents\\slektstre\\server\\mcp.ts"]
    }
  }
}
```

Fant ikke Claude `node`, skriver du hele stien i `command`. Har du brukt `Installer slektstre.cmd`, kan den være `C:\\Users\\navn\\AppData\\Local\\Slektstre\\node\\node.exe`.

Be for eksempel om «Legg til besteforeldrene mine i slektstreet» eller «Finn årstall som ikke kan stemme». Endringene vises når du går tilbake til programmet. Første gang AI-en endrer et tre i en økt, legges det en kopi i `data/sikkerhetskopi`, og du kan be den angre.

## Hente ny utgave
Programmet ser etter en ny utgave på GitHub hver gang det starter, og spør om du vil oppdatere. Det sender ingenting om slekten din. Du kan også lukke programmet og dobbeltklikke på `Oppdater slektstre.cmd`.

Trærne og bildene dine blir liggende. Ikke slett mappen, for de ligger i den (`data` og `bilder`).
