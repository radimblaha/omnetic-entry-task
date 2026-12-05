import {Link, useNavigate} from '@tanstack/react-router';
import {useTranslation} from 'react-i18next';
import {Button} from '../components/Button';
import {ForwardIcon} from '../components/icons';
import {PasswordField} from '../components/PasswordField';
import {TextField} from '../components/TextField';
import {textLink} from '../components/styles';
import {AuthLayout} from './AuthLayout';

export function RegisterPage() {
  const {t} = useTranslation();
  const navigate = useNavigate();

  return (
    <AuthLayout
      pageTitle={t('register.title')}
      heading={t('register.heading')}
      intro={t('register.intro')}
      footer={
        <>
          {t('register.haveAccount')}{' '}
          <Link to="/login" className={textLink}>
            {t('register.loginLink')}
          </Link>
        </>
      }
    >
      {/* Static for now: registering logs in (ADR-019), so submitting opens the list. Validation
          and the API come in phase 2. */}
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          navigate({to: '/'});
        }}
      >
        <TextField
          label={t('auth.username')}
          hint={t('register.usernameHint')}
          name="username"
          autoComplete="username"
          required
        />
        <PasswordField
          label={t('auth.password')}
          hint={t('register.passwordHint')}
          name="password"
          autoComplete="new-password"
          required
        />
        <Button type="submit" fullWidth>
          {t('register.submit')}
          <ForwardIcon />
        </Button>
      </form>
    </AuthLayout>
  );
}
