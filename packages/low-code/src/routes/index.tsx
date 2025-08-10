import React from 'react';
import { IProps, LazyComponent } from '../LazyComponent';
import { RouteObject } from 'react-router';

const withLazy = (options: IProps, key: string) => {
  return (props) => {
    return <LazyComponent propsForLazy={props} {...options} key={key} />;
  };
};

interface EnhancedRouteObject {
  order?: number;
}

export const routes: (RouteObject & EnhancedRouteObject)[] = [
  {
    path: '/',
    Component: withLazy(
      { asyncImport: () => import('../layout/userLayout') },
      'root',
    ),
    children: [
      {
        index: true,
        id: '主页',
        path: '',
        Component: withLazy(
          {
            asyncImport: () => import('../home'),
            showLoadingPage: true,
            showLogo: false,
            preserveUserLayout: true,
          },
          'home',
        ),
      },
      {
        path: 'rtc',
        id: 'rtc',
        Component: withLazy(
          {
            asyncImport: () => import('../pages/rtc'),
            showLoadingPage: true,
            showLogo: false,
            preserveUserLayout: true,
          },
          'rtc',
        ),
      },
      {
        path: 'sfu',
        id: 'sfu',
        Component: withLazy(
          {
            asyncImport: () => import('../pages/rtc/sfu'),
            showLoadingPage: true,
            showLogo: false,
            preserveUserLayout: true,
          },
          'sfu',
        ),
      },
      {
        path: 'webgl',
        id: 'webgl',
        Component: withLazy(
          {
            asyncImport: () => import('../pages/webglCanvas'),
            showLoadingPage: true,
            preserveUserLayout: true,
            showLogo: false,
          },
          'webgl',
        ),
      },
      {
        path: 'waterfall',
        id: 'waterfall',
        Component: withLazy(
          {
            asyncImport: () => import('../pages/waterfall'),
            showLoadingPage: true,
            preserveUserLayout: true,
            showLogo: false,
          },
          'waterfall',
        ),
      },
    ],
  },
  {
    path: '/low-code',
    Component: withLazy(
      {
        asyncImport: () => import('../layout/authLayout'),
        propsForLazy: { disabled: true },
      },
      'low-code',
    ),
    children: [
      {
        path: 'editor/:siteId',
        Component: withLazy(
          {
            asyncImport: () => import('../lowCode'),
            showLoadingPage: true,
            showLogo: false,
            showProgress: false,
            showCircurlarProgress: true,
            content: '编辑器加载中...',
          },
          'editor',
        ),
      },
      {
        path: 'previewer/:siteId',
        Component: withLazy(
          {
            asyncImport: () => import('../lowCode/previewer'),
            showLoadingPage: true,
          },
          'previewer',
        ),
      },
    ],
  },
  {
    path: '/app/:sitePath',
    Component: withLazy(
      { asyncImport: () => import('../pages/site/online') },
      'app',
    ),
  },
];
