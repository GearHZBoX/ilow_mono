import {
  Cone,
  OrbitControls,
  OrthographicCamera,
  useCursor,
  useGLTF,
} from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import React, {
  createContext,
  Suspense,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
} from 'react';
import { FC, useDeferredValue, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import AdvancedLoading from '../../toys/advancedLoading';
import { ErrorBoundary } from '../../utils/common';
import TaillessArrow from '../r3f/TailnessArrow';
import { useShallow } from 'zustand/react/shallow';
import { Mesh } from 'three';
import { color } from '@uiw/react-codemirror';
import { Button } from '@mui/material';

interface IContext {
  pressing: boolean;
  selected: string;
  setSelected: ((id: string) => void) | null;
  models: ModelProps[];
  canvas: HTMLCanvasElement | null;
  controls: any;
  initialRatio: number;
  scenes: Record<string, any>;
}

const ModelsDisplayerContext = createContext<IContext>({
  pressing: false,
  selected: '',
  setSelected: null,
  models: [],
  canvas: null,
  controls: null,
  initialRatio: 0.2,
  scenes: {},
});

function HighlightablePrimitive({ model, id, onClick, ...props }) {
  const ref = useRef<THREE.Mesh | null>(null);
  const { pressing, selected, models, canvas, controls, initialRatio } =
    useContext(ModelsDisplayerContext);
  const [hovered, setHovered] = useState(false);
  const scaleRef = useRef(1);
  const [isDragging, setIsDragging] = useState(false);
  const prevMousePos = useRef({ x: 0, y: 0 });
  const viewport = useThree((state) => state.viewport);
  const gapRef = useRef(10000);
  const positionAlphaRef = useRef(0.1);

  const isSelected = selected === id;
  const [idx, selectedIdx] = useMemo(() => {
    return [
      models.findIndex((model) => model.id === id),
      models.findIndex((model) => model.id === selected),
    ];
  }, [models, id, selected]);

  useEffect(() => {
    if (hovered) {
      scaleRef.current = 1.5;
      if (isSelected) {
        scaleRef.current = 2;
      }
    } else if (!pressing) {
      scaleRef.current = 1;
      if (isSelected) {
        scaleRef.current = 1.3;
      }
    }
  }, [hovered, pressing, isSelected]);

  useEffect(() => {
    if (!controls) {
      return;
    }
    const ctl = new AbortController();
    let recoverTimer: any;
    controls.addEventListener(
      'change',
      (e) => {
        clearTimeout(recoverTimer);
        positionAlphaRef.current = 1;
        gapRef.current = Math.max(viewport.getCurrentViewport().width, 1000);
        recoverTimer = setTimeout(() => {
          positionAlphaRef.current = 0.1;
        }, 50);
      },
      { signal: ctl.signal },
    );

    return () => {
      ctl.abort();
    };
  }, [controls]);

  // useEffect(() => {
  //   gapRef.current = Math.max(viewport.width, 1000);
  // }, [viewport]);

  useCursor(hovered);

  useEffect(() => {
    if (!pressing) {
    }
  }, [pressing]);

  useEffect(() => {
    if (!ref.current) {
      return;
    }
    const scale = scaleRef.current;
    ref.current.scale.set(scale, scale, scale);
    ref.current.position.set((idx - selectedIdx) * gapRef.current, 0, 0);
  }, []);

  useFrame(() => {
    if (!ref.current) {
      return;
    }

    // ref.current.position.lerp(
    //   { x: (idx - selectedIdx) * gapRef.current, y: 0, z: 0 },
    //   positionAlphaRef.current,
    // );
  });

  const deferedModel = useDeferredValue(model);

  const onPointerUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  const onPointerDown = useCallback(
    (e) => {
      // if (!isSelected) {
      //   return;
      // }
      e.stopPropagation();
      setIsDragging(true);
      prevMousePos.current = { x: e.clientX, y: e.clientY };
    },
    [isSelected],
  );

  useEffect(() => {
    const ctl = new AbortController();
    canvas?.addEventListener(
      'mousemove',
      (e) => {
        if (!isDragging || !ref.current) return;

        const deltaX = e.clientX - prevMousePos.current.x;
        const deltaY = e.clientY - prevMousePos.current.y;

        // 旋转逻辑
        ref.current.rotation.y += deltaX * 0.01;
        ref.current.rotation.x += deltaY * 0.01;

        prevMousePos.current = { x: e.clientX, y: e.clientY };
      },
      { signal: ctl.signal },
    );

    canvas?.addEventListener(
      'mouseup',
      (e) => {
        setIsDragging(false);
      },
      { signal: ctl.signal },
    );

    return () => {
      ctl.abort();
    };
  }, [isDragging]);

  return (
    <primitive
      ref={ref}
      object={deferedModel}
      onClick={onClick}
      key={id}
      onPointerUp={onPointerUp}
      onPointerDown={onPointerDown}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      {...props}
    />
  );
}

interface ModelProps {
  url: string;
  id: string;
}

const Model = ({ url, id, onClick = null }) => {
  const { scene } = useGLTF(url) as any;
  const clonedScene = useMemo(() => scene.clone(), [scene]);
  const { scenes } = useContext(ModelsDisplayerContext);

  useEffect(() => {
    scenes[id] = [scene, clonedScene];
    return () => {
      delete scenes[id];
    };
  }, [id]);

  return (
    <HighlightablePrimitive model={clonedScene} id={id} onClick={onClick} />
  );
};

const Controller = (props) => {
  const {} = props;

  const { controls, setSelected, selected, models, scenes } = useContext(
    ModelsDisplayerContext,
  );

  const rafRef = useRef<any>(0);

  const { camera, viewport, size, get, gl } = useThree(
    useShallow((state) => ({
      camera: state.camera,
      viewport: state.viewport,
      size: state.size,
      get: state.get,
      gl: state.gl,
    })),
  );

  const leftPositionRef = useRef([
    camera.position.x - viewport.width / 5,
    0,
    500,
  ]);

  const rightPositionRef = useRef([
    camera.position.x + viewport.width / 5,
    0,
    500,
  ]);

  const leftArrowRef = useRef<Mesh>(null);
  const rightArrowRef = useRef<Mesh>(null);

  useEffect(() => {
    if (!controls) {
      return;
    }
    const ctl = new AbortController();
    const adjustController = () => {
      leftArrowRef.current?.position.set(
        camera.position.x - get().size.width / 1.2,
        0,
        camera.position.z - 500,
      );
      rightArrowRef.current?.position.set(
        camera.position.x + get().size.width / 1.2,
        0,
        camera.position.z - 500,
      );
    };
    controls.addEventListener(
      'change',
      () => {
        adjustController();
      },
      {
        signal: ctl.signal,
      },
    );

    const resizeObserver = new ResizeObserver((entries) => {
      if (entries.find((entry) => entry.target === gl.domElement)) {
        adjustController();
      }
    });

    resizeObserver.observe(gl.domElement);

    return () => {
      ctl.abort();
      resizeObserver.disconnect();
    };
  }, [controls, gl]);

  useEffect(() => {
    cancelAnimationFrame(rafRef.current);
    const scene = scenes[selected][0];
    const box = new THREE.Box3().setFromObject(scene);
    const size = new THREE.Vector3();
    box.getSize(size);
    const currentIdx = models.findIndex((model) => model.id === selected);
    const nextCameraX = currentIdx * 10000;
    function resize() {
      if (
        camera.position.z.toFixed(0) === (size.x * 2).toFixed(0) &&
        camera.position.x.toFixed(0) === nextCameraX.toFixed(0)
      ) {
        // if (controls) {
        //   controls.target = new THREE.Vector3(
        //     nextCameraX,
        //     camera.position.y,
        //     0,
        //   );
        // }
        return;
      }
      camera.position.lerp(
        { x: nextCameraX, y: camera.position.y, z: size.x * 2 },
        0.15,
      );
      if (controls) {
        controls.target = new THREE.Vector3(
          camera.position.x,
          camera.position.y,
          0,
        );
      }
      rafRef.current = requestAnimationFrame(resize);
    }
    setTimeout(() => {
      resize();
    });
  }, [selected, scenes, models, camera, controls]);

  const onSwitch = useCallback(
    (direction: 'forward' | 'backward') => {
      const currentIdx = models.findIndex((model) => model.id === selected);
      let nextIdx = currentIdx;
      if (direction === 'forward') {
        if (selected === models[models.length - 1].id) {
          return;
        }
        nextIdx = currentIdx + 1;
      }
      if (direction === 'backward') {
        if (selected === models[0].id) {
          return;
        }
        nextIdx = currentIdx - 1;
      }
      setSelected?.(models[nextIdx].id);
    },
    [selected, setSelected, models, camera],
  );

  return (
    <group>
      <Cone
        ref={leftArrowRef}
        args={[30, 50, 4]} // [底部半径, 高度, 分段数]
        position={leftPositionRef.current}
        rotation={[Math.PI / 2, 0, 0]}
        onPointerOver={() => {
          gl.domElement.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          gl.domElement.style.cursor = 'default';
        }}
        onClick={() => onSwitch('backward')}
      >
        <meshStandardMaterial color={'red'} />
      </Cone>
      <Cone
        ref={rightArrowRef}
        args={[30, 50, 4]} // [底部半径, 高度, 分段数]
        position={rightPositionRef.current}
        rotation={[Math.PI / 2, 0, 0]}
        onPointerOver={() => {
          gl.domElement.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          gl.domElement.style.cursor = 'default';
        }}
        onClick={() => onSwitch('forward')}
      >
        <meshStandardMaterial color={'red'} />
      </Cone>
    </group>
  );
};

interface IProps {
  models: ModelProps[];
}

const ModelDisplayers: FC<IProps> = (props) => {
  const { models = [] } = props;
  const [pressing, setPressing] = useState(false);
  const [selected, setSelected] = useState(models[0]?.id || '');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [controls, setControls] = useState<any>(null);
  const scenesRef = useRef<any>({});

  useEffect(() => {
    setSelected(models[0]?.id || '');
  }, [models]);

  return (
    <ModelsDisplayerContext.Provider
      value={{
        pressing,
        selected,
        setSelected,
        models,
        canvas: canvasRef.current,
        controls: controls,
        initialRatio: 0.5,
        scenes: scenesRef.current,
      }}
    >
      <Suspense fallback={<AdvancedLoading />}>
        <ErrorBoundary>
          <Canvas
            ref={canvasRef}
            onPointerDown={() => setPressing(true)}
            onPointerUp={() => setPressing(false)}
            camera={{
              position: [0, 0, 1000],
              fov: 100,
              near: 0.1,
              far: 10000,
            }}
          >
            <OrbitControls
              makeDefault
              enableRotate={false}
              onUpdate={(e) => {
                setControls(e);
              }}
            />
            <ambientLight intensity={5} />
            <spotLight position={[10, 10, 10]} angle={0.15} penumbra={2} />
            <pointLight position={[-10, -10, -10]} />
            <group>
              {models.map((model) => (
                <Model
                  url={model.url}
                  key={model.id + '-' + model.url}
                  id={model.id}
                  // onClick={() => setSelected(model.id)}
                />
              ))}
            </group>
            <Controller />
          </Canvas>
        </ErrorBoundary>
      </Suspense>
    </ModelsDisplayerContext.Provider>
  );
};

export default ModelDisplayers;
