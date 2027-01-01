import { Etiquette } from '@/components/ui/Etiquette';
import { moisAnneeFr } from '@/lib/format';
import { ACTUALISATION_DU_SITE } from '@/lib/metadonnees';

/**
 * Pastille « Site actualisé en janvier 2027 » : la date de la dernière actualisation d'ensemble du site
 * (`ACTUALISATION_DU_SITE`, lib/metadonnees.ts), affichée dans l'en-tête de l'accueil et dans le pied de page.
 * Selon la charte, c'est une étiquette rectangulaire (`Etiquette`), pas une pilule : ton « or » (surligneur) sur fond
 * clair, cadre blanc sur les aplats sombres (`surFondSombre`). Le mois vient de la constante : rien à retoucher ici
 * lors de la prochaine actualisation.
 */
export function PastilleActualisation({ surFondSombre = false, className }: { surFondSombre?: boolean; className?: string }) {
  return (
    <Etiquette tone="or" surFondSombre={surFondSombre} className={className}>
      <time dateTime={ACTUALISATION_DU_SITE}>Site actualisé en {moisAnneeFr(ACTUALISATION_DU_SITE)}</time>
    </Etiquette>
  );
}
