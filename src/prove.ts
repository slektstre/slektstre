// Det testene bruker for å se rett inn i programmet. Finnes bare på localhost.
import { Core } from './kjerne/index.ts';
import { pdf } from './tegning/eksport.ts';
import { tre } from './tegning/felles.ts';
import { load } from './tegning/filer.ts';
import { geo, target } from './tegning/linjer.ts';
import { tm } from './tegning/tidslinje.ts';
import { goTo, select } from './tegning/valg.ts';
import { closeMenus, shape } from './tegning/visning.ts';
import { lager } from './tilstand/lager.ts';

if (location.hostname === 'localhost') Object.assign(self, {
  Core,
  App: { closeMenus, shape, goTo, select, get edit() { return lager.edit; }, get hand() { return lager.hand; }, get sel() { return lager.sel; }, get ties() { return !!lager.duo && 'ties' in lager.duo; } },
  app: { load, geo, target, pdf, tm: () => tm, get T() { return lager.T; }, get L() { return tre.L; } },
});
