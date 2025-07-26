import { Cone } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import React, { forwardRef } from 'react';
import { useRef } from 'react';
import { Mesh } from 'three';

interface IProps {}

function TaillessArrow(
  {
    position = [0, 0, 0],
    rotation = [0, 0, 0],
    args = [0.5, 1, 4],
    color = 'red',
  },
  ref,
) {
  return (
    <Cone
      ref={ref}
      args={args} // [底部半径, 高度, 分段数]
      position={position}
      rotation={rotation}
    >
      <meshStandardMaterial color={color} />
    </Cone>
  );
}

export default forwardRef(TaillessArrow);
