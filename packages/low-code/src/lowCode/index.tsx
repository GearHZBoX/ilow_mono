import React, { useCallback } from 'react';
import { DndProvider, useDrop } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';
import { useLocation, useNavigate, useParams } from 'react-router';
import Editor, { useLayoutStore } from './editor';
import {
  AppBar,
  Toolbar,
  IconButton,
  Typography,
  Drawer,
  Box,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  useTheme,
  Avatar,
  Modal,
  Link,
} from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import PlayIcon from '@mui/icons-material/PlayArrow';
import DownloadIcon from '@mui/icons-material/Download';
import UploadIcon from '@mui/icons-material/Upload';
import EditorIcon from '@mui/icons-material/Construction';
import {
  devExpose,
  exportSchema,
  getAvatarAlt,
  getDefaultOperationLog,
  getLatestVersion,
  getOS,
  isDev,
  preview,
  recordEEvent,
  redo,
  safeParseJSON,
  safeStringifyJSON,
  undo,
  uploadSchema,
} from './misc';
import Tooltip from './builtIn/components/Tooltip';
import { useState } from 'react';
import useGlobalStore from './globalStore';
import { themeConfig } from '../theme';
import { useEffect } from 'react';
import { CloudDone, Publish, Undo } from '@mui/icons-material';
import { Redo } from '@mui/icons-material';
import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { pick } from 'lodash-es';
import UserMenu from './builtIn/components/UserMenu';
import { DragItemType, EEvent, MessageBusChannel } from './constant';
import useCanvasStore from './canvas/store';
import { collapseLayout, dropItem } from './canvas/utils';
import { useDataSourceStore } from './dataSource/store';
import { getInitialSchema, useSchemaStore } from './schema';
import { publishSite, saveSite } from '../api/site';
import pluginCenter from './canvas/plugins';
import { informError, informSuccess } from '../utils/inform';
import { saveSiteSchema, syncSite } from './services/editor';
import { useAppStore } from '../appStore';
import Form, { FormItemType } from '../components/form';
import { FormItem } from './type';
import semver from 'semver';
import { getSerializedSchema, initialSchema } from './schema/utils';
import { useSideNavigatorStore } from './tools/sideNavigator';
import MyModal from '../components/modal';
import { Home } from '@mui/icons-material';

const TopMenu = ({ closeWrapper }) => {
  const navigate = useNavigate();
  return (
    <Box sx={{ width: 250 }} role="presentation">
      <List disablePadding>
        <ListItem disablePadding>
          <ListItemButton
            onClick={() => {
              closeWrapper?.();
              navigate('/');
            }}
          >
            <ListItemIcon>
              <Home />
            </ListItemIcon>
            <ListItemText>主页</ListItemText>
          </ListItemButton>
        </ListItem>
        <ListItem disablePadding>
          <ListItemButton
            onClick={() => {
              closeWrapper?.();
            }}
          >
            <ListItemIcon>
              <EditorIcon />
            </ListItemIcon>
            <ListItemText>编辑器</ListItemText>
          </ListItemButton>
        </ListItem>
      </List>
    </Box>
  );
};

