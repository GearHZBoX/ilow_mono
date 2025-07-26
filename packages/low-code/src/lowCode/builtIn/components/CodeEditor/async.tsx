import React, { FC } from 'react';
import { lazy, Suspense } from 'react';
import { IProps } from './index';

const LazyCodeEditor = lazy(() => import('./index'));

const AsyncCodeEditor: FC<IProps> = (props) => {
  return (
    <Suspense fallback={'loading...'}>
      <LazyCodeEditor {...props} />
    </Suspense>
  );
};

export default AsyncCodeEditor;
