import { enqueueSnackbar, OptionsWithExtraProps } from 'notistack';

const defaultOptions: any = {
  anchorOrigin: {
    horizontal: 'center',
    vertical: 'top',
  },
};

export const informSuccess = (
  message: string,
  options: OptionsWithExtraProps<'success'> = {},
) => {
  return enqueueSnackbar(message, {
    ...defaultOptions,
    variant: 'success',
    ...options,
  });
};

export const informError = (
  message: string,
  options: OptionsWithExtraProps<'error'> = {},
) => {
  return enqueueSnackbar(message, {
    ...defaultOptions,
    variant: 'error',
    ...options,
  });
};

export const informWarning = (
  message: string,
  options: OptionsWithExtraProps<'warning'> = {},
) => {
  return enqueueSnackbar(message, {
    ...defaultOptions,
    variant: 'warning',
    ...options,
  });
};
