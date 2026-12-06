import flowerUrl from '../assets/empty-state.svg';

type EmptyStateProps = {
  title: string;
  text: string;
};

/**
 * A message in place of a list that has nothing to show, with the prototype's illustration, as its
 * `.empty`: "You are amazing! There is no more task to do."
 */
export function EmptyState({title, text}: EmptyStateProps) {
  return (
    <div className="pt-2 pb-4 text-center">
      {/* The flower from the prototype's `FLOWER`, decorative: the title and the text say it all.
          An image, as the logo, so it stays out of the JavaScript bundle. Inline and on the
          baseline, as the prototype's `<svg>` (Tailwind's base styles make an image a block aligned
          to the middle), so the line it sits on leaves the same space under it. */}
      <img src={flowerUrl} alt="" className="inline h-auto w-[150px] align-baseline" />
      <strong className="mt-2 block text-small">{title}</strong>
      <span className="text-caption text-text-secondary">{text}</span>
    </div>
  );
}
