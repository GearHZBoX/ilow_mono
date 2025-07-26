import { create, StoreApi } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import { devExpose, isSystemInDarkMode } from './misc';
import { OperationLog } from './type';
import { queryUserInfo } from '../api/user';

const useGlobalStore = create<any>()(
  subscribeWithSelector<any>((set) => ({
    site: {},
    mode: __MODE__,
    saving: false,
    theme:
      localStorage.getItem('theme') ||
      (isSystemInDarkMode?.() ? 'dark' : 'light'),
    operationStack: [],
    versionCursor: 0,
    isDebugging: false,
    setUser: (userInfo) => set({ userInfo }),
    setMode: (mode) => set({ mode }),
    setTheme: (theme) => set({ theme }),
    toggleTheme: () =>
      set((state) => {
        const { theme } = state;
        if (theme === 'light') {
          return {
            theme: 'dark',
          };
        }
        if (theme === 'dark') {
          return {
            theme: 'light',
          };
        }
      }),
    recordOperation: (operation) =>
      set((state) => {
        const { operationStack } = state;
        const newStack = [...operationStack, operation];
        if (newStack.length > 20) {
          newStack.splice(0, newStack.length - 20);
        }
        return {
          operationStack: newStack,
        };
      }),
  })),
);

useGlobalStore.subscribe(
  (state) => state.operationStack,
  (stack) => {
    const { versionCursor } = useGlobalStore.getState();
    if (versionCursor !== stack.length - 1) {
      const newStack = [...stack];
      newStack.splice(versionCursor + 1, stack.length - versionCursor - 2);
      useGlobalStore.setState({
        operationStack: newStack,
        versionCursor: newStack.length - 1,
      });
    }
  },
);

// export function setUserInfo() {
//   return queryUserInfo().then((res) => {
//     console.log('res', res);
//     if (res.statusCode !== 0) {
//       return;
//     }
//     useGlobalStore.setState({ userInfo: res.data });
//   });
// }

// setUserInfo();

export const recordOperation = (operation: OperationLog) => {
  const { versionCursor, operationStack } = useGlobalStore.getState();
  if (versionCursor === operationStack.length - 1) {
    useGlobalStore.setState({ versionCursor: versionCursor + 1 });
  }
  useGlobalStore.getState().recordOperation(operation);
};

export default useGlobalStore;
