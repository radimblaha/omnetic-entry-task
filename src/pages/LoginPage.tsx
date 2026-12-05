import {Link, useNavigate} from '@tanstack/react-router';
import {useTranslation} from 'react-i18next';
import {Button} from '../components/Button';
import {ForwardIcon} from '../components/icons';
import {PasswordField} from '../components/PasswordField';
import {TextField} from '../components/TextField';
import {textLink} from '../components/styles';
import {AuthLayout} from './AuthLayout';

export function LoginPage() {
  const {t} = useTranslation();
  const navigate = useNavigate();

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
