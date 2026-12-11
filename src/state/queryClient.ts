import { QueryClient, focusManager } from '@tanstack/react-query';
import { AppState, Platform } from 'react-native';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 10_000,
      retry: 2,
      refetchOnReconnect: true,
      refetchOnWindowFocus: true,
    },
  },
});

// On phones, "window focus" means the app coming to the foreground. This also
// pauses timed refetches while the app is in the background.
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    focusManager.setFocused(state === 'active');
  });
}

export const queryKeys = {
  myNeeds: ['myNeeds'] as const,
  friends: ['friends'] as const,
  requests: ['requests'] as const,
  blocked: ['blocked'] as const,
};
