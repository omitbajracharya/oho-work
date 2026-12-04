import { ErrorHandler, Injectable } from '@angular/core';

@Injectable()
export class ChunkErrorHandler implements ErrorHandler {
  handleError(error: unknown): void {
    const message =
      error instanceof Error
        ? error.message
        : typeof error === 'string'
          ? error
          : String((error as { message?: unknown })?.message ?? error);

    if (/Failed to fetch dynamically imported module|Importing a module script failed|Loading chunk [\w-]+ failed/i.test(message)) {
      const key = 'oho_chunk_reload_ts';
      const lastReload = Number(sessionStorage.getItem(key) ?? '0');
      if (Date.now() - lastReload > 15_000) {
        sessionStorage.setItem(key, String(Date.now()));
        window.location.reload();
        return;
      }
    }

    console.error(error);
  }
}