import { Box } from '@mui/material';
import React, {
  Suspense,
  use,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { fetchSSRComponent } from '../../api/ssr';
import { hydrateRoot } from 'react-dom/client';
import { WaterfallEntry } from './ssr';

const promise = fetchSSRComponent('waterfall');

export default function Waterfall() {
  const anchorRef = useRef<HTMLElement>(null);
  const result = use(promise) as any;

  useEffect(() => {
    if (!anchorRef.current || !result) {
      return;
    }
    if (!anchorRef.current.hasChildNodes()) {
      const subRoot = document.createElement('div');
      subRoot.id = 'waterfall-root';
      anchorRef.current.appendChild(subRoot);
    }
    console.log(anchorRef.current);
    anchorRef.current.firstElementChild!.innerHTML = result.data.html;
    hydrateRoot(anchorRef.current.firstElementChild!, <WaterfallEntry />);
  }, [result]);

  return <Box ref={anchorRef} />;
}
