import {
  Box,
  IconButton,
  Menu,
  MenuItem,
  styled,
  Typography,
} from '@mui/material';
import React, { FC, useCallback, useReducer, useRef } from 'react';
import {
  RichTreeView,
  TreeItem2,
  TreeItem2Props,
  treeItemClasses,
} from '@mui/x-tree-view';
import { mapSchema, useSchemaStore } from '../schema';
import { useShallow } from 'zustand/react/shallow';
import { useMemo } from 'react';
import { scrollIntoView } from '../misc';
import useCanvasStore from '../canvas/store';
import { uniq } from 'lodash-es';
import { useState } from 'react';
import { useEffect } from 'react';
import { alpha } from '@mui/material';
import { isRoot } from '../schema/utils';
import { MoreHorizOutlined } from '@mui/icons-material';
import { useDeferredValue } from 'react';
import { useTransition } from 'react';

let _forceUpdate;
export function forceUpdateComponentTree() {
  _forceUpdate?.();
}

const StyledTreeItem = styled(TreeItem2)(({ theme }) => {
  return {
    [`& .${treeItemClasses.content}`]: {
      borderRadius: theme.spacing(0.5),
      padding: theme.spacing(0.5, 1),
      margin: 0,
      [`& .${treeItemClasses.label}`]: {
        fontSize: '0.8rem',
        fontWeight: 500,
      },
    },
    [`& .${treeItemClasses.iconContainer}`]: {
      borderRadius: '50%',
      backgroundColor: theme.palette.primary.dark,
      padding: theme.spacing(0, 1.2),
      ...theme.applyStyles('light', {
        backgroundColor: alpha(theme.palette.primary.main, 0.25),
      }),
      ...theme.applyStyles('dark', {
        color: theme.palette.primary.contrastText,
      }),
    },
    [`& .${treeItemClasses.groupTransition}`]: {
      marginLeft: 16,
      paddingLeft: 10,
      borderLeft: `1px dashed ${alpha(theme.palette.text.primary, 0.4)}`,
    },
    ...theme.applyStyles('light', {
      color: theme.palette.grey[800],
    }),
  };
});

const CustomEndIcon = (props) => {
  const anchorEl = useRef(null);
  const [open, setOpen] = useState(false);
  const isHovered = Boolean(props.hovered);

  const onDelete = useCallback(() => {
    useSchemaStore.getState().deleteNode(props.itemId);
    setOpen(false);
  }, [props.itemId]);

  return (
    <Box
      sx={{
        position: 'absolute',
        right: 0,
        top: 0,
        height: '100%',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 8,
        columnGap: '2px',
        visibility: isHovered ? 'visible' : 'hidden',
      }}
      onClick={(e) => e.stopPropagation()}
    >
      <IconButton size="small" onClick={() => setOpen(true)} ref={anchorEl}>
        <MoreHorizOutlined fontSize="inherit" sx={{ fontSize: 10 }} />
      </IconButton>
      <Menu
        open={open}
        onClose={() => setOpen(false)}
        anchorEl={anchorEl.current}
      >
        <MenuItem color="error" onClick={onDelete}>
          <Typography color="red" fontSize={12}>
            删除
          </Typography>
        </MenuItem>
      </Menu>
    </Box>
  );
};

const CustomTreeItem: FC<TreeItem2Props> = React.forwardRef(
  (props, ref: React.Ref<HTMLLIElement>) => {
    const setHovered = useCanvasStore((state) => state.setHovered);
    const isHovered = useCanvasStore((state) => state.hovered === props.itemId);
    const isSelected = useCanvasStore(
      (state) => state.selected === props.itemId,
    );
    const outline = useMemo(() => {
      if (isSelected) {
        return '1px solid var(--primary-color)';
      }
      if (isHovered) {
        return '1px dashed var(--primary-color)';
      }
      return 'none';
    }, [isHovered, isSelected]);
    return (
      <StyledTreeItem
        {...props}
        ref={ref}
        slotProps={{
          root: {
            onMouseOverCapture: () => {
              setHovered(props.itemId);
              setHovered(props.itemId);
            },
            onMouseLeave: () => {
              if (isHovered) {
                setHovered('');
              }
            },
          },
        }}
        sx={{
          position: 'relative',
          outline,
        }}
        slots={
          {
            // checkbox: CustomEndIcon,
          }
        }
      />
    );
  },
);

interface IProps {}

const ComponentTree: FC<IProps> = () => {
  const { schema, plainSchema } = useSchemaStore(
    useShallow((state) => ({
      schema: state.schema,
      plainSchema: state.plainSchema,
    })),
  );

  const { selected, setSelected, setHovered } = useCanvasStore(
    useShallow((state) => ({
      selected: state.selected,
      setSelected: state.setSelected,
      setHovered: state.setHovered,
    })),
  );
  const [_, forceUpdate] = useReducer((x) => x + 1, 0);
  _forceUpdate = forceUpdate;

  const [items, plainItems] = useMemo(() => {
    const plainMappedSchema = {};
    const mappedSchema = mapSchema(schema, (node, path) => {
      const newNode = {
        ...node,
        label: node.id,
        path,
      };
      plainMappedSchema[node.id] = newNode;
      return newNode;
    });

    return [[mappedSchema], plainMappedSchema];
  }, [plainSchema, schema]);

  const [expandedIds, setExpandedIds] = useState<string[]>([]);

  useEffect(() => {
    const selectedItemNode = plainItems[selected];
    if (!selectedItemNode) {
      return;
    }
    setExpandedIds(uniq([...expandedIds, ...selectedItemNode.path, selected]));
  }, [selected, plainSchema]);

  const [pending, startTransition] = useTransition();
  const deferedExpandIds = useDeferredValue(expandedIds);

  return (
    <Box>
      <RichTreeView
        slots={{ item: CustomTreeItem }}
        items={items}
        selectedItems={selected}
        expandedItems={deferedExpandIds}
        onExpandedItemsChange={(_, ids) => {
          setExpandedIds(ids);
        }}
        onSelectedItemsChange={(_, id) => {
          setSelected(id);
          if (!isRoot(id!)) {
            requestIdleCallback(() => {
              scrollIntoView(id!);
            });
          }
        }}
        onMouseOut={() => setHovered('')}
      />
    </Box>
  );
};

export default ComponentTree;
