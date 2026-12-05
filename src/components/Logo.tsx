import {useTranslation} from 'react-i18next';
import logoUrl from '../assets/logo-full.svg';

/**
 * The Zentask logo, the pictogram and the word, from the prototype (its `LOGO`). The scaffold's
 * `src/assets/logo.svg` has only the pictogram. Set its height with `className`.
 *
 * An image rather than inline SVG: its colors are fixed, and as a file it stays out of the
 * JavaScript bundle and the browser caches it on its own.
 */
export function Logo({className}: {className?: string}) {
  const {t} = useTranslation();

  return <img src={logoUrl} alt={t('app.title')} className={className} />;
}
