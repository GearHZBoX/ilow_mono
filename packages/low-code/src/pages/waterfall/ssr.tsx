import React, {
  cloneElement,
  FC,
  ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import styles from './index.scss';
import { debounce } from 'lodash-es';
import {} from 'react-window';

interface IProps {
  children: ReactNode;
  column: number;
  columnGap: number;
  rowGap: number;
  columnWidth: number;
  flex?: boolean;
}

export const IWaterfall: FC<IProps> = (props) => {
  const { children, column, columnGap, rowGap, columnWidth } = props;
  const containerRef = useRef<HTMLDivElement>(null);
  const lenRef = useRef(0);

  useMemo(() => {
    if (!containerRef.current) {
      return;
    }
    containerRef.current.innerHTML = '';
  }, [children]);

  useLayoutEffect(() => {
    if (!containerRef.current) {
      return;
    }
    const childNodes = containerRef.current.children;
    lenRef.current = childNodes.length;
    const childArray = [...childNodes];
    const columnHeight = new Array(column).fill(0);
    // @ts-ignore
    if (childArray[0].dataset.item === 'waterfall') {
      // containerRef.current.innerHTML = '';
      return;
    }
    const newChildArray = childArray
      .map((node, index) => {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        const wrapper = document.createElement('div');
        if (index > childArray.length - 5) {
          wrapper.classList.add(styles['waterfall-wrapper']);
        }
        wrapper.style.position = 'absolute';
        wrapper.style.height = node.offsetHeight + 'px';
        wrapper.style.width = columnWidth + 'px';
        const minColumnHeight = Math.min(...columnHeight);
        const columnIdx = columnHeight.indexOf(minColumnHeight);
        wrapper.style.left = `${(columnWidth + columnGap) * columnIdx}px`;
        wrapper.style.top = `${minColumnHeight + rowGap}px`;
        columnHeight[columnIdx] = minColumnHeight + node.offsetHeight + rowGap;
        wrapper.appendChild(node);
        wrapper.setAttribute('data-item', 'waterfall');
        return wrapper;
      })
      .filter(Boolean);
    containerRef.current.innerHTML = '';
    containerRef.current.style.height = `${Math.max(...columnHeight)}px`;
    containerRef.current.style.width = `${column * columnWidth + (column - 1) * columnGap}`;
    // @ts-ignore
    containerRef.current.append(...newChildArray);
  }, [children, column, columnGap, rowGap, columnWidth]);

  return (
    <div ref={containerRef} style={{ position: 'relative' }}>
      {children}
    </div>
  );
};

export const WaterfallEntry = () => {
  const [nodes, setNodes] = useState<ReactNode[]>([
    <div style={{ height: 150, backgroundColor: 'ButtonShadow' }}>1</div>,
    <div style={{ height: 120, backgroundColor: 'ButtonShadow' }}>2</div>,
    <div style={{ height: 160, backgroundColor: 'ButtonShadow' }}>3</div>,
    <div style={{ height: 180, backgroundColor: 'ButtonShadow' }}>4</div>,
    <div style={{ height: 130, backgroundColor: 'ButtonShadow' }}>5</div>,
    <div style={{ height: 200, backgroundColor: 'ButtonShadow' }}>6</div>,
    <div style={{ height: 160, backgroundColor: 'ButtonShadow' }}>7</div>,
    <div style={{ height: 180, backgroundColor: 'ButtonShadow' }}>8</div>,
    <div style={{ height: 130, backgroundColor: 'ButtonShadow' }}>9</div>,
    <div style={{ height: 200, backgroundColor: 'ButtonShadow' }}>10</div>,
  ]);

  const onAddNode = useCallback(() => {
    setNodes((prev) => {
      const newNode = (
        <div
          style={{
            height: 100 + Math.random() * 100,
            backgroundColor: 'ButtonShadow',
          }}
        >
          {prev.length + 1}
        </div>
      );
      return [...prev, newNode];
    });
  }, []);

  useEffect(() => {
    const ctl = new AbortController();
    window.addEventListener(
      'scroll',
      debounce((e) => {
        if (
          window.innerHeight + window.scrollY >
          document.body.offsetHeight - 50
        ) {
          let i = 0;
          const count = 4;
          while (i++ < count) {
            onAddNode();
          }
        }
      }, 100),
      {
        signal: ctl.signal,
      },
    );

    return () => {
      ctl.abort();
    };
  }, []);

  return (
    <div key={Date.now()}>
      <button
        onClick={() => {
          let i = 0;
          const count = 4;
          while (i++ < count) {
            onAddNode();
          }
        }}
      >
        add
      </button>
      <div>
        <IWaterfall column={4} columnGap={5} rowGap={3} columnWidth={300}>
          {nodes}
        </IWaterfall>
      </div>
    </div>
  );
};
