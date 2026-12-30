import { create } from 'zustand';

/** True while the opening screen is up, so the banner waiting under it stays unseen until it "arrives". */
export const useFlashIntroStore = create(() => ({ covering: false }));
