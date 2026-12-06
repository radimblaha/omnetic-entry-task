import type {ComponentProps} from 'react';
import {DropdownMenu as Menu} from 'radix-ui';
import {cx} from './styles';

// The Radix dropdown menu (ADR-017), styled as the prototype's quick actions `.menu`. Radix gives
// the keyboard navigation, focus handling, closing on Escape or an outside click and the ARIA
// roles: https://www.radix-ui.com/primitives/docs/components/dropdown-menu
//
//   <DropdownMenu>
//     <DropdownMenuTrigger asChild><button aria-label="…">⋮</button></DropdownMenuTrigger>
//     <DropdownMenuContent>
//       <DropdownMenuItem onSelect={…}>Edit</DropdownMenuItem>
//       <DropdownMenuItem variant="danger" onSelect={…}>Delete</DropdownMenuItem>
//     </DropdownMenuContent>
//   </DropdownMenu>

export const DropdownMenu = Menu.Root;
export const DropdownMenuTrigger = Menu.Trigger;

/**
 * The menu panel. As in the prototype, its right edge lines up with the trigger's and it opens
 * 2px below it (`.menu{top:36px}` under a 22px high `.more` button in a row with 12px padding).
 */
export function DropdownMenuContent({className, ...props}: ComponentProps<typeof Menu.Content>) {
  return (
    <Menu.Portal>
      <Menu.Content
        align="end"
        sideOffset={2}
        className={cx('z-5 min-w-[150px] rounded-lg bg-fill-white p-1 shadow-menu', className)}
        {...props}
      />
    </Menu.Portal>
  );
}

type DropdownMenuItemProps = ComponentProps<typeof Menu.Item> & {
  /** `danger` colors the text as the prototype's `.menu .del`. */
  variant?: 'default' | 'danger';
};

/**
 * One action, as the prototype's `.menu button`. Its hover background also marks the item
 * focused with the keyboard (Radix sets `data-highlighted` for both). A disabled item is faded,
 * as a disabled button.
 */
export function DropdownMenuItem({
  variant = 'default',
  className,
  ...props
}: DropdownMenuItemProps) {
  return (
    <Menu.Item
      className={cx(
        'block w-full cursor-pointer rounded-md px-3 py-2 text-left text-small outline-none data-disabled:cursor-default data-disabled:opacity-50 data-highlighted:bg-fill-gray',
        variant === 'danger' && 'text-text-danger',
        className
      )}
      {...props}
    />
  );
}
