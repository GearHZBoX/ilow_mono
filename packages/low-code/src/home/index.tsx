import {
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  CardMedia,
  IconButton,
  Typography,
} from '@mui/material';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useTransition,
} from 'react';
import { useHomeStore } from './homeStore';
import { useShallow } from 'zustand/react/shallow';
import { map, throttle } from 'lodash-es';
import { createSite, delSite, listSites } from '../api/site';
import { useNavigate } from 'react-router';
import { generateShortId, safeStringifyJSON } from '../utils/common';
import WelcomeCat from '../assets/images/welcome-cat.svg';
import { useAppStore } from '../appStore';
import { informError, informSuccess, informWarning } from '../utils/inform';
import defaultCover from '../assets/images/default-site-cover.png';
import { DeleteForeverOutlined, DeleteOutline } from '@mui/icons-material';
import Form, { FormItemType } from '../components/form';
import { FormItem } from '../lowCode/type';
import Modal from '../components/modal';
import styles from './index.scss';
import EmptyCanvas from '../assets/images/empty-canvas.svg';

const SiteCard = (props) => {
  const { site, refresh } = props;

  const navigate = useNavigate();

  const onEdit = useCallback(() => {
    navigate(`/low-code/editor/${site._id}`);
  }, [site.id]);

  const onOpen = useCallback(() => {
    window.open(`/app/${site.path}`);
  }, [site.path]);

  const [delOpen, setDelOpen] = useState(false);

  const onDel = useCallback(() => {
    setDelOpen(true);
  }, []);

  const delFormSchema: { items: FormItem[] } = useMemo(
    () => ({
      items: [
        {
          field: 'sitename',
          required: true,
          autoFocus: true,
          type: FormItemType.INPUT,
          validate(value, context) {
            if (value !== site.sitename) {
              return '站点名输入错误';
            }
            return true;
          },
        },
      ],
    }),
    [site.sitename],
  );

  const [deleting, setDeleting] = useState(false);

  const execDel = useCallback(async () => {
    try {
      setDeleting(true);
      const res: any = await delSite(site._id);
      if (res.statusCode !== 0) {
        informError(res.statusMessage);
        return;
      }
      informSuccess('站点已删除');
      refresh();
      setDelOpen(false);
    } catch (e) {
      console.error(e);
    } finally {
      setDeleting(false);
    }
  }, [site._id, refresh]);

  return (
    <>
      <Card
        sx={{ maxWidth: 250, flex: '1 0 250px', maxHeight: 175 }}
        elevation={2}
      >
        <CardMedia
          sx={{ height: 100, backgroundPosition: 'top' }}
          image={site.thumbnail || defaultCover}
        />
        <CardContent sx={{ pb: '0', display: 'flex' }}>
          <Typography gutterBottom fontSize={12} component="div" flex={1}>
            {site.sitename}
          </Typography>
          <Box ml={1} display={'flex'} alignItems={'center'} mb={'0.35rem'}>
            <Box
              bgcolor={site.publishedVersion ? 'var(--success-0)' : 'gray'}
              sx={{
                width: 4,
                height: 4,
                borderRadius: '50%',
              }}
            />
            <Typography
              fontSize={12}
              ml={0.5}
              color={site.publishedVersion ? 'success' : 'textDisabled'}
            >
              {site.publishedVersion ? '已发布' : '未发布'}
            </Typography>
          </Box>
        </CardContent>
        <CardActions sx={{ pt: 0 }}>
          <Box flex={1}>
            <Button size="small" onClick={onEdit}>
              编辑
            </Button>
          </Box>
          {site.publishedVersion && (
            <Box flex={2}>
              <Button size="small" onClick={onOpen}>
                访问
              </Button>
            </Box>
          )}
          <IconButton
            size="small"
            color="error"
            sx={{ fontSize: 15 }}
            onClick={onDel}
          >
            <DeleteForeverOutlined fontSize="inherit" />
          </IconButton>
        </CardActions>
      </Card>
      <Modal open={delOpen} onClose={() => setDelOpen(false)} head="确认删除">
        <Box
          sx={{
            width: 400,
            p: 2,
          }}
        >
          <Box sx={{ pb: 1 }}>
            <Typography fontSize={13} display={'inline'}>
              请输入
              <Typography
                fontSize={13}
                fontWeight={1000}
                color="error"
                display={'inline'}
              >
                {` ${site.sitename} `}
              </Typography>
              以确认删除站点
            </Typography>
          </Box>
          <Form
            schema={delFormSchema}
            initialValues={{}}
            control
            resetButtonProps={{ sx: { display: 'none' } }}
            submitButtonProps={{
              variant: 'contained',
              color: 'error',
              children: '确认删除站点',
              disableElevation: true,
              loading: deleting,
            }}
            onSubmit={execDel}
            hideError
          />
        </Box>
      </Modal>
    </>
  );
};

