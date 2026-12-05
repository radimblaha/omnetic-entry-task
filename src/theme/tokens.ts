// Design tokens matching the prototype (`prototype/index.html`) (colors, typography).
// Framework-free: wire them into whatever styling solution you choose.
// The Tailwind theme is built from them in `tailwind.config.mts`.

export const colors = {
  text: {
    primary: '#001141',
    secondary: '#4D5667',
    tertiary: '#7A869A',
    white: '#FFFFFF',
    danger: '#B71C1C',
  },
  fill: {
    brand: '#0F62FE',
    brandHover: '#0043CE',
    darkBlue: '#001141',
    gray: '#F1F2F6',
    grayHover: '#E6E8EF',
    grayLightest: '#F1F2F6',
    white: '#FFFFFF',
  },
  border: {
    brand: '#0F62FE',
    gray: '#CAD1DE',
    danger: '#E32C1E',
  },
} as const;

export const fontFamily =
  '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

// From the prototype's CSS (`--mono`), used for todo keys.
export const monoFontFamily = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

export const fontSizes = {
  heading: {1: '28px', 2: '24px', 3: '20px'},
  // `caption` and `tiny` are from the prototype's CSS: `label`, `.hint` and `.desc` use 12px,
  // `.avatar` and `.key` use 11px.
  text: {base: '16px', small: '14px', caption: '12px', tiny: '11px'},
} as const;

export const fontWeights = {
  heading: {1: 700, 2: 600, 3: 500},
  text: {base: 400, alternative: 500},
} as const;

export const radii = {
  button: '100px',
  // From the prototype's CSS: `.card` and `.inp`.
  card: '16px',
  input: '4px',
} as const;

// From the prototype's CSS: `.card` and `.menu`.
export const shadows = {
  card: '0 1px 2px rgba(0, 17, 65, 0.05)',
  menu: '0 4px 16px rgba(0, 17, 65, 0.18)',
} as const;

// From the prototype's CSS: `.avatar`.
export const gradients = {
  avatar: 'linear-gradient(135deg, #c99a6b, #7a5233)',
} as const;
