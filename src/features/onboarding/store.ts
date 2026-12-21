import { create } from 'zustand';
import { EMPTY_DRAFT, type Draft } from './draft';

interface DraftStore {
  draft: Draft;
  update: (patch: Partial<Draft>) => void;
  reset: () => void;
}

/**
 * Onboarding answers while the user moves between steps. Ephemeral UI state
 * only: nothing is stored until the user confirms (user-profile spec,
 * "Leaving onboarding part-way").
 */
export const useOnboardingDraft = create<DraftStore>((set) => ({
  draft: EMPTY_DRAFT,
  update: (patch) => set((state) => ({ draft: { ...state.draft, ...patch } })),
  reset: () => set({ draft: EMPTY_DRAFT }),
}));
