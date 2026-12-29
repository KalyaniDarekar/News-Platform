import { randomBytes } from 'crypto';

export function createShareCode() {
  return randomBytes(8).toString('hex');
}
