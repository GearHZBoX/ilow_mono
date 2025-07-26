import { create } from 'zustand';

interface WebglStoreState {
  pressing: boolean;
}

export const useWebglStore = create<WebglStoreState>((set, get) => ({
  pressing: false,
}));
