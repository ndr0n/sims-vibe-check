import { useCallback, useState } from 'react';

import { errorMessage } from '../backend/errors';
import { notify } from './confirm';

/**
 * Runs one async action at a time and reports failures to the person.
 * `busy` holds the key of the running action (to show a spinner on the right button).
 */
export function useAction() {
  const [busy, setBusy] = useState<string | null>(null);

  const run = useCallback(async (key: string, work: () => Promise<void>): Promise<boolean> => {
    setBusy(key);
    try {
      await work();
      return true;
    } catch (error) {
      notify("That didn't work", errorMessage(error));
      return false;
    } finally {
      setBusy(null);
    }
  }, []);

  return { busy, run };
}
