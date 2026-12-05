import {Outlet} from '@tanstack/react-router';

/** The frame of the pages behind the login; the top bar comes with the real pages. */
export function AppLayout() {
  return (
    <div className="mx-auto max-w-[760px] px-4 pb-12">
      <Outlet />
    </div>
  );
}
