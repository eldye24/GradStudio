import { z } from 'zod';
import { truncates } from 'bcryptjs';

// HTML email syntax accepts valid local-part characters such as apostrophes and '='.
const emailSchema = z.email({ pattern: z.regexes.html5Email }).max(120);

export const validEmail = (value) => emailSchema.safeParse(value).success;
export const validPassword = (value) =>
  typeof value === 'string' && value.length >= 6 && value.length <= 72;
export const validNewPassword = (value) =>
  validPassword(value) && !truncates(value);
