// The Tailwind theme, built from the design tokens so that `tokens.ts` stays the single source
// of colors and typography (ADR-004). Loaded from `src/index.css` with `@config`.
// Not typed with Tailwind's `Config`: the package ships its types only through `exports`, which
// the scaffold's `moduleResolution: node` cannot resolve.
import {
  colors,
  fontFamily,
  fontSizes,
  fontWeights,
  gradients,
  monoFontFamily,
  radii,
  shadows,
} from './tokens';

export default {
  theme: {
    // Colors, font sizes and font weights replace Tailwind's defaults: only the tokens exist.
    colors,
    fontSize: {
      'heading-1': fontSizes.heading[1],
      'heading-2': fontSizes.heading[2],
      'heading-3': fontSizes.heading[3],
      base: fontSizes.text.base,
      small: fontSizes.text.small,
      caption: fontSizes.text.caption,
      tiny: fontSizes.text.tiny,
    },
    fontWeight: {
      'heading-1': `${fontWeights.heading[1]}`,
      'heading-2': `${fontWeights.heading[2]}`,
      'heading-3': `${fontWeights.heading[3]}`,
      base: `${fontWeights.text.base}`,
      alternative: `${fontWeights.text.alternative}`,
    },
    fontFamily: {
      sans: fontFamily,
      mono: monoFontFamily,
    },
    // Radii, shadows and gradients extend the defaults (`rounded-full`, `rounded-lg`, ...).
    extend: {
      backgroundImage: gradients,
      borderRadius: radii,
      boxShadow: shadows,
    },
  },
};