const Platform = (props) => {
  const { children } = props;

  const location = useLocation();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const toggleTheme = useAppStore((state) => state.toggleTheme);

  const theme = useAppStore((state) => state.theme);

  const { operationStack, versionCursor } = useGlobalStore(
    useShallow((state) => pick(state, 'operationStack', 'versionCursor')),
  );

  const userInfo = useAppStore((state) => state.userInfo);
  const site = useGlobalStore((state) => state.site);
  const selectedTheme = themeConfig[theme];

  const muiTheme = useTheme();

  const os = useMemo(() => {
    return getOS();
  }, []);

  const [canUndo, canRedo] = useMemo(() => {
    return [versionCursor > 0, versionCursor < operationStack.length - 1];
  }, [operationStack, versionCursor]);

  const platformMode = useGlobalStore((state) => state.mode);

  const [userMenuAnchor, setUserMenuAnchor] = useState<any>(null);
  const menuOpen = Boolean(userMenuAnchor);

  const [publishOpen, setPublishOpen] = useState(false);

  const onPublish = useCallback(() => {
    setPublishOpen(true);
  }, []);

  const publishFormSchema: { items: FormItem[] } = useMemo(
    () => ({
      items: [
        {
          field: 'title',
          required: true,
          type: FormItemType.INPUT,
          label: '标题',
        },
        {
          field: 'version',
          label: '版本号',
          required: true,
          type: FormItemType.INPUT,
          validate: (version) => {
            if (!semver.valid(version)) {
              return '版本格式错误';
            }
            if (!site.versions?.length) {
              return true;
            }
            const latestVersion = getLatestVersion(site.versions);
            return semver.gt(version, latestVersion.version)
              ? true
              : '版本号过低，当前最新版本为' + latestVersion.version;
          },
        },
      ],
    }),
    [site],
  );

  const initPublishValues = useMemo(() => {
    let initVersion: any = '1.0.0';
    if (site.versions) {
      const latestVersion = getLatestVersion(site.versions);
      if (latestVersion) {
        initVersion = semver.inc(latestVersion.version, 'patch');
      }
    }
    return {
      title: '新发布',
      version: initVersion,
    };
  }, [site]);

  const [publishing, setPublishing] = useState(false);
  const [showPublishRes, setShowPublishRes] = useState(false);

  const onSubmitPublish = useCallback(
    async (values) => {
      try {
        setPublishing(true);
        const res: any = await publishSite(site._id, {
          ...values,
          schema: safeStringifyJSON(getSerializedSchema()),
        });
        if (res.statusCode === 0) {
          informSuccess('发布成功');
          setPublishOpen(false);
          await syncSite(site._id);
          setShowPublishRes(true);
          return;
        }
        informError('发布失败', res.statusMessage);
      } finally {
        setPublishing(false);
      }
    },
    [site],
  );

  return (
    <>
      <Drawer
        open={drawerOpen}
        onClose={() => {
          setDrawerOpen(false);
        }}
        sx={{ zIndex: muiTheme.zIndex.drawer + 2 }}
      >
        <TopMenu closeWrapper={() => setDrawerOpen(false)} />
      </Drawer>
      <AppBar position="relative" sx={{ zIndex: muiTheme.zIndex.drawer + 1 }}>
        <Toolbar sx={{ minHeight: '30px !important', columnGap: 2 }}>
          <IconButton
            size="large"
            edge="start"
            color="inherit"
            aria-label="menu"
            sx={{ mr: 4 }}
            onClick={() => {
              setDrawerOpen(true);
            }}
          >
            <MenuIcon />
          </IconButton>
          <Box flex={1}>
            <Typography fontWeight={1000}>{site.sitename}</Typography>
          </Box>
          {platformMode === 'edit' && (
            <Box flexGrow={1} display={'flex'} columnGap={1}>
              <Tooltip
                arrow
                hidden={os !== 'macOS' && os !== 'Windows'}
                title={`回滚（${os === 'macOS' ? '⌘' : '❖'}Z）`}
                placement="bottom"
              >
                <Box>
                  <IconButton
                    disabled={!canUndo}
                    color="inherit"
                    size="small"
                    onClick={() => undo()}
                  >
                    <Undo />
                  </IconButton>
                </Box>
              </Tooltip>
              <Tooltip
                arrow
                hidden={os !== 'macOS' && os !== 'Windows'}
                title={`前进（⇧${os === 'macOS' ? '⌘' : '❖'}Z）`}
                placement="bottom"
              >
                <Box>
                  <IconButton
                    disabled={!canRedo}
                    color="inherit"
                    size="small"
                    onClick={() => redo()}
                  >
                    <Redo />
                  </IconButton>
                </Box>
              </Tooltip>
            </Box>
          )}
          <Tooltip title="导入" placement="bottom" arrow offset={[0, -5]}>
            <IconButton color="inherit" size="small" onClick={uploadSchema}>
              <UploadIcon />
            </IconButton>
          </Tooltip>
          <Tooltip title="导出" placement="bottom" arrow offset={[0, -5]}>
            <IconButton color="inherit" size="small" onClick={exportSchema}>
              <DownloadIcon />
            </IconButton>
          </Tooltip>
          {location.pathname !== '/low-code/previewer' && (
            <Tooltip title="预览" placement="bottom" arrow offset={[0, -5]}>
              <IconButton
                color="inherit"
                size="small"
                onClick={() => preview(site._id)}
              >
                <PlayIcon />
              </IconButton>
            </Tooltip>
          )}
          <Tooltip title="发布" placement="bottom" arrow offset={[0, -5]}>
            <IconButton color="inherit" size="small" onClick={onPublish}>
              <Publish />
            </IconButton>
          </Tooltip>
          <Tooltip title="切换主题" placement="bottom" arrow offset={[0, -5]}>
            <IconButton color="inherit" size="small" onClick={toggleTheme}>
              {selectedTheme.icon}
            </IconButton>
          </Tooltip>
          <Box onMouseEnter={(e) => setUserMenuAnchor(e.currentTarget)}>
            <Avatar
              src={userInfo.avatar}
              sx={{
                width: 28,
                height: 28,
                fontSize: 11,
                bgcolor: 'Highlight',
                fontWeight: 'bolder',
              }}
              children={
                userInfo.avatar ? null : getAvatarAlt(userInfo.username)
              }
            />
          </Box>
          <UserMenu
            anchorEl={userMenuAnchor}
            open={menuOpen}
            onClose={() => setUserMenuAnchor(null)}
            anchorOrigin={{
              vertical: 'bottom',
              horizontal: 'center',
            }}
            sx={{
              transform: 'translateY(5px)',
            }}
            PaperProps={{
              onMouseLeave: () => setUserMenuAnchor(null), // 鼠标离开关闭
              sx: { pointerEvents: 'auto' }, // 恢复菜单内交互
            }}
          />
          <Modal open={publishOpen} onClose={() => setPublishOpen(false)}>
            <Box
              sx={{
                width: 350,
                position: 'absolute',
                top: '50%',
                left: '50%',
                transform: 'translateX(-50%) translateY(-60%)',
                bgcolor: 'background.paper',
                borderRadius: 1,
                boxShadow: 20,
              }}
            >
              <Box
                sx={{
                  borderBottom: '1px solid var(--border-1)',
                  p: '2px 10px',
                }}
              >
                <Typography variant="subtitle2">发布</Typography>
              </Box>
              <Box
                sx={{
                  p: 3,
                }}
              >
                <Form
                  schema={publishFormSchema}
                  initialValues={initPublishValues}
                  control
                  onSubmit={onSubmitPublish}
                  submitButtonProps={{
                    loading: publishing,
                  }}
                  resetButtonProps={{
                    loading: publishing,
                  }}
                />
              </Box>
            </Box>
          </Modal>
          <MyModal
            open={showPublishRes}
            onClose={() => setShowPublishRes(false)}
          >
            <Box
              sx={{
                width: 300,
                display: 'flex',
                p: '20px 40px',
                justifyContent: 'center',
                alignItems: 'center',
              }}
            >
              <CloudDone fontSize="small" color="success" sx={{ mr: 1 }} />
              <Typography fontSize={13} fontWeight={800}>
                发布成功，
              </Typography>
              <Link
                sx={{ fontSize: 13, cursor: 'pointer' }}
                onClick={() => window.open(`/app/${site.path}`, '_blank')}
              >
                去查看
              </Link>
            </Box>
          </MyModal>
        </Toolbar>
      </AppBar>
      <div>{children}</div>
    </>
  );
};

