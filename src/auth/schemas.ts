// The rules of the login and registration forms (ADR-021, ADR-027). The backend checks the same
// rules and stays the authority; the messages are the backend's, word for word.
import type {TFunction} from 'i18next';
import {z} from 'zod';

/**
 * Login: both fields filled in. The username is trimmed, nothing else. The password is sent in
 * NFC, as it was stored at registration, and never trimmed: the backend compares it as it is.
 */
export function createLoginSchema(t: TFunction) {
  return z.object({
    username: z.string().trim().min(1, t('validation.mandatory')),
    password: z.string().normalize('NFC').min(1, t('validation.mandatory')),
  });
}

export type LoginValues = z.infer<ReturnType<typeof createLoginSchema>>;

/** The username's allowed characters (ADR-021); the length is checked on its own before. */
const USERNAME_PATTERN = /^[a-z0-9](?:[a-z0-9._-]{1,30})[a-z0-9]$/;

/**
 * Registration (ADR-021). Each field gets one message, the first rule it breaks: emptiness, then
 * length, then the characters (`abort` stops a field's checks at its first failure). Lengths are
 * counted in Unicode code points (Zod 4.6 does, `codePointLength` in its `checks.js`), so an emoji
 * is one character, and the password is counted after NFC normalization, as the backend stores it.
 */
export function createRegisterSchema(t: TFunction) {
  const mandatory = {error: t('validation.mandatory'), abort: true};
  return z.object({
    username: z
      .string()
      .trim()
      .min(1, mandatory)
      .min(3, {error: t('validation.usernameLength'), abort: true})
      .max(32, {error: t('validation.usernameLength'), abort: true})
      .regex(USERNAME_PATTERN, t('validation.usernameCharacters')),
    password: z
      .string()
      .normalize('NFC')
      .min(1, mandatory)
      .min(15, {error: t('validation.passwordTooShort'), abort: true})
      .max(128, t('validation.passwordTooLong')),
  });
}

export type RegisterValues = z.infer<ReturnType<typeof createRegisterSchema>>;
