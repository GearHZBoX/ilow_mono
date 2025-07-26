import { Close } from '@mui/icons-material';
import { Box, IconButton, ModalProps, Modal as MUIModal } from '@mui/material';
import React, { ReactNode } from 'react';
import { FC } from 'react';

interface IProps extends ModalProps {
  head?: ReactNode;
  hideClose?: boolean;
}

const Modal: FC<IProps> = (props) => {
  const { children, head, hideClose = false, ...remain } = props;
  return (
    <MUIModal {...remain}>
      <Box
        sx={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          transform: 'translateX(-50%) translateY(-50%)',
          borderRadius: 1,
          bgcolor: 'background.paper',
        }}
      >
        <Box>
          {(head || !hideClose) && (
            <Box
              sx={{
                borderBottom: '1px solid var(--border-1)',
                p: '3px 10px',
                fontSize: 13,
                fontWeight: 1000,
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <Box flex={1}>{head}</Box>
              {!hideClose && (
                <IconButton
                  sx={{ fontSize: 12 }}
                  size="small"
                  onClick={props.onClose}
                >
                  <Close fontSize="inherit" />
                </IconButton>
              )}
            </Box>
          )}
          <Box p={'3px 5px'}>{children}</Box>
        </Box>
      </Box>
    </MUIModal>
  );
};

export default Modal;
