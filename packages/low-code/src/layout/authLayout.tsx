import { Box, Typography } from '@mui/material';
import { useAppStore } from '../appStore';
import React from 'react';
import { Outlet } from 'react-router';

const AuthLayout = (props) => {
  const { disabled = false } = props;
  const userInfo = useAppStore((state) => state.userInfo);
  const isLogin = Boolean(userInfo.id);

  if (!isLogin && !disabled) {
    return (
      <Box>
        <Typography>401 auth failed</Typography>
      </Box>
    );
  }

  return <Outlet />;
};

export default AuthLayout;
