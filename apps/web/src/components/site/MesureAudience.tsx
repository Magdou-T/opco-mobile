'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { MESURE_ACTIVE, adresseSuivie, suivrePage } from '@/lib/mesure-audience';

/**
 * Page vue à l'arrivée puis à chaque changement de page (navigation sans rechargement du routeur). L'enregistrement
 * attend le tour suivant de la boucle : le titre de la nouvelle page est alors en place. Rien sans numéro de site.
 */
export function MesureAudience() {
  const chemin = usePathname();
  const precedente = useRef<string | null>(null);

  useEffect(() => {
    if (!MESURE_ACTIVE) return;
    const minuteur = window.setTimeout(() => {
      const adresse = adresseSuivie(window.location.href);
      suivrePage(adresse, document.title, precedente.current);
      precedente.current = adresse;
    }, 0);
    return () => window.clearTimeout(minuteur);
  }, [chemin]);

  return null;
}

/** Formulaire d'opposition de Matomo (mentions légales) : son script est chargé à l'affichage de la page. */
export function OppositionMesure({ script }: { script: string }) {
  useEffect(() => {
    const element = document.createElement('script');
    element.src = script;
    element.async = true;
    document.body.appendChild(element);
    return () => element.remove();
  }, [script]);

  return <div id="matomo-opt-out" />;
}
