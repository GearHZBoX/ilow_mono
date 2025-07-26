import React from 'react';
import { Tooltip as MUITooltip, TooltipProps } from '@mui/material';
import { ReactNode } from 'react';
import { ReactElement } from 'react';

interface IProps
  extends Pick<
    TooltipProps,
    | 'title'
    | 'children'
    | 'placement'
    | 'arrow'
    | 'hidden'
    | 'enterDelay'
    | 'leaveDelay'
  > {
  offset?: [offsetX: number, offsetY: number];
}

const Tooltip = (props: IProps) => {
  const {
    title,
    children,
    placement,
    arrow,
    offset = [],
    hidden,
    enterDelay,
    leaveDelay,
  } = props;

  return (
    <MUITooltip
      title={title}
      placement={placement}
      arrow={arrow}
      hidden={hidden}
      enterDelay={enterDelay}
      leaveDelay={leaveDelay}
      slotProps={{
        popper: {
          sx: {
            visibility: hidden ? 'hidden' : 'visible',
          },
          modifiers: [
            {
              name: 'offset',
              options: {
                offset,
              },
            },
          ],
        },
      }}
    >
      {children}
    </MUITooltip>
  );
};

export default Tooltip;
