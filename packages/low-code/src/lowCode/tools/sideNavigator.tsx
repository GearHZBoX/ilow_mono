import {
  Toolbar,
  Divider,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Typography,
} from '@mui/material';
import { Box, Drawer } from '@mui/material';
import React from 'react';
import { useState } from 'react';
import { FC } from 'react';
import AddUIIcon from '@mui/icons-material/AddCircleOutlineOutlined';
import ComponentTreeIcon from '@mui/icons-material/AccountTreeOutlined';
import OpenNavIcon from '@mui/icons-material/KeyboardDoubleArrowRight';
import CloseNavIcon from '@mui/icons-material/KeyboardDoubleArrowLeft';
import { useMemo } from 'react';
import { create } from 'zustand';
import { useShallow } from 'zustand/react/shallow';
import ComponentsPanel from '../componentsPanel';
import ComponentTree from './componentTree';
import { Storage } from '@mui/icons-material';
import { DataSourceEntry } from '../dataSource';
import { Construction } from '@mui/icons-material';
import { Settings } from '@mui/icons-material';
import { BugReport } from '@mui/icons-material';
import LocalDebugger from './localDebugger';
import Tooltip from '../builtIn/components/Tooltip';
import { useTransition } from 'react';
import PlatformSetting from './platformSetting';
import { withErrorBoundary } from '../components/wrappers';
import useComponentStore from '../components/store';
import { pickBy } from 'lodash-es';
import { useSchemaStore } from '../schema';

export const useSideNavigatorStore = create<any>((set, get) => ({
  actived: 'addUI',
  open: false,
  setActived: (actived) => set({ actived }),
  setOpen: (open) => set({ open }),
}));

const WIP = () => (
  <Box display={'flex'} alignItems={'center'}>
    <Construction />
    <Typography fontSize={20} fontWeight={800}>
      WIP
    </Typography>
  </Box>
);

export const navigations = [
  {
    id: 'addUI',
    name: '物料库',
    icon: <AddUIIcon />,
    component: ComponentsPanel,
  },
  {
    id: 'componentTree',
    name: '组件树',
    icon: <ComponentTreeIcon />,
    component: ComponentTree,
    subTitle: () => {
      let componentCount = useSchemaStore(
        (state) => Object.keys(state.plainSchema).length,
      );
      return <>({componentCount})</>;
    },
  },
  {
    id: 'dataSource',
    name: '数据源',
    icon: <Storage />,
    component: DataSourceEntry,
  },
  {
    id: 'localDebugger',
    name: '本地调试',
    icon: <BugReport />,
    component: LocalDebugger,
  },
  {
    id: 'aigc',
    name: '智能生成',
    icon: (
      <Typography
        fontSize={18}
        sx={{
          color: 'inherit',
          display: 'flex',
          justifyContent: 'center',
          transform: 'translateX(3px)',
        }}
        fontWeight={1000}
      >
        AI
      </Typography>
    ),
    component: WIP,
  },
  {
    id: 'setting',
    name: '平台设置',
    icon: <Settings />,
    component: PlatformSetting,
  },
];

export const getToolComponent = (toolId) => {
  return (
    navigations.find((nav) => nav.id === toolId)?.component || (() => null)
  );
};

const SideNavigator: FC = () => {
  const { actived, open, setOpen, setActived } = useSideNavigatorStore(
    useShallow((state) => ({
      actived: state.actived,
      open: state.open,
      setOpen: state.setOpen,
      setActived: state.setActived,
    })),
  );

  const drawerWidth = useMemo(() => {
    if (open) {
      return 160;
    }
    return 60;
  }, [open]);

  const [_, startTransition] = useTransition();

  return (
    <Drawer
      onClose={() => setOpen(false)}
      open={open}
      sx={{
        width: drawerWidth,
        overflow: 'hidden',
        transition: 'width .3s',
        flexShrink: 0,
        '& .MuiDrawer-paper': {
          transition: 'width .3s',
          width: drawerWidth,
          boxSizing: 'border-box',
          overflow: 'hidden',
        },
      }}
      variant="permanent"
      anchor="left"
    >
      <Toolbar sx={{ minHeight: '40px !important' }} />
      {/* <Divider /> */}
      <List>
        <ListItem>
          <ListItemIcon
            sx={{ cursor: 'pointer' }}
            onClick={() => {
              startTransition(() => {
                setOpen(!open);
              });
            }}
          >
            {open ? <CloseNavIcon /> : <OpenNavIcon />}
          </ListItemIcon>
        </ListItem>
        <Divider sx={{ marginBottom: '1px' }} />
        {navigations.map(({ name, id, icon }, index) => (
          <ListItem key={id} disablePadding sx={{ whiteSpace: 'nowrap' }}>
            <Tooltip title={name} placement="right" arrow hidden={open}>
              <ListItemButton
                onClick={() => setActived(id)}
                style={{
                  backgroundColor:
                    actived === id ? 'var(--container-bg-hover-1)' : '',
                }}
              >
                <ListItemIcon>{icon}</ListItemIcon>
                <ListItemText
                  primary={<Typography fontSize={12}>{name}</Typography>}
                />
              </ListItemButton>
            </Tooltip>
          </ListItem>
        ))}
      </List>
    </Drawer>
  );
};

export default withErrorBoundary(SideNavigator);
