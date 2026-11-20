import { AppError, toAppError } from './errors';

export const REQUEST_TIMEOUT_MS = 8_000;

/**
 * Runs a request with a hard timeout. Weak mobile signal tends to hang rather than fail,
 * and a hang must surface as an error instead of an eternal "saving" state.
 */
export async function withTimeout<T>(
  run: (signal: AbortSignal) => Promise<T>,
  ms = REQUEST_TIMEOUT_MS,
): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new AppError('offline');
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new AppError('timeout'));
    }, ms);
  });
  try {
    // Racing guards against implementations that ignore the abort signal.
    return await Promise.race([run(controller.signal), timeout]);
  } catch (e) {
    throw toAppError(e);
  } finally {
    clearTimeout(timer);
  }
}
