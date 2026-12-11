import { createContext, useContext, useState, type ReactNode } from 'react';

import type { PublicProfile } from '../../backend/types';
import { ReportSheet } from './ReportSheet';

interface ReportRequest {
  user: PublicProfile;
  /** Called after the sheet closes, if the person was blocked as part of the report. */
  onBlocked?: () => void;
}

const ReportContext = createContext<(request: ReportRequest) => void>(() => {});

/** Opens the report sheet for one person. */
export function useReport(): (request: ReportRequest) => void {
  return useContext(ReportContext);
}

/**
 * Holds the one report sheet for the whole app. It lives here, above every
 * screen, so that it stays open when the list underneath changes (blocking
 * someone removes their card, and with it anything that card was showing).
 */
export function ReportProvider({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<ReportRequest | null>(null);

  return (
    <ReportContext.Provider value={setRequest}>
      {children}
      {request ? (
        <ReportSheet
          key={request.user.id}
          user={request.user}
          onClose={(result) => {
            setRequest(null);
            if (result.blocked) request.onBlocked?.();
          }}
        />
      ) : null}
    </ReportContext.Provider>
  );
}
