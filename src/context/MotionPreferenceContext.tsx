import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useReducedMotion } from 'motion/react';

export interface MotionPreferenceValue {
  reducedMotion: boolean;
  forcedReducedMotion: boolean;
  onToggleForcedReducedMotion?: () => void;
}

const MotionPreferenceContext = createContext<MotionPreferenceValue | null>(null);

function useSystemPreference(listen: boolean) {
  const initialReduced = useReducedMotion() ?? false;
  const [systemReduced, setSystemReduced] = useState(initialReduced);

  // Motion reads the preference once. Follow changes while a stage is open.
  useEffect(() => {
    if (!listen) return;
    const media = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!media) return;
    const update = () => setSystemReduced(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, [listen]);
  return systemReduced;
}

export function MotionPreferenceProvider({
  forcedReducedMotion = false,
  onToggleForcedReducedMotion,
  children,
}: {
  forcedReducedMotion?: boolean;
  onToggleForcedReducedMotion?: () => void;
  children: ReactNode;
}) {
  const reducedMotion = useSystemPreference(true) || forcedReducedMotion;

  return (
    <MotionPreferenceContext.Provider
      value={{
        reducedMotion,
        forcedReducedMotion,
        onToggleForcedReducedMotion,
      }}
    >
      {children}
    </MotionPreferenceContext.Provider>
  );
}

export function useStudioReducedMotion(): boolean {
  return useMotionPreference().reducedMotion;
}

export function useMotionPreference(): MotionPreferenceValue {
  const studio = useContext(MotionPreferenceContext);
  // Standalone exports have no provider. Inside Studio only the provider subscribes.
  const reducedMotion = useSystemPreference(!studio);
  return studio ?? { reducedMotion, forcedReducedMotion: false };
}
