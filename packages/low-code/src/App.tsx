import React, {
  StrictMode,
  useCallback,
  useEffect,
  useLayoutEffect,
} from 'react';
import styles from './index.scss';
import { LazyComponent } from './LazyComponent';
import {
  Routes,
  Route,
  BrowserRouter,
  createBrowserRouter,
  RouterProvider,
} from 'react-router';
import { ThemeProvider } from '@emotion/react';
import { themeConfig } from './theme';
import { setUserInfo, useAppStore } from './appStore';
import { CssBaseline, Typography } from '@mui/material';
import UserLayout from './layout/userLayout';
import { SnackbarProvider } from 'notistack';
import AuthLayout from './layout/authLayout';
import { routes } from './routes';

setUserInfo();
const router = createBrowserRouter(routes);

const App = () => {
  const theme = useAppStore((state) => state.theme);
  const selectedTheme = themeConfig[theme];

  useLayoutEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  // useEffect(() => {
  //   setUserInfo();
  // }, []);

  const importEditor = useCallback(() => import('./lowCode/index'), []);

  return (
    <SnackbarProvider maxSnack={3} autoHideDuration={1000}>
      <ThemeProvider theme={selectedTheme.theme}>
        <StrictMode>
          <CssBaseline />
          <div id="app" className={styles.app}>
            <div>
              {/* <BrowserRouter>
                <Routes>
                  <Route path="/" element={<UserLayout />}>
                    <Route
                      index
                      element={
                        <LazyComponent
                          key={'home'}
                          asyncImport={() => import('./home')}
                        />
                      }
                    />
                    <Route
                      path="/webgl"
                      element={
                        <LazyComponent
                          key={'webgl'}
                          asyncImport={() => import('./pages/webglCanvas')}
                        />
                      }
                    />
                  </Route>
                  <Route element={<AuthLayout />}>
                    <Route
                      path="/editor/:siteId"
                      element={
                        <LazyComponent
                          key={'editor'}
                          showLoadingPage
                          showLogo={false}
                          content={<Typography>编辑器加载中...</Typography>}
                          asyncImport={importEditor}
                        />
                      }
                    />
                    <Route
                      path="/editor/:siteId/preview"
                      element={
                        <LazyComponent
                          showLoadingPage
                          showProgress
                          showLogo
                          asyncImport={() => import('./lowCode/previewer')}
                        />
                      }
                    />
                  </Route>
                  <Route
                    path="/app/:sitePath"
                    element={
                      <LazyComponent
                        showLoadingPage={false}
                        showLogo={false}
                        showProgress={false}
                        asyncImport={() => import('./pages/site/online')}
                      />
                    }
                  />
                  <Route path="*" element={'404 not found'} />
                </Routes>
              </BrowserRouter> */}
              <RouterProvider router={router} />
            </div>
          </div>
        </StrictMode>
      </ThemeProvider>
    </SnackbarProvider>
  );
};

export default App;
