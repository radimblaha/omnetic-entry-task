// Icons inlined from `src/assets/icons/`, so that they take the text color (`currentColor`); Vite
// imports an SVG file as a URL. The prototype draws them as characters (`+`, `←`, `→`, `⋮`);
// these are the same symbols from the scaffold's icon set. All are decorative: the button or link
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

export function MoreIcon(props: IconProps) {
  return (
    <Icon
      {...props}
      d="M8.00008 5.33334C8.73341 5.33334 9.33341 4.73334 9.33341 4.00001C9.33341 3.26667 8.73341 2.66667 8.00008 2.66667C7.26675 2.66667 6.66675 3.26667 6.66675 4.00001C6.66675 4.73334 7.26675 5.33334 8.00008 5.33334ZM8.00008 6.66667C7.26675 6.66667 6.66675 7.26667 6.66675 8C6.66675 8.73334 7.26675 9.33334 8.00008 9.33334C8.73341 9.33334 9.33341 8.73334 9.33341 8C9.33341 7.26667 8.73341 6.66667 8.00008 6.66667ZM6.66675 12C6.66675 11.2667 7.26675 10.6667 8.00008 10.6667C8.73341 10.6667 9.33341 11.2667 9.33341 12C9.33341 12.7333 8.73341 13.3333 8.00008 13.3333C7.26675 13.3333 6.66675 12.7333 6.66675 12Z"
    />
  );
}
