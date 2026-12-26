import type { ReactNode } from 'react';

/** Rammen rundt en dialog. ok får knappens verdi og skjemaet. Knapper med data-x="cancel" lukker, se Dialog.tsx. */
export function Skjema({ title, yes, no = 'Avbryt', before, after, err, ok, children }: { title: string; yes: string; no?: string | null; before?: ReactNode; after?: ReactNode; err?: string; ok: (form: HTMLFormElement, how: string | undefined) => void; children?: ReactNode }) {
  return <form method="dialog" onSubmit={e => { e.preventDefault(); ok(e.currentTarget, ((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value); }}>
    <h2>{title}</h2>{children}{err !== undefined && <p className="warn" id="qerr" hidden={!err}>{err}</p>}
    <div className="end">{before}{no && <button type="button" data-x="cancel">{no}</button>}{after}<button className="pri" value="ok">{yes}</button></div></form>;
}
/** Verdien i feltet med denne id-en, eller tom når det ikke finnes. */
export const val = (f: HTMLFormElement, id: string): string => (f.elements.namedItem(id) as HTMLInputElement | null)?.value.trim() ?? '';
export const checked = (f: HTMLFormElement, id: string): boolean => !!(f.elements.namedItem(id) as HTMLInputElement | null)?.checked;
