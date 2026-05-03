import * as Network from "expo-network";
import { AppState, Platform } from "react-native";

import {
    focusManager,
    onlineManager,
    QueryClient,
    QueryClientProvider,
} from "@tanstack/react-query";

import { PropsWithChildren, useEffect, useState } from "react";

function setupReactQueryEnvironment() {
  focusManager.setEventListener((handleFocus) => {
    const subscription = AppState.addEventListener("change", (status) => {
      if (Platform.OS !== "web") {
        handleFocus(status === "active");
      }
    });
    return () => subscription.remove();
  });

  onlineManager.setEventListener((setOnline) => {
    Network.getNetworkStateAsync().then((state) => {
      setOnline(
        Boolean(state.isConnected && state.isInternetReachable !== false),
      );
    });

    const subscription = Network.addNetworkStateListener((state) => {
      setOnline(
        Boolean(state.isConnected && state.isInternetReachable !== false),
      );
    });
    return () => subscription.remove();
  });
}

export function AppQueryProvider({ children }: PropsWithChildren) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            refetchOnMount: false,
            refetchOnReconnect: true,
            refetchOnWindowFocus: true,
            staleTime: 60 * 1000,
          },
        },
      }),
  );

  useEffect(() => {
    setupReactQueryEnvironment();
  }, []);

  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}
