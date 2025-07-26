import { cloneDeep, every, forEach, isEqual, map, pickBy } from 'lodash-es';
import useDragStore from '../drag/dragStore';
import {
  generateComponentId,
  generateInitialState,
  getCanvasRootElement,
  hasCoincidence,
} from '../misc';
import { isChild, useSchemaStore } from '../schema';
import useCanvasStore from './store';
import {
  DragSourceType,
  EventType,
  GRID_COLUMN_COUNT,
  GRID_ROW_HEIGHT,
  LayoutType,
} from '../constant';
import { Component, ErrorInfo } from 'react';
import { mountMethods } from '../action/methods';
import useComponentStore from '../components/store';
import evtManager from '../event';
import { useStatesStore } from '../states';

/**
 * 当前拖拽或resize元素的下个坐标是否处于限制区域
 */
export const shouldRestrict = (nextLayout) => {
  return false;
  const { isDragging, dragItem } = useDragStore.getState();
  const { isResizing, resizeItem } = useCanvasStore.getState();
  if (!isDragging && !isResizing) {
    return false;
  }
  const { schema } = useSchemaStore.getState();
  const firstClassChildren = schema.children || [];
  for (const child of firstClassChildren) {
    if (child.id === dragItem?.id || child.id === resizeItem?.id) {
      continue;
    }
    if (hasCoincidence(nextLayout, child.layout)) {
      return true;
    }
  }
  return false;
};

/**
 * 元素挤压变形的布局调整，core
 * @param id
 * @param nextLayout
 * @param scope 工作容器
 * @returns newLayout
 */
export const collapseLayout = (nextLayout, lastLayout, scope = '') => {
  const { plainSchema, schema } = useSchemaStore.getState();
  const scopedSchema = plainSchema[scope] || schema;
  const topLayerNodes = scopedSchema.children;
  let newNextLayout = { ...nextLayout };
  const { isDragging, dragItem } = useDragStore.getState();
  const { isResizing, resizeItem } = useCanvasStore.getState();
  const id = dragItem?.id || resizeItem?.id;
  // 其他元素的调整
  const changes: any[] = [];

  forEach(topLayerNodes, (node) => {
    if (node.id === id) {
      return;
    }
    if (!hasCoincidence(newNextLayout, node.layout)) {
      return;
    }
    const isHorizontalBetween =
      newNextLayout.x >= node.layout.x &&
      newNextLayout.x + newNextLayout.width <=
        node.layout.x + node.layout.width;
    // 触发水平裁剪
    if (nextLayout.y >= node.layout.y && !isHorizontalBetween) {
      if (newNextLayout.x < node.layout.x) {
        // 在左边
        newNextLayout.width = Math.max(node.layout.x - newNextLayout.x, 1);
      } else {
        // 在右边
        const originalX = newNextLayout.x;
        newNextLayout.x = Math.max(node.layout.x + node.layout.width, 1);
        newNextLayout.width = Math.max(
          newNextLayout.width - (newNextLayout.x - originalX),
          1,
        );
      }
    } else {
      if (isHorizontalBetween && newNextLayout.y > node.layout.y) {
        newNextLayout = { ...newNextLayout, ...lastLayout };
      }
      if (newNextLayout.y >= node.layout.y + node.layout.height) {
        return;
      }
      // 记录其他元素变更，后续统一执行
      const change = {
        target: node.id,
        type: 'update',
        payload: {
          layout: {
            ...node.layout,
            y: newNextLayout.y + newNextLayout.height,
          },
        },
      };
      changes.push(change);
    }
  });
  // 派生的其他节点布局调整
  let derivedChanges = [...changes];
  let wipDerivedChanges: any[] = [...derivedChanges];
  let loopCount = 0;
  /**
   * 循环派生change，直到派生数组不再改变。
   * 这是因为派生后的change可能与画布元素重合，change之间也可能重合
   * 需要执行派生直到数组稳定，这里用 lodash.isEqual 来深比较
   */
  do {
    if (loopCount > 10) {
      break;
    }
    // 记录本次的change数组，使用cloneDeep以免后续更新字段值影响derivedChanges，导致数组derivedChanges、wipDerivedChanges始终相等
    derivedChanges = cloneDeep(wipDerivedChanges);
    for (let index = 0; index < wipDerivedChanges.length; index++) {
      const change = wipDerivedChanges[index];
      const { layout } = change.payload;
      const changeCurrentLayout = plainSchema[change.target].layout;

      topLayerNodes.forEach((node) => {
        if (node.id === change.target || node.id === id) {
          return;
        }
        if (!hasCoincidence(layout, node.layout)) {
          return;
        }
        const bottom = layout.y + layout.height;
        if (node.layout.y < bottom) {
          const existChange = wipDerivedChanges.find(
            ({ target }) => target === node.id,
          );
          if (existChange) {
            existChange.payload.layout = {
              ...existChange.payload.layout,
              y: bottom,
            };
            return;
          }
          wipDerivedChanges.push({
            target: node.id,
            type: 'update',
            derived: true,
            payload: {
              layout: {
                ...node.layout,
                y: bottom,
              },
            },
          });
        }
      });

      // 比较并更新 changes，一般只会在多个水平有重合的元素被当前布局完全包裹时触发，只有此时change会有冲突。如果未被完全包裹应该会在上面与目前节点布局比较时解决
      wipDerivedChanges.forEach((_change) => {
        if (_change.target === change.target) {
          return;
        }
        if (!hasCoincidence(_change.payload.layout, change.payload.layout)) {
          return;
        }
        const _changeCurrentLayout = plainSchema[_change.target].layout;
        // change节点目前在_change节点上面
        if (changeCurrentLayout.y < _changeCurrentLayout.y) {
          _change.payload.layout.y =
            change.payload.layout.y + change.payload.layout.height;
        } else {
          change.payload.layout.y =
            _change.payload.layout.y + _change.payload.layout.height;
        }
      });
    }
    loopCount++;
    // console.log(derivedChanges, wipDerivedChanges, isEqual(derivedChanges, wipDerivedChanges));
  } while (!isEqual(derivedChanges, wipDerivedChanges));

  // console.log('loopCount', loopCount);

  // console.log('derived times', loopCount);

  return [newNextLayout, derivedChanges];
};

