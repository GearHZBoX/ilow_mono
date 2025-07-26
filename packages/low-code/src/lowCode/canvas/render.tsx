import React from 'react';
import useComponentStore from '../components/store';
import { NOOP } from '../constant';
import { useMemo } from 'react';
import { useDeferredValue } from 'react';

function TravisRender({ schemaNode }) {
  if (!schemaNode) {
    return null;
  }
  const { type, id, children } = schemaNode;

  const Component: any = useMemo(
    () => useComponentStore.getState()[type]?.Component || NOOP,
    [type],
  );

  const renderedChildren = useMemo(() => {
    return Array.isArray(children)
      ? children.map((child) => (
          <TravisRender schemaNode={child} key={child.id} />
        ))
      : null;
  }, [children, children?.length]);

  const deferedChildren = useDeferredValue(renderedChildren);

  const deferedSchemaNode = useDeferredValue(schemaNode);

  return (
    <Component schemaNode={deferedSchemaNode} children={deferedChildren} />
  );
}

export { TravisRender };
