import { create } from 'zustand';
import { isEqual } from 'lodash-es';
import { produce } from 'immer';

const useDragStore = create<any>(set => ({
  isDragging: false,
  dragItem: null,
  coordi: {  },
  source: '',
  markDragging: (dragItem) => set({ isDragging: true, dragItem }),
  markDragEnd: () => set({ isDragging: false, dragItem: null, coordi: { }, source: '' }),
  setCoordi: (coordi) => set(state => {
    return { coordi };
  }),
}));

export default useDragStore;