const Home = () => {
  const { sites } = useHomeStore(
    useShallow((state) => ({
      sites: state.sites,
    })),
  );

  const [, startTransition] = useTransition();
  const navigate = useNavigate();
  const userInfo = useAppStore((state) => state.userInfo);
  const guestMode = useAppStore((state) => state.guestMode);
  const isLogin = Boolean(userInfo.id);
  const [creating, setCreating] = useState(false);

  const refresh = useCallback(
    throttle(() => {
      useHomeStore.setState({ loading: true });
      listSites()
        .then((res: any) => {
          if (res.statusCode === 0) {
            useHomeStore.setState({
              sites: res.data.list,
            });
            return;
          } else {
            if (res.data.status === 401) {
              useHomeStore.setState({
                sites: [],
              });
            }
          }
          console.error(res.statusMessage);
        })
        .finally(() => {
          useHomeStore.setState({ loading: false });
        });
    }, 100),
    [],
  );

  useEffect(() => {
    if (!isLogin) {
      return;
    }
    refresh();
  }, [userInfo, isLogin]);

  const onCreateSite = useCallback(async () => {
    startTransition(() => {
      setCreating(true);
    });
    try {
      const siteInitialData = {
        sitename: `未命名站点`,
        path: generateShortId(),
        schema: safeStringifyJSON({
          type: 'container',
          id: 'container1',
          state: {
            display: 'grid',
            rowHeight: 10,
            columnCount: 8,
            flexDirection: 'row',
            padding: '0',
            margin: '4px 6px',
          },
          layout: {},
        }),
      };
      if (guestMode) {
        localStorage.setItem('_tempSite', safeStringifyJSON(siteInitialData));
        navigate(`/low-code/editor/_tempSite`);
        return;
      }
      const result: any = await createSite(siteInitialData);

      if (result.statusCode === 0) {
        refresh();
        navigate(`/low-code/editor/${result.data._id}`);
      } else {
        console.log(result);
        informError(result.statusMessage);
      }
    } catch (error) {
      console.error(error);
    } finally {
      startTransition(() => {
        setCreating(false);
      });
    }
  }, [guestMode]);

  const loading = useHomeStore((state) => state.loading);

  return (
    <Box
      sx={{
        pb: '20px',
      }}
    >
      <Button loading={creating} onClick={onCreateSite}>
        创建站点
      </Button>
      <Box
        sx={{
          display: 'flex',
          rowGap: '30px',
          columnGap: '50px',
          flexWrap: 'wrap',
          pt: 1,
          position: 'relative',
          alignItems: 'flex-start',
        }}
      >
        {isLogin ? (
          sites.length ? (
            map(sites, (site) => {
              return <SiteCard key={site._id} site={site} refresh={refresh} />;
            })
          ) : (
            <EmptyCanvas
              height={400}
              style={{
                paddingTop: 70,
                position: 'absolute',
                left: '50%',
                transform: 'translateX(-50%)',
              }}
            />
          )
        ) : (
          <WelcomeCat
            style={{
              paddingTop: 70,
              position: 'absolute',
              left: '50%',
              transform: 'translateX(-50%)',
            }}
            className={styles['welcome-cat']}
            width={500}
          />
        )}
        {loading && (
          <Box
            sx={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              height: '100%',
              bgcolor: 'var(--loading-mask)',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              minHeight: 500,
            }}
          >
            <Box
              sx={{
                width: 20,
                height: 20,
                border: '4px solid transparent',
                borderRadius: '50%',
                boxShadow: `0 0 0 2px rgba(25, 118, 210, 0.2),
                0 0 0 2px rgba(25, 118, 210, 1) inset;`,
                mask: `conic-gradient(
                    transparent 0deg,
                    white 0deg,
                    white 270deg,
                    transparent 270deg
                );`,
              }}
              className={styles['loading-icon']}
            />
          </Box>
        )}
      </Box>
    </Box>
  );
};

export default Home;
