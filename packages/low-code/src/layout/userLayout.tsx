import { Avatar, Box, IconButton, Tabs, Typography } from '@mui/material';
import React, { createContext, useContext, useState } from 'react';
import { Location, useLocation, useNavigate, useOutlet } from 'react-router';
import Logo from '../assets/images/ilowent.svg';
import { useAppStore } from '../appStore';
import AvatarPopover from '../components/avatarPopover';
import { DarkMode, LightMode } from '@mui/icons-material';
import { useMemo } from 'react';
import { routes } from '../routes';
import { Tab } from '@mui/material';
import { useTransition, animated } from '@react-spring/web';
import { useEffect } from 'react';
import { useRef } from 'react';
import { forwardRef } from 'react';
import { useImperativeHandle } from 'react';
import { useElementInViewport } from '../utils/common';
import { CSSProperties } from 'react';

interface IContext {
  navStack: Location[];
}

const UserLayoutContext = createContext<IContext>({ navStack: [] });

export function getAvatarAlt(username: string) {
  if (!username || username.length === 0) return '';

  const firstChar = username.charAt(0);
  const isChinese = /[\u4e00-\u9fa5]/.test(firstChar);

  if (isChinese) {
    return firstChar; // 中文取第一个字符
  } else {
    return username.substring(0, 2); // 英文取前两个字符
  }
}

const AnimatedOutletInner = forwardRef((props, ref) => {
  const [element, setElement] = useState(null);

  useImperativeHandle(ref, () => ({
    setElement,
  }));

  return element;
});

const AnimatedOutlet = () => {
  const location = useLocation();
  const element = useOutlet();
  const navs = routes[0].children;
  const elementRef = useRef(element);
  const runningRef = useRef(false);
  const currentLocationRef = useRef(location);
  const innerRef = useRef<any>(null);
  const { navStack } = useContext(UserLayoutContext);
  elementRef.current = element;

  const lastLocation = navStack[navStack.length - 1];

  currentLocationRef.current = location;
  const lastLocationIdx = navs!.findIndex(
    (nav) => nav.path === lastLocation?.pathname.substring(1),
  );
  const nextLocationIdx = navs!.findIndex(
    (nav) => nav.path === location.pathname.substring(1),
  );

  const goRight = nextLocationIdx > lastLocationIdx;

  console.log(location.pathname, goRight);

  const transitions = useTransition(location.key, {
    from: {
      opacity: 0,
      transform: goRight ? 'translate3d(100%,0,0)' : 'translate3d(-100%, 0, 0)',
    },
    enter: {
      opacity: 1,
      transform: 'translate3d(0%,0,0)',
    },
    leave: {
      opacity: 0,
      transform: goRight ? 'translate3d(-50%,0,0)' : 'translate3d(50%, 0, 0)',
    },
    onPause(result, ctrl, item) {},
    onStart() {
      runningRef.current = true;
    },
    onDestroyed(item, key) {
      innerRef.current.setElement(elementRef.current);
    },
    onRest: (springs, ctrl, item) => {
      runningRef.current = false;
    },
    exitBeforeEnter: true,
  });

  useEffect(() => {
    innerRef.current.setElement(elementRef.current);
  }, []);

  const res = transitions((style, item) => {
    return (
      <animated.div style={style}>
        <AnimatedOutletInner ref={innerRef} />
      </animated.div>
    );
  });

  return res;
};

