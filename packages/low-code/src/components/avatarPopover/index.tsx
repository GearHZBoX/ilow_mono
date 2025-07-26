import {
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  CardMedia,
  MenuItem,
  Modal,
  Popover,
  PopoverProps,
  Typography,
} from '@mui/material';
import React, { useCallback, useMemo, useState } from 'react';
import { FC } from 'react';
import { debounce, isEmpty } from 'lodash-es';
import { enqueueSnackbar } from 'notistack';
import defaultAvatar from '../../assets/images/avatar-default.jpg';
import { login, logout, register } from '../../api/user';
import { setUserInfo, useAppStore } from '../../appStore';
import Form, { FormItemType } from '../form';
import { FormItem } from '../../lowCode/type';
import { useHomeStore } from '../../home/homeStore';

const UserProfileCard = (props) => {
  const [loading, setLoading] = useState(false);
  const onLogout = useCallback(async () => {
    setLoading(true);
    try {
      const res: any = await logout();
      if (res.statusCode === 0) {
        useAppStore.setState({ userInfo: {}, guestMode: true });
        enqueueSnackbar('已登出账号', {
          anchorOrigin: { horizontal: 'center', vertical: 'top' },
          variant: 'success',
          autoHideDuration: 3000,
        });
        props?.onLogout();
      }
    } finally {
      setLoading(false);
    }
  }, [props.onLogout]);

  const userInfo = useAppStore((state) => state.userInfo);
  return (
    <Card sx={{ width: 250 }}>
      <CardMedia
        sx={{ height: 180 }}
        image={userInfo.avatar || defaultAvatar}
        title="avatar"
      />
      <CardContent>
        <Typography gutterBottom variant="h5" component="div">
          {userInfo.username}
        </Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          UID: {userInfo.id}
        </Typography>
      </CardContent>
      <CardActions>
        <Button size="small" color="error" onClick={onLogout} loading={loading}>
          退出账号
        </Button>
      </CardActions>
    </Card>
  );
};

interface IProps extends PopoverProps {}
const loginFormSchema: FormItem[] = [
  {
    type: FormItemType.INPUT,
    label: '用户名',
    field: 'username',
    required: true,
    autoFocus: true,
  },
  {
    type: FormItemType.PASSWD,
    label: '密码',
    field: 'pwd',
    required: true,
  },
];

const registerFormSchema: FormItem[] = [
  {
    type: FormItemType.INPUT,
    label: '用户名',
    field: 'username',
    required: true,
    autoFocus: true,
  },
  {
    type: FormItemType.PASSWD,
    label: '密码',
    field: 'pwd',
    required: true,
    min: 8,
  },
  {
    type: FormItemType.PASSWD,
    label: '验证密码',
    field: 'verifyPwd',
    required: true,
    validate(value, formik) {
      if (value !== formik.values.pwd) {
        return '两次输入密码不一致';
      }
      return true;
    },
  },
];

const formSchemas = {
  login: loginFormSchema,
  register: registerFormSchema,
};

interface IProps extends PopoverProps {}

const AvatarPopover: FC<IProps> = (props) => {
  const { ...menuProps } = props;

  const userInfo = useAppStore((state) => state.userInfo);
  const isLogin = !isEmpty(userInfo);
  const modal = useHomeStore((state) => state.modal);
  const setModal = useCallback((m) => {
    useHomeStore.setState({ modal: m });
  }, []);

  const sm = useMemo(() => {
    const formSchema = formSchemas[modal];
    return {
      items: formSchema,
    };
  }, [modal]);

  const [loading, setLoading] = useState(false);

  const onSubmit = useCallback(
    debounce(async (values, formik) => {
      if (!modal) {
        return;
      }
      setLoading(true);
      try {
        let res;
        if (modal === 'login') {
          res = await login(values);
          if (res.statusCode === 0) {
            await setUserInfo();
            enqueueSnackbar(
              `欢迎回来 ${useAppStore.getState().userInfo.username}`,
              {
                anchorOrigin: { horizontal: 'center', vertical: 'top' },
                variant: 'success',
                autoHideDuration: 3000,
              },
            );
          }
        } else {
          res = await register(values);
          if (res.statusCode === 0) {
            enqueueSnackbar(`注册成功`, {
              anchorOrigin: { horizontal: 'center', vertical: 'top' },
              variant: 'success',
              autoHideDuration: 3000,
            });
            setUserInfo();
          }
        }
        if (res.statusCode !== 0) {
          enqueueSnackbar(res.statusMessage || '操作失败', {
            anchorOrigin: { horizontal: 'center', vertical: 'top' },
            variant: 'error',
            autoHideDuration: 3000,
          });
        } else {
          setModal('');
        }
      } finally {
        setLoading(false);
      }
    }, 200),
    [modal],
  );

  const [initVal, setInitVal] = useState({});

  const toggleModal = useCallback(() => {
    if (!modal) {
      return;
    }
    // setInitVal({});
    const newModal = modal === 'login' ? 'register' : 'login';
    useHomeStore.setState({ modal: newModal });
  }, [modal]);

  return (
    <>
      <Popover {...menuProps}>
        {!isLogin && (
          <>
            <MenuItem sx={{ fontSize: 12 }} onClick={() => setModal('login')}>
              登录
            </MenuItem>
            <MenuItem
              sx={{ fontSize: 12 }}
              onClick={() => setModal('register')}
            >
              注册
            </MenuItem>
          </>
        )}
        {isLogin && (
          <UserProfileCard
            onLogout={() => {
              props.onClose?.();
            }}
          />
        )}
      </Popover>
      <Modal open={Boolean(modal)} onClose={() => setModal('')}>
        <Box
          sx={{
            width: '400px',
            position: 'absolute',
            top: '40%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            bgcolor: 'background.paper',
            // border: '1px solid var(--border-1)',
            boxShadow: 24,
            p: 3.5,
            pb: 2.5,
            borderRadius: '5px',
          }}
        >
          <Form
            key={modal}
            schema={sm}
            initialValues={initVal}
            size="small"
            onSubmit={onSubmit}
            control
            resetButtonProps={{
              children: '取消',
              onClick: () => setModal(''),
            }}
            submitButtonProps={{
              loading,
              children: modal === 'login' ? '登录' : '注册',
            }}
          />
          <Box
            sx={{
              display: 'flex',
              flexDirection: 'row-reverse',
            }}
          >
            <Button
              onClick={toggleModal}
              sx={{
                fontSize: 10,
              }}
              color="info"
              size="small"
            >
              去{modal === 'login' ? '注册' : '登录'}
            </Button>
          </Box>
        </Box>
      </Modal>
    </>
  );
};

export default AvatarPopover;
