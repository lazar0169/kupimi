export type ErrorCode =
  | 'offline'
  | 'timeout'
  | 'network'
  | 'invalid_credentials'
  | 'email_taken'
  | 'weak_password'
  | 'invalid_code'
  | 'already_member'
  | 'rate_limited'
  | 'last_member'
  | 'forbidden'
  | 'not_found'
  | 'unknown';

export class AppError extends Error {
  constructor(
    readonly code: ErrorCode,
    message?: string,
  ) {
    super(message ?? code);
    this.name = 'AppError';
  }
}

export function toAppError(e: unknown): AppError {
  if (e instanceof AppError) return e;
  if (e instanceof DOMException && (e.name === 'TimeoutError' || e.name === 'AbortError')) {
    return new AppError('timeout');
  }
  // fetch() rejects with TypeError on DNS/TCP/TLS failures.
  if (e instanceof TypeError) return new AppError('network', e.message);
  return new AppError('unknown', e instanceof Error ? e.message : String(e));
}

/** Errors that say nothing about the request itself, only that the server could not be reached. */
export function isConnectivityError(e: AppError): boolean {
  return e.code === 'offline' || e.code === 'timeout' || e.code === 'network';
}

const MESSAGES: Record<ErrorCode, string> = {
  offline: 'Nema interneta.',
  timeout: 'Veza je prespora. Izmena možda nije sačuvana.',
  network: 'Server nije dostupan.',
  invalid_credentials: 'Pogrešan email ili lozinka.',
  email_taken: 'Nalog sa ovim emailom već postoji.',
  weak_password: 'Lozinka mora imati bar 8 znakova.',
  invalid_code: 'Kod nije ispravan.',
  already_member: 'Već ste član ove liste.',
  rate_limited: 'Previše pokušaja. Pokušajte ponovo za sat vremena.',
  last_member: 'Poslednji član ne može da napusti listu. Možete je obrisati.',
  forbidden: 'Nemate pristup.',
  not_found: 'Lista više ne postoji.',
  unknown: 'Nešto nije u redu. Pokušajte ponovo.',
};

export function errorMessage(e: AppError): string {
  return MESSAGES[e.code];
}