const UserLayoutFooter = () => {
  const [ref, isVisible] = useElementInViewport({});
  const isLoadRef = useRef(false);
  const [style, setStyle] = useState<CSSProperties>({});

  useEffect(() => {
    if (!isVisible) {
      return;
    }
    if (isLoadRef.current) {
      return;
    }
    isLoadRef.current = true;
    setStyle({
      opacity: 1,
      transform: 'translateY(0)',
    });
  }, [isVisible]);

  return (
    <Box
      display={'flex'}
      flexDirection={'column'}
      alignItems={'center'}
      height={50}
      // bgcolor={'var(--container-bg-3)'}
      ref={ref}
      mt={1}
    >
      <Box pt={'10px'}>
        <a
          href="https://beian.miit.gov.cn"
          target="_blank"
          style={{ textDecoration: 'none' }}
        >
          <Typography
            sx={{
              opacity: 0,
              transform: 'translateY(300%)',
              willChange: 'opacity,transform',
              transition: 'opacity,transform 1s',
              ...style,
              '&:hover': {
                textDecoration: 'underline',
              },
            }}
            fontSize={12}
            color="textSecondary"
          >
            蜀ICP备2025140674号
          </Typography>
        </a>
      </Box>
    </Box>
  );
};

const UserLayout = (props) => {
  const [userMenuAnchor, setUserMenuAnchor] = useState<any>(null);
  const userInfo = useAppStore((state) => state.userInfo);
  const theme = useAppStore((state) => state.theme);
  const location = useLocation();
  const navigate = useNavigate();
  const navStackRef = useRef<Location[]>([]);

  const tabs = useMemo(() => {
    const rootRoute = routes[0];
    const navs = rootRoute.children?.map((route) => {
      return (
        <Tab
          key={route.id}
          component="a"
          onClick={(e) => {
            e.preventDefault();
            if (location.pathname.substring(1) === route.path) {
              return;
            }
            navStackRef.current.push(location);
            if (navStackRef.current.length > 20) {
              navStackRef.current = navStackRef.current.slice(
                navStackRef.current.length - 20,
              );
            }
            navigate(route.path!);
          }}
          label={route.id}
          value={route.path || ''}
        />
      );
    });

    return (
      <Tabs value={location.pathname.substring(1)} role="navigation">
        {navs}
      </Tabs>
    );
  }, [location.pathname]);

  return (
    <UserLayoutContext.Provider value={{ navStack: navStackRef.current }}>
      <Box>
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            minHeight: '100vh',
            boxSizing: 'border-box',
          }}
        >
          <Box
            sx={{
              height: '52px',
              display: 'flex',
              alignItems: 'center',
              p: 2,
              pt: 0,
              pb: 0,
            }}
          >
            <Box sx={{ flex: 1, pl: 3 }}>
              <Logo fill="var(--text-logo-1)" height={30} />
            </Box>
            <Box>{tabs}</Box>
            <IconButton
              sx={{
                mr: 2,
              }}
              size="small"
              onClick={() => useAppStore.getState().toggleTheme()}
            >
              {theme === 'light' ? <DarkMode /> : <LightMode />}
            </IconButton>
            <Avatar
              onMouseEnter={(e) => setUserMenuAnchor(e.currentTarget)}
              src={userInfo.avatar}
              sx={{
                width: 28,
                height: 28,
                fontSize: 11,
                bgcolor: 'Highlight',
                fontWeight: 'bolder',
              }}
              children={
                userInfo.avatar ? null : getAvatarAlt(userInfo.username)
              }
            />
            <AvatarPopover
              anchorEl={userMenuAnchor}
              open={Boolean(userMenuAnchor)}
              onClose={() => setUserMenuAnchor(null)}
              anchorOrigin={{
                vertical: 'bottom',
                horizontal: 'center',
              }}
              sx={{
                transform: 'translateY(5px)',
              }}
              PaperProps={{
                onMouseLeave: () => setUserMenuAnchor(null), // 鼠标离开关闭
                sx: { pointerEvents: 'auto' }, // 恢复菜单内交互
              }}
            />
          </Box>
          <Box
            id="user-layout-content"
            sx={{
              position: 'relative',
              p: '1rem 3rem 0 3rem',
              flex: 1,
            }}
          >
            <AnimatedOutlet />
          </Box>
        </Box>
        <UserLayoutFooter />
      </Box>
    </UserLayoutContext.Provider>
  );
};

export default UserLayout;
