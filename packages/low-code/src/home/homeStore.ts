import { create } from 'zustand';

export const useHomeStore = create<any>((set, get) => ({
  sites: [],
  modal: '',
  loading: false,
}));