const withGlobalDragEnv = (Component) => {
  return (props) => {
    const [, drop] = useDrop(
      () => ({
        accept: DragItemType.COMPONENT,
        canDrop(item, monitor) {
          if (monitor.isOver({ shallow: true })) {
            return true;
          }
          return false;
        },
        drop(item, monitor) {
          const { previewScope, previewLayout } = useCanvasStore.getState();
          if (!previewLayout || !previewScope) {
            return;
          }
          const [finalLayout, changes] = collapseLayout(
            previewLayout,
            previewLayout,
            previewScope,
          );
          dropItem(item, previewScope, changes);
        },
      }),
      [],
    );
    return (
      <div ref={drop as any}>
        <Component {...props} />
      </div>
    );
  };
};

const LowCode = withGlobalDragEnv(() => {
  return (
    <Platform>
      <Editor />
    </Platform>
  );
});

const onLoaded = (params, guestMode) => {
  recordEEvent(EEvent.ENTER_SITE, {});
  devExpose('__GLOBAL__', () => useGlobalStore.getState());
  devExpose('__DATA_SOURCE__', () => useDataSourceStore.getState());

  let autoSaveTimer: any;
  let prevSchema = safeStringifyJSON(getSerializedSchema());
  let unsubscribeHandleSchema: any;
  let beforeWindowCloseHandler: any;
  useGlobalStore.setState({ operationStack: [getDefaultOperationLog()] });

  if (!guestMode) {
    // 登录状态下
    syncSite(
      params.siteId,
      (siteInfo) => {
        const { schema } = siteInfo;
        useSchemaStore.getState().initialSchema(safeParseJSON(schema));
      },
      (err) => {
        informError(`syncSite error, ${err}`);
      },
    );
  } else {
    const localSiteStr = localStorage.getItem('_tempSite');
    if (localSiteStr) {
      const localSite = safeParseJSON(localSiteStr);
      const localSchema = safeParseJSON(localSite.schema);
      initialSchema(localSchema);
      useGlobalStore.setState({
        site: { sitename: localSite.sitename, path: localSite.path },
      });
    }
  }

  // 自动保存
  const autoSave = async () => {
    try {
      const schemaToSave = safeStringifyJSON(getSerializedSchema());
      if (prevSchema === schemaToSave) {
        return;
      }
      const res: any = await saveSiteSchema();
      if (res.statusCode === 0) {
        prevSchema = schemaToSave;
      }
    } catch (e) {
      console.error(e);
    } finally {
      autoSaveTimer = setTimeout(autoSave, 10000);
    }
  };

  autoSaveTimer = setTimeout(autoSave, 10000);

  unsubscribeHandleSchema = pluginCenter.subscribe(
    MessageBusChannel.CANVAS_PLUGIN_HANDLE_SCHEMA,
    (message) => {
      const { type } = message;
      if (type === 'saveSchema') {
        saveSiteSchema().then((res: any) => {
          if (res.statusCode === 0) {
            informSuccess('保存成功');
            prevSchema = safeStringifyJSON(getSerializedSchema());
          } else {
            informError(`保存失败 ${res.statusMessage}`);
          }
          return res;
        });
      }
    },
  );
  beforeWindowCloseHandler = (e) => {
    if (prevSchema !== safeStringifyJSON(getSerializedSchema())) {
      e.preventDefault();
      const msg = '您有未保存的修改，确定要离开吗';
      e.returnValue = msg;
      return msg;
    }
    saveSiteSchema();
  };
  window.addEventListener('beforeunload', beforeWindowCloseHandler);

  return () => {
    clearTimeout(autoSaveTimer);
    unsubscribeHandleSchema?.();
    if (beforeWindowCloseHandler) {
      setTimeout(() => {
        window.removeEventListener('beforeunload', beforeWindowCloseHandler);
      });
    }
  };
};

const onUnload = (guestMode) => {
  if (!guestMode) {
    saveSiteSchema();
  }
  useGlobalStore.setState({ site: {} });
  useSideNavigatorStore.setState({ actived: 'addUI', open: false });
};

export default function Lowcode() {
  const params = useParams();
  const guestMode = useAppStore((state) => state.guestMode);

  useEffect(() => {
    const destroy = onLoaded(params, guestMode);
    return () => {
      destroy();
      onUnload(guestMode);
      useCanvasStore.getState().reset();
      useLayoutStore.getState().reset();
      useSchemaStore.getState().initialSchema(getInitialSchema());
    };
  }, [params.siteId, guestMode]);
  return (
    <DndProvider
      backend={HTML5Backend}
      options={{
        enableMouseEvents: true,
        scrollAngleRanges: undefined,
      }}
    >
      <LowCode />
    </DndProvider>
  );
}

setTimeout(() => {
  if (isDev()) {
    import('lodash-es').then((res) => {
      devExpose('_', res);
    });
  }
});
