import React from 'react';
import { createTheme } from '@mui/material';
import DarkIcon from '@mui/icons-material/DarkMode';
import LightIcon from '@mui/icons-material/LightMode';

export const themeConfig = {
  dark: {
    theme: createTheme({
      palette: {
        mode: 'dark',
      },
      components: {
        MuiButton: { styleOverrides: { root: { textTransform: 'none' } } },
        MuiTypography: { styleOverrides: { root: { textTransform: 'none' } } },
      },
    }),
    icon: <LightIcon />,
  },
  light: {
    theme: createTheme({
      palette: {
        mode: 'light',
      },
      components: {
        MuiButton: { styleOverrides: { root: { textTransform: 'none' } } },
        MuiTypography: { styleOverrides: { root: { textTransform: 'none' } } },
      },
    }),
    icon: <DarkIcon />,
  },
};
