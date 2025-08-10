import React from 'react';
import ReactDOM from 'react-dom/client';
import { LazyComponent } from './LazyComponent';
import styles from './index.scss';
styles;

const rootElement = document.getElementById('root');
const root = ReactDOM.createRoot(rootElement);

const observer = new PerformanceObserver((list) => {
  for (const entry of list.getEntries()) {
    switch (entry.entryType) {
      case 'paint':
        if (entry.name === 'first-contentful-paint') {
          console.log('FCP:', entry.startTime.toFixed(2), 'ms');
        }
        break;
      case 'largest-contentful-paint':
        console.log('LCP:', entry.startTime.toFixed(2), 'ms');
        break;
      case 'layout-shift':
        if (!entry.hadRecentInput) {
          console.log('CLS:', entry.value);
        }
        break;
    }
  }
});

observer.observe({
  entryTypes: ['paint', 'largest-contentful-paint' /*, 'layout-shift'*/],
});

window.addEventListener('unload', () => {
  observer.disconnect();
});

const cachedTheme = localStorage.getItem('theme');
if (cachedTheme) {
  document.documentElement.setAttribute('data-theme', cachedTheme);
}

function setMode() {
  let mode = 'edit';
  const pathname = window.location.pathname;
  if (/^\/low-code\/previewer/.test(pathname)) {
    mode = 'preview';
  }
  if (/^\/app\/.+$/.test(pathname)) {
    mode = 'publish';
  }
  Object.defineProperty(window, '__MODE__', {
    get() {
      return mode;
    },
    configurable: false,
    enumerable: false,
  });
}
setMode();

root.render(
  React.createElement(LazyComponent, {
    asyncImport: () => import('./App'),
    showLoadingPage: window.__MODE__ !== 'publish',
  }),
);

// 添加热更新支持
if (module.hot) {
  module.hot.accept('./App', () => {
    console.log('App 模块热更新...');
    root.render(
      React.createElement(LazyComponent, {
        asyncImport: () => import('./App'),
        showLoadingPage: window.__MODE__ !== 'publish',
      }),
    );
  });
}
