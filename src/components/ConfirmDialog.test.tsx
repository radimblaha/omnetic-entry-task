import {useRef, useState} from 'react';
import {fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import {ConfirmDialog} from './ConfirmDialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from './DropdownMenu';

function renderDialog(open = true) {
  const onConfirm = jest.fn();
  const onCancel = jest.fn();
  render(
    <ConfirmDialog
      open={open}
      title="Delete the task?"
      description="The task cannot be restored."
      confirmLabel="Delete"
      cancelLabel="Cancel"
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
  return {onConfirm, onCancel};
}

test('shows the title and the description when open', () => {
  renderDialog();

  const dialog = screen.getByRole('alertdialog', {name: 'Delete the task?'});
  expect(dialog).toHaveAccessibleDescription('The task cannot be restored.');
});

test('renders nothing when closed', () => {
  renderDialog(false);

  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
});

test('the confirm button calls onConfirm only', () => {
  const {onConfirm, onCancel} = renderDialog();

  fireEvent.click(screen.getByRole('button', {name: 'Delete'}));
  expect(onConfirm).toHaveBeenCalledTimes(1);
  expect(onCancel).not.toHaveBeenCalled();
});

test('the cancel button calls onCancel only', () => {
  const {onConfirm, onCancel} = renderDialog();

  fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));
  expect(onCancel).toHaveBeenCalledTimes(1);
  expect(onConfirm).not.toHaveBeenCalled();
});

test('Escape calls onCancel', () => {
  const {onCancel} = renderDialog();

  fireEvent.keyDown(screen.getByRole('alertdialog'), {key: 'Escape'});
  expect(onCancel).toHaveBeenCalledTimes(1);
});

test('gives focus back to the element that had it when the dialog opened', async () => {
  function OpenedByButton() {
    const [open, setOpen] = useState(false);
    return (
      <>
        <button onClick={() => setOpen(true)}>Delete…</button>
        <ConfirmDialog
          open={open}
          title="Delete the task?"
          description="The task cannot be restored."
          confirmLabel="Delete"
          cancelLabel="Cancel"
          onConfirm={() => setOpen(false)}
          onCancel={() => setOpen(false)}
        />
      </>
    );
  }
  render(<OpenedByButton />);

  const opener = screen.getByRole('button', {name: 'Delete…'});
  opener.focus();
  fireEvent.click(opener);
  fireEvent.click(await screen.findByRole('button', {name: 'Cancel'}));

  await waitFor(() => expect(opener).toHaveFocus());
});

test('opened from a menu item, gives focus to returnFocusRef, as the item is gone', async () => {
  function OpenedFromMenu() {
    const [open, setOpen] = useState(false);
    const trigger = useRef<HTMLButtonElement>(null);
    return (
      <>
        <DropdownMenu>
          <DropdownMenuTrigger ref={trigger}>More</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem onSelect={() => setOpen(true)}>Delete</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <ConfirmDialog
          open={open}
          title="Delete the task?"
          description="The task cannot be restored."
          confirmLabel="Delete"
          cancelLabel="Cancel"
          onConfirm={() => setOpen(false)}
          onCancel={() => setOpen(false)}
          returnFocusRef={trigger}
        />
      </>
    );
  }
  render(<OpenedFromMenu />);

  // The keyboard path from the review: Enter on the trigger, Enter on Delete, then Escape.
  // jsdom has no pointer events, so the menu is opened as the keyboard does.
  const trigger = screen.getByRole('button', {name: 'More'});
  trigger.focus();
  fireEvent.keyDown(trigger, {key: 'Enter'});
  fireEvent.click(within(await screen.findByRole('menu')).getByRole('menuitem', {name: 'Delete'}));
  fireEvent.keyDown(await screen.findByRole('alertdialog'), {key: 'Escape'});

  await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
  await waitFor(() => expect(trigger).toHaveFocus());
});
