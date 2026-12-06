import {Link, getRouteApi} from '@tanstack/react-router';
import {useTranslation} from 'react-i18next';
import {LoginForm} from '../auth/LoginForm';
import {cx, hintText, textLink} from '../components/styles';
import {AuthLayout} from './AuthLayout';

const route = getRouteApi('/login');

export function LoginPage() {
  const {t} = useTranslation();
  const {loggedOut, redirect} = route.useSearch();

  return (
    <AuthLayout
      pageTitle={t('login.title')}
      heading={t('login.heading')}
      intro={t('login.intro')}
      footer={
        <>
          {t('login.noAccount')}{' '}
          <Link to="/register" className={textLink}>
            {t('login.registerLink')}
          </Link>
        </>
      }
    >
      {/* The session ended while the app was open (ADR-018). Not an error: in the fields' hint
          style, above the form. */}
      {loggedOut && (
        <p role="status" className={cx('mb-4', hintText)}>
          {t('login.loggedOut')}
        </p>
      )}
      <LoginForm redirectTo={redirect} />
    </AuthLayout>
  );
}
