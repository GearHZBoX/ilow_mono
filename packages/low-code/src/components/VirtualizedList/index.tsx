import { Box } from '@mui/material';
import React, { FC } from 'react';
import { FixedSizeList, ListChildComponentProps } from 'react-window';

interface IProps {
  data: any[];
  render: (props: ListChildComponentProps) => React.ReactNode;
}

const VirtualizedList: FC<IProps> = (props) => {
  const { render, data } = props;

  return (
    <Box
      sx={{
        width: '100%',
        height: '100%',
      }}
    >
      <FixedSizeList
        width={200}
        height={600}
        itemCount={data.length}
        itemSize={20}
        itemData={data}
      >
        {render}
      </FixedSizeList>
    </Box>
  );
};

export default VirtualizedList;
