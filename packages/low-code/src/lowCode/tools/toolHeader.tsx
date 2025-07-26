import { Box, Typography } from '@mui/material';
import React, { FC } from 'react';
import { navigations, useSideNavigatorStore } from './sideNavigator';
import { Close as CloseIcon } from '@mui/icons-material';
import { withErrorBoundary } from '../components/wrappers';

const ToolHeader: FC = () => {
  const activedToolId = useSideNavigatorStore((state) => state.actived);
  const setActived = useSideNavigatorStore((state) => state.setActived);
  const activedToolInfo = navigations.find(({ id }) => id === activedToolId);
  let SubTitle = activedToolInfo?.subTitle || null;

  return (
    <Box display={'flex'} alignItems={'center'} height={30} padding={'0 12px'}>
      <Box flex={1} alignItems={'center'} display={'flex'}>
        <Typography fontSize={13} variant="subtitle2">
          {activedToolInfo?.name || ''}
        </Typography>
        {SubTitle && (
          <Typography sx={{ pl: 0.5 }} fontSize={12} color="textSecondary">
            <SubTitle />
          </Typography>
        )}
      </Box>
      <CloseIcon
        sx={{ fontSize: '14px', cursor: 'pointer' }}
        onClick={() => setActived('')}
      />
    </Box>
  );
};

export default withErrorBoundary(ToolHeader);
