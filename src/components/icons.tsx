// Icons inlined from `src/assets/icons/`, so that they take the text color (`currentColor`); Vite
// imports an SVG file as a URL. The prototype draws them as characters (`+`, `←`, `→`);
// these are the same symbols from the scaffold's icon set. The `⋮` of a todo's actions stays a
// character as in the prototype: the icon's dots were smaller and closer together. All are decorative: the button or link
// around them carries the name.

type IconProps = {className?: string};

function Icon({className, d}: IconProps & {d: string}) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path fillRule="evenodd" clipRule="evenodd" d={d} fill="currentColor" />
    </svg>
  );
}

export function AddIcon(props: IconProps) {
  return (
    <Icon
      {...props}
      d="M12.6666 8.66666H8.66659V12.6667H7.33325V8.66666H3.33325V7.33333H7.33325V3.33333H8.66659V7.33333H12.6666V8.66666Z"
    />
  );
}

export function BackIcon(props: IconProps) {
  return (
    <Icon
      {...props}
      d="M13.3334 7.33334H5.22008L8.94675 3.60667L8.00008 2.66667L2.66675 8L8.00008 13.3333L8.94008 12.3933L5.22008 8.66667H13.3334V7.33334Z"
    />
  );
}

export function ForwardIcon(props: IconProps) {
  return (
    <Icon
      {...props}
      d="M8.00008 2.66667L7.06008 3.60667L10.7801 7.33334H2.66675V8.66667H10.7801L7.06008 12.3933L8.00008 13.3333L13.3334 8L8.00008 2.66667Z"
    />
  );
}
