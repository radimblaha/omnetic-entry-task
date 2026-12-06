import {Link, getRouteApi, useNavigate} from '@tanstack/react-router';
import {useTranslation} from 'react-i18next';
import {Button} from '../components/Button';
import {ForwardIcon} from '../components/icons';
import {PasswordField} from '../components/PasswordField';
import {TextField} from '../components/TextField';
import {cx, hintText, textLink} from '../components/styles';
import {AuthLayout} from './AuthLayout';

const route = getRouteApi('/login');

export function LoginPage() {
  const {t} = useTranslation();
  const navigate = useNavigate();
  const {loggedOut} = route.useSearch();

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
      {/* Static for now: submitting only opens the list. Validation and the API come in phase 2. */}
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          navigate({to: '/'});
        }}
      >
        <TextField label={t('auth.username')} name="username" autoComplete="username" required />
        <PasswordField
          label={t('auth.password')}
          name="password"
          autoComplete="current-password"
          required
        />
        <Button type="submit" fullWidth>
          {t('login.submit')}
          <ForwardIcon />
        </Button>
      </form>
    </AuthLayout>
  );
}
