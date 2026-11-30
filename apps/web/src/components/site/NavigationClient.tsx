'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import type { FocusEvent, MouseEvent, ReactNode } from 'react';
import { cx } from '@/lib/cx';

/**
 * Parties de l'en-tête qui s'exécutent dans le navigateur, et rien d'autre : la page active (usePathname) et le menu
 * des petits écrans. Le logo, les icônes et le bouton principal sont rendus par le composant serveur SiteHeader et
 * passés ici tout faits : leur code ne part pas dans le navigateur.
 */

/* Une entrée par public (employeurs, salariés, demandeurs d'emploi, titulaires d'un CPF) : chacun trouve sa page en un
   clic ; les guides thématiques (OPCO, obligations, former sans budget, alternance) partent de la page Employeurs et du
   pied de page. Libellés plus courts que les précédents (68 caractères au lieu de 76) : la ligne de 1 280 px tient. */
const NAVIGATION = [
  { href: '/simulateur', label: 'Simulateur' },
  { href: '/employeurs', label: 'Employeurs' },
  { href: '/salaries', label: 'Salariés' },
  { href: '/demandeurs-emploi', label: "Demandeurs d'emploi" },
  { href: '/cpf', label: 'CPF' },
  { href: '/baremes-opco', label: 'Barèmes OPCO' },
  { href: '/contact', label: 'Contact' },
];

/** Page active : l'adresse elle-même ou une de ses sous-pages (export avec barre oblique finale). */
function estActive(chemin: string, href: string): boolean {
  const c = chemin.length > 1 ? chemin.replace(/\/+$/, '') : chemin;
  return c === href || c.startsWith(`${href}/`);
}

/* Charte financementopco : liens de texte, page active soulignée d'un trait de 2 px (aucune pilule ni pastille). Dans
   l'en-tête, un trait bleu de Prusse se tire sous un lien survolé (`.nav-trait`, globals.css) ; dans le menu des petits
   écrans, le lien se souligne. */
const VARIANTES = {
  /**
   * Une seule ligne d'en-tête (à partir de 1 280 px) : libellés de 14 px, pilules serrées. Mesuré à 1 280 px avec une
   * barre de défilement classique (1 217 px utiles) : logo 263, navigation 675, bouton 226, il reste une vingtaine de px.
   */
  ligne: {
    liste: 'flex items-center gap-0.5',
    lien: 'inline-flex h-11 items-center px-2 text-sm whitespace-nowrap underline-offset-[0.45em] transition-[color]',
    inactif: 'nav-trait text-texte hover:text-prusse',
  },
  /** Seconde ligne, sous l'en-tête collant (1 024 à 1 279 px) : elle défile avec la page. */
  'seconde-ligne': {
    liste: 'mx-auto flex h-12 max-w-6xl items-center gap-1 px-4 sm:px-6 [&>li:first-child]:-ml-3',
    lien: 'inline-flex h-11 items-center px-3 text-[0.9375rem] underline-offset-[0.45em] transition-[color]',
    inactif: 'nav-trait text-texte [--marge-trait:0.75rem] hover:text-prusse',
  },
  /** Menu des petits écrans : cibles de 48 px. */
  menu: {
    liste: 'mx-auto max-w-6xl px-4 py-3 sm:px-6',
    lien: 'flex min-h-12 items-center gap-3 border-b border-filet px-1 text-base underline-offset-[0.4em] transition-[color]',
    inactif: 'text-texte hover:text-prusse hover:underline hover:decoration-1',
  },
} as const;

