import type { ReactNode } from 'react';

const IKON: Record<string, ReactNode> = {
  visning: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
  kart: <><path d="M12 21s7-7.2 7-12a7 7 0 1 0-14 0c0 4.8 7 12 7 12Z" /><circle cx="12" cy="9" r="2.5" /></>,
  bla: <><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></>,
  rediger: <path d="M4 20h4L19 9l-4-4L4 16v4ZM13.5 6.5l4 4" />,
  notat: <><rect x="5" y="4.5" width="14" height="16.5" rx="2" /><path d="M9 2.5v4M15 2.5v4M8.5 11h7M8.5 15h4.5" /></>,
  tre: <><circle cx="12" cy="5" r="2.2" /><circle cx="5" cy="19" r="2.2" /><circle cx="12" cy="19" r="2.2" /><circle cx="19" cy="19" r="2.2" /><path d="M12 7.2v9.6M5 16.8v-2.3a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v2.3" /></>,
  vifte: <><path d="M2.5 19a9.5 9.5 0 0 1 19 0M7 19a5 5 0 0 1 10 0" /><circle cx="12" cy="19" r="1.6" /><path d="M12 9.5v4.5M5.3 12.3l3.2 3.2M18.7 12.3l-3.2 3.2" /></>,
  ringer: <><circle cx="12" cy="12" r="9.5" /><circle cx="12" cy="12" r="6" /><circle cx="12" cy="12" r="2.4" /></>,
  familier: <><rect x="3" y="4" width="18" height="16" rx="2.5" /><path d="M3 9.5h18M3 14.7h18M14 9.5V20" /></>,
};
export const Ikon = ({ navn }: { navn: string }) => <svg className="i" viewBox="0 0 24 24" aria-hidden="true">{IKON[navn]}</svg>;
