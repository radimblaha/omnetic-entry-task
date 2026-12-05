import type {ReactNode} from 'react';
import {Card} from '../components/Card';
import {Logo} from '../components/Logo';
import {cx, focusRing, pageHeading, pageWrap} from '../components/styles';
import {PageTitle} from './PageTitle';

type AuthLayoutProps = {
  pageTitle: string;
  heading: string;
  intro: string;
  /** The form. */
  children: ReactNode;
  /** The line under the form with the link to the other page. */
  footer: ReactNode;
};

/**
 * The login and registration pages: the logo over a narrow card with a heading, an intro, the
 * form and a link to the other page, as the prototype's `.center`. The prototype's banner about
 * mocked data above it is left out: the app has a real backend.
 */
export function AuthLayout({pageTitle, heading, intro, children, footer}: AuthLayoutProps) {
  return (
    <div className={pageWrap}>
      <PageTitle page={pageTitle} />
      <main className="mx-auto mt-6 max-w-[440px]">
        <div className="mb-6 flex justify-center">
          <Logo className="h-8 w-auto" />
        </div>
        <Card>
          <h1 className={pageHeading}>{heading}</h1>
          <p className="mt-2 mb-6 text-small text-text-secondary">{intro}</p>
          {children}
          <p className="mt-4 text-center text-small text-text-secondary">{footer}</p>
        </Card>
      </main>
    </div>
  );
}

/** The link in the footer, as the prototype's `.sub a`. */
export const authLinkClass = cx(
  'rounded-sm font-alternative text-fill-brand hover:underline',
  focusRing
);