export function LiensNavigation({
  variante,
  chevron,
}: {
  variante: keyof typeof VARIANTES;
  /** Icône de fin de ligne du menu (rendue par le serveur). */
  chevron?: ReactNode;
}) {
  const chemin = usePathname() ?? '/';
  const v = VARIANTES[variante];
  const menu = variante === 'menu';
  return (
    <ul className={v.liste}>
      {NAVIGATION.map((item) => {
        const actif = estActive(chemin, item.href);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={actif ? 'page' : undefined}
              className={cx(
                v.lien,
                actif
                  ? 'font-semibold text-texte underline decoration-prusse decoration-2'
                  : v.inactif,
              )}
            >
              {menu ? <span className="flex-1">{item.label}</span> : item.label}
              {menu && chevron}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Affiche son contenu partout sauf sur le simulateur (le bouton principal y mènerait à la page en cours). */
export function HorsDuSimulateur({ children }: { children: ReactNode }) {
  const chemin = usePathname() ?? '/';
  return estActive(chemin, '/simulateur') ? null : children;
}

/**
 * Menu des petits écrans (sous 1 024 px) : bouton « Menu » (aria-expanded, aria-controls) et panneau posé sous l'en-tête,
 * avec un voile sur la page. Il se ferme par Échap (le focus revient au bouton), par un clic sur le voile, par un lien du
 * panneau (le focus revient au bouton), quand le focus le quitte (Tab après le dernier lien, Maj+Tab avant le bouton :
 * rien ne reste masqué sous le panneau) et à chaque changement de page.
 */
export function MenuMobile({
  iconeOuvrir,
  iconeFermer,
  children,
}: {
  iconeOuvrir: ReactNode;
  iconeFermer: ReactNode;
  children: ReactNode;
}) {
  const chemin = usePathname() ?? '/';
  // Le menu est ouvert pour une page donnée. Dès que la page change (lien, retour ou avance de l'historique), l'état est
  // remis à zéro pendant le rendu, sans effet : sinon revenir par l'historique sur la page où il était ouvert le
  // rouvrirait seul.
  const [ouvertSur, setOuvertSur] = useState<string | null>(null);
  if (ouvertSur !== null && ouvertSur !== chemin) setOuvertSur(null);
  const ouvert = ouvertSur === chemin;
  const bouton = useRef<HTMLButtonElement>(null);

  const fermer = (rendreLeFocus: boolean) => {
    setOuvertSur(null);
    if (rendreLeFocus) bouton.current?.focus();
  };

  useEffect(() => {
    if (!ouvert) return;
    const surTouche = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOuvertSur(null);
        bouton.current?.focus();
      }
    };
    document.addEventListener('keydown', surTouche);
    return () => document.removeEventListener('keydown', surTouche);
  }, [ouvert]);

  const surSortieDuFocus = (e: FocusEvent<HTMLDivElement>) => {
    const suivant = e.relatedTarget;
    if (ouvert && suivant instanceof Node && !e.currentTarget.contains(suivant)) setOuvertSur(null);
  };

  const surClicDansLeMenu = (e: MouseEvent<HTMLElement>) => {
    if (e.target instanceof Element && e.target.closest('a')) fermer(true);
  };

  return (
    <div className="lg:hidden" onBlur={surSortieDuFocus}>
      <button
        ref={bouton}
        type="button"
        className="inline-flex size-11 items-center justify-center gap-2 rounded-[3px] border-[1.5px] border-encre text-sm font-semibold text-texte transition-[background-color] hover:bg-papier-fonce min-[400px]:w-auto min-[400px]:px-4"
        onClick={() => setOuvertSur(ouvert ? null : chemin)}
        aria-expanded={ouvert}
        aria-controls="menu-mobile"
      >
        {ouvert ? iconeFermer : iconeOuvrir}
        {/* Sous 400 px, l'icône seule tient à côté du logo ; « Menu » reste le nom du bouton. */}
        <span className="sr-only min-[400px]:not-sr-only">Menu</span>
      </button>
      <div
        aria-hidden="true"
        onClick={() => fermer(false)}
        className={cx('fixed inset-x-0 top-16 bottom-0 bg-encre/40', !ouvert && 'hidden')}
      />
      <nav
        id="menu-mobile"
        aria-label="Navigation principale"
        hidden={!ouvert}
        onClick={surClicDansLeMenu}
        className="absolute inset-x-0 top-full max-h-[calc(100dvh-4rem)] overflow-y-auto border-y border-encre bg-papier"
      >
        {children}
      </nav>
    </div>
  );
}
