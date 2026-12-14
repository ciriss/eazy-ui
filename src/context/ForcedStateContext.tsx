import { createContext, useContext, type ReactNode } from 'react';
import type { InteractiveState } from '../types/studio';

const ForcedStateContext = createContext<InteractiveState>('default');

export function ForcedState({ state, children }: { state: InteractiveState; children: ReactNode }) {
  return <ForcedStateContext.Provider value={state}>{children}</ForcedStateContext.Provider>;
}

export function useForcedState(): InteractiveState {
  return useContext(ForcedStateContext);
}
