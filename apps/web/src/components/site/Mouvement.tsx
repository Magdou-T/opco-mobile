'use client';

import { useEffect } from 'react';
import {
  ATTRIBUT_MOUVEMENT,
  ATTRIBUT_VU,
  MOUVEMENT_PRET,
  courbeDeSortie,
  ecrireCompte,
  lireCompte,
  lireDuree,
} from '@/lib/mouvement';

/**
 * Observateur du mouvement (globals.css, section « Mouvement ») : ne rend rien. Il pose `data-vu` sur chaque élément
 * `.revele`, `.cascade`, `.trace` ou `.scene` qui entre à l'écran ; la feuille de style fait le reste.
 *
 * - Une révélation ne joue qu'une fois. Une scène `.scene-rejouable` rejoue quand elle revient à l'écran après en être
 *   sortie en entier ; aucune animation ne tourne en boucle.
 * - Dans une scène, un montant `[data-compte]` se compte de zéro à sa valeur, au moment où sa ligne paraît (délais lus
 *   dans les variables `--depart` et `--delai`), puis reprend son texte d'origine au caractère près.
 * - Sans l'attribut de la racine (mouvement réduit, navigateur ancien, délai de secours écoulé), il ne fait rien.
 *
 * Posé une fois dans le gabarit : il suit aussi le contenu ajouté après coup (changement de page, écran de résultats).
 */

const CIBLES = '.revele, .cascade, .trace, .scene';
const DUREE_DU_COMPTE_MS = 900;
const DELAI_DE_RATTRAPAGE_MS = 700;

export function Mouvement() {
  useEffect(() => {
    const racine = document.documentElement;
    if (!racine.hasAttribute(ATTRIBUT_MOUVEMENT)) return;
    racine.setAttribute(ATTRIBUT_MOUVEMENT, MOUVEMENT_PRET);

    /* Textes d'origine des montants en cours de compte, et leurs minuteries. */
    const origines = new Map<HTMLElement, string>();
    const minuteries = new Map<HTMLElement, { attente?: number; image?: number }>();

    const arreter = (el: HTMLElement) => {
      const m = minuteries.get(el);
      if (m?.attente !== undefined) window.clearTimeout(m.attente);
      if (m?.image !== undefined) window.cancelAnimationFrame(m.image);
      minuteries.delete(el);
      const texte = origines.get(el);
      if (texte !== undefined) el.textContent = texte;
      origines.delete(el);
    };

    const compter = (scene: HTMLElement) => {
      const depart = lireDuree(getComputedStyle(scene).getPropertyValue('--depart'));
      for (const el of scene.querySelectorAll<HTMLElement>('[data-compte]')) {
        arreter(el);
        const texte = el.textContent ?? '';
        const compte = lireCompte(texte);
        if (!compte) continue;
        origines.set(el, texte);
        el.textContent = ecrireCompte(compte, 0);
        const debutDuCompte = depart + lireDuree(getComputedStyle(el).getPropertyValue('--delai'));
        const minuterie: { attente?: number; image?: number } = {};
        minuteries.set(el, minuterie);
        minuterie.attente = window.setTimeout(() => {
          const debut = performance.now();
          const image = (maintenant: number) => {
            const part = (maintenant - debut) / DUREE_DU_COMPTE_MS;
            if (part >= 1) {
              arreter(el);
              return;
            }
            el.textContent = ecrireCompte(compte, courbeDeSortie(part));
            minuterie.image = window.requestAnimationFrame(image);
          };
          minuterie.image = window.requestAnimationFrame(image);
        }, debutDuCompte);
      }
    };

    /* Rattrapages en attente : un élément présent à l'écran sans avoir passé la ligne d'entrée. */
    const rattrapages = new Map<HTMLElement, number>();
    const oublier = (el: HTMLElement) => {
      const attente = rattrapages.get(el);
      if (attente !== undefined) window.clearTimeout(attente);
      rattrapages.delete(el);
    };

    const voir = (el: HTMLElement) => {
      oublier(el);
      if (el.hasAttribute(ATTRIBUT_VU)) return;
      el.setAttribute(ATTRIBUT_VU, '');
      if (el.classList.contains('scene')) compter(el);
      if (!el.classList.contains('scene-rejouable')) {
        entree.unobserve(el);
        presence.unobserve(el);
      }
    };

    /* Entrée : l'élément a passé une ligne placée à 12 % du bas de l'écran. */
    const entree = new IntersectionObserver(
      (entrees) => {
        for (const e of entrees) if (e.isIntersecting) voir(e.target as HTMLElement);
      },
      { rootMargin: '0px 0px -12% 0px' },
    );

    /* Présence : un élément à l'écran qui ne peut pas passer la ligne d'entrée (bas de page, cadre aussi haut que son
       contenu en mode intégré) est révélé au bout de 700 ms : rien de visible ne reste masqué. Une scène rejouable se
       réarme quand plus rien d'elle n'est à l'écran. */
    const presence = new IntersectionObserver((entrees) => {
      for (const e of entrees) {
        const el = e.target as HTMLElement;
        if (e.isIntersecting) {
          if (!el.hasAttribute(ATTRIBUT_VU) && !rattrapages.has(el)) {
            rattrapages.set(el, window.setTimeout(() => voir(el), DELAI_DE_RATTRAPAGE_MS));
          }
          continue;
        }
        oublier(el);
        if (el.classList.contains('scene-rejouable')) {
          el.removeAttribute(ATTRIBUT_VU);
          for (const montant of el.querySelectorAll<HTMLElement>('[data-compte]')) arreter(montant);
        }
      }
    });

    const suivre = (el: HTMLElement) => {
      entree.observe(el);
      presence.observe(el);
    };
    document.querySelectorAll<HTMLElement>(CIBLES).forEach(suivre);

    /* Contenu ajouté après coup (changement de page, écran rendu dans le navigateur) : il est suivi à son tour, pour
       qu'un élément à révéler ne reste jamais masqué. */
    const ajouts = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const noeud of mutation.addedNodes) {
          if (!(noeud instanceof HTMLElement)) continue;
          if (noeud.matches(CIBLES)) suivre(noeud);
          noeud.querySelectorAll<HTMLElement>(CIBLES).forEach(suivre);
        }
      }
    });
    ajouts.observe(document.body, { childList: true, subtree: true });

    return () => {
      ajouts.disconnect();
      entree.disconnect();
      presence.disconnect();
      for (const el of [...rattrapages.keys()]) oublier(el);
      for (const el of [...origines.keys()]) arreter(el);
    };
  }, []);

  return null;
}
