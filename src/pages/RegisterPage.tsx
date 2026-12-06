import {Link} from '@tanstack/react-router';
import {useTranslation} from 'react-i18next';
import {RegisterForm} from '../auth/RegisterForm';
import {textLink} from '../components/styles';
import {AuthLayout} from './AuthLayout';

export function RegisterPage() {
  const {t} = useTranslation();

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
      <RegisterForm />
    </AuthLayout>
  );
}
