// ============================================================
// Mesure d'audience : Matomo, installé par SFG Développement sur son propre hébergement (stats.formationobligatoire.fr,
// la même installation que formationobligatoire.fr, avec un site distinct dans Matomo). Réglages qui la dispensent de
// consentement selon la CNIL :
// - aucun cookie (`disableCookies`) ;
// - l'adresse envoyée est celle de la page SANS paramètres ni ancre : l'adresse du simulateur peut porter un nom
//   d'entreprise, un SIREN ou un coût (`?entreprise=…&siren=…`), qui ne doivent jamais partir ;
// - adresses IP anonymisées, données brutes supprimées au bout de 25 mois, aucun croisement avec un autre site
//   (réglages faits dans l'administration de Matomo) ;
// - droit d'opposition sur la page des mentions légales (#mesure-audience).
// Les événements ne portent que des libellés fixes et le nom de l'OPCO : jamais un SIRET, un montant ou une saisie.
// ID_SITE_MATOMO à null : aucun code de suivi n'est publié. Tests : tests/mesure-audience.test.ts.
// ============================================================

/** Adresse de l'installation Matomo, avec la barre finale. */
export const ADRESSE_MATOMO = 'https://stats.formationobligatoire.fr/';

/** Numéro du site financementopco dans Matomo (Administration, Sites web, Gérer). null : mesure désactivée. */
export const ID_SITE_MATOMO: number | null = 2;

/** La mesure est active : un numéro de site est renseigné. */
export const MESURE_ACTIVE = ID_SITE_MATOMO !== null;

/**
 * Script en ligne de l'en-tête : réglages du traceur puis chargement de matomo.js. Il n'enregistre aucune page : c'est
 * le composant `MesureAudience` qui le fait, à l'arrivée puis à chaque changement de page, avec une adresse nettoyée.
 * Chaîne vide quand la mesure est désactivée.
 */
export const SCRIPT_MATOMO = MESURE_ACTIVE
  ? `var _paq=window._paq=window._paq||[];_paq.push(['disableCookies']);_paq.push(['enableLinkTracking']);` +
    `_paq.push(['setTrackerUrl','${ADRESSE_MATOMO}matomo.php']);_paq.push(['setSiteId','${ID_SITE_MATOMO}']);` +
    `var g=document.createElement('script');g.async=true;g.src='${ADRESSE_MATOMO}matomo.js';document.head.appendChild(g);`
  : '';

/** Script du formulaire d'opposition fourni par Matomo, affiché dans l'élément `#matomo-opt-out`. */
export const SCRIPT_OPPOSITION =
  `${ADRESSE_MATOMO}index.php?module=CoreAdminHome&action=optOutJS&divId=matomo-opt-out&language=fr&showIntro=1`;

/** Adresse de la page sans paramètres ni ancre : seule cette forme part vers Matomo. */
export function adresseSuivie(href: string): string {
  const u = new URL(href);
  return u.origin + u.pathname;
}

type Commande = (string | number)[];

/** File de commandes du traceur : créée si matomo.js n'est pas encore là, il la lira en arrivant. */
function file(): Commande[] | null {
  if (!MESURE_ACTIVE || typeof window === 'undefined') return null;
  const w = window as unknown as { _paq?: Commande[] };
  w._paq ??= [];
  return w._paq;
}

/** Enregistre une page vue. `precedente` : adresse (nettoyée) de la page d'avant, pour une navigation sur le site. */
export function suivrePage(adresse: string, titre: string, precedente: string | null): void {
  const f = file();
  if (!f) return;
  if (precedente) f.push(['setReferrerUrl', precedente]);
  f.push(['setCustomUrl', adresse], ['setDocumentTitle', titre], ['trackPageView']);
}

/** Enregistre un événement : catégorie et action fixes, nom facultatif (le nom d'un OPCO, jamais une saisie). */
export function suivreEvenement(categorie: string, action: string, nom?: string): void {
  const f = file();
  if (!f) return;
  f.push(nom ? ['trackEvent', categorie, action, nom] : ['trackEvent', categorie, action]);
}
