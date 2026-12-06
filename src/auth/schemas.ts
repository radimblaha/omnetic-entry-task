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