export function dropItem(dragItem: any, containerId: string, changes: any[]) {
  const item = dragItem;
  const grid = useCanvasStore.getState().previewLayout;
  const { appendChild, applyChanges } = useSchemaStore.getState();

  if (item.source === DragSourceType.CANVAS) {
    const { updateNode, moveChild } = useSchemaStore.getState();
    if (!isChild(item.id, containerId)) {
      moveChild(item.id, containerId);
    }
    updateNode(item.id, { layout: { ...grid, inSlot: containerId } });
  }

  if (item.source === DragSourceType.COMPONENT_PANEL) {
    const components = useComponentStore.getState();
    const setState = useStatesStore.getState().setState;

    const actualComponents = pickBy(
      components,
      (component) => typeof component !== 'function',
    );
    const componentInfo = actualComponents[item.type];
    if (!componentInfo) {
      console.error('component not found', item);
    }

    const componentSchema = componentInfo.schema;
    const initialState = generateInitialState(componentSchema);
    const id = generateComponentId(componentInfo.type);
    item.id = id;

    const newSchemaNode = {
      id,
      debugging: componentInfo.mark === 'debug',
      type: componentInfo.type,
      state: initialState,
      layout: {
        type: LayoutType.GRID,
        ...grid,
        // width: componentSchema.layout.width,
        // height: componentSchema.layout.height,
      },
    };

    setState(id, initialState);
    appendChild(containerId, newSchemaNode);
    mountMethods(newSchemaNode.id);
  }
  if (changes) {
    applyChanges(changes);
  }
  evtManager.emit(EventType.DROP, {
    item: { ...item },
    target: containerId,
    prevLayout: item.layout,
    layout: { ...grid },
  });

  return;
}
