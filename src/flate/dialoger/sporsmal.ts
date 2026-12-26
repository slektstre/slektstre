// Spørsmål som stilles fra flere steder.
import type { Id, Tree } from '../../kjerne/typer.ts';
import { openDialog } from '../../tilstand/dialog.ts';
import { addTree, change, deleteTree, onDisk } from '../../tilstand/endringer.ts';
import { removePerson } from '../../tilstand/handlinger.ts';
import { lager } from '../../tilstand/lager.ts';
import { nm } from '../tekst.ts';

export const askRemove = (T: Tree, p: Id): void => openDialog({ k: 'bekreft', title: `Slette ${nm(T, p)}?`, text: 'Partnere og barn blir værende i treet. Du kan angre etterpå.', yes: 'Slett', ok: () => removePerson(p) });
export const askNewTree = (): void => openDialog({ k: 'navn', title: 'Nytt slektstre', value: '', ok: name => addTree({ name, people: {}, unions: {} }) });
export const askRenameTree = (): void => openDialog({ k: 'navn', title: 'Gi nytt navn', value: lager.T!.name, ok: name => change(() => { lager.T!.name = name; }) });
export const askDeleteTree = (): void => openDialog({ k: 'bekreft', title: `Slette «${lager.T!.name}»?`, text: `Hele treet med ${Object.keys(lager.T!.people).length} personer slettes. ${onDisk() ? 'Filen flyttes til mappen «data/slettet», og kan hentes tilbake derfra med «Åpne JSON».' : 'Dette kan ikke angres.'}`, yes: 'Slett treet', ok: deleteTree });
