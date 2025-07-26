import { create } from 'zustand';
import evtManager from '../event';
import { EventType } from '../constant';
import { useSchemaStore } from '../schema';
import { runMicroTask } from '../../utils/common';

export const getInitialCanvasStoreState = () => ({
  selected: '',
  hovered: '',
  inserting: '',
  isResizing: false,
  resizeItem: null,
  containers: {},
  // 元素布局预览
  previewLayout: {},
  previewScope: '',
  scrollTops: {},
  scale: 1,
  viewPort: {
    x: 0,
    y: 0,
  },
  contentPos: {
    x: 0,
    y: 0,
    width: 0,
    height: 0,
  },
  locked: false,
  fullscreen: false,
});

const useCanvasStore = create<any>((set, get) => ({
  ...getInitialCanvasStoreState(),
  markResizeStart: (resizeItem) => set({ resizeItem, isResizing: true }),
  markResizeEnd: () => set({ isResizing: false, resizeItem: null }),
  setSelected: (id) => set({ selected: id }),
  setHovered: (id) => set({ hovered: id }),
  setInserting: (id) => set({ inserting: id }),
  setContainer: (id, dom) =>
    set((state) => {
      const { containers } = state;
      containers[id] = dom;
      return { containers };
    }),
  deleteContainer: (id) =>
    set((state) => {
      const { containers } = state;
      delete containers[id];
      return { containers };
    }),
  setPreviewLayout: (previewLayout) => set({ previewLayout }),
  reset: () => set(getInitialCanvasStoreState()),
  resetContainer: () => {
    set({
      scale: 1,
      viewPort: {
        x: 0,
        y: 0,
      },
      contentPos: {
        x: 0,
        y: 0,
        originX: 0,
        originY: 0,
      },
    });
    runMicroTask(() => {
      const canvasContainerInner = document.getElementById(
        'canvas-container-inner',
      );
      if (!canvasContainerInner) {
        return;
      }
      const rect = canvasContainerInner.getBoundingClientRect();
      const { contentPos } = get();
      set({
        contentPos: {
          ...contentPos,
          width: rect.width,
          height: rect.height,
        },
      });
    });
  },
}));

useCanvasStore.subscribe((state, prevState) => {
  // 监听resize
  if (state.isResizing !== prevState.isResizing) {
    if (state.isResizing === true) {
      evtManager.emit(EventType.RESIZE_START, { item: state.resizeItem });
    } else {
      const layout =
        useSchemaStore.getState().plainSchema[prevState.resizeItem.id].layout;
      evtManager.emit(EventType.RESIZE_END, {
        item: prevState.resizeItem,
        prevLayout: prevState.resizeItem.layout,
        layout,
      });
    }
  }
  // 监听previewScope
  if (state.previewScope !== prevState.previewScope) {
    useSchemaStore.setState({ previewLayout: {} });
  }
});

Object.defineProperty(window, '__CANVAS__', {
  get() {
    return useCanvasStore.getState();
  },
});

export default useCanvasStore;
