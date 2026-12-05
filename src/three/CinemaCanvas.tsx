import { useEffect, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { colors, render } from '../design/tokens';
import { useReducedMotion, useMediaQuery } from '../hooks/useReducedMotion';
import { Room } from './room/Room';
import { Sconces } from './room/Sconces';
import { WallFabric } from './room/WallFabric';
import { Screen } from './room/Screen';
import { Curtains } from './room/Curtains';
import { ProjectorBeam } from './room/ProjectorBeam';
import { Lighting } from './Lighting';
import { Seats } from './room/Seats';
import { Audience } from './people/Audience';
import { UserAvatar } from './people/UserAvatar';
import { GroupFriends } from './people/GroupFriends';
import { TallPerson } from './people/TallPerson';
import { CameraRig } from './camera/CameraRig';
import { AdaptiveResolution } from './AdaptiveResolution';
import { Exits } from './room/Exits';
import { ExitPath } from './room/ExitPath';
import { Speakers } from './room/Speakers';
import { Intro } from './Intro';

/**
 * frameloop="demand": we only render when something changes. The film on the screen is
 * the one thing that moves on its own, so it gets a light 30 fps heartbeat (paused when the
 * tab is hidden or the user prefers reduced motion).
 */
function ScreenHeartbeat() {
  const invalidate = useThree((s) => s.invalidate);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) return;
    let id = 0;
    const start = () => {
      stop();
      if (!document.hidden) id = window.setInterval(() => invalidate(), 1000 / render.screenFps);
    };
    const stop = () => window.clearInterval(id);
    start();
    document.addEventListener('visibilitychange', start);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', start);
    };
  }, [invalidate, reduced]);
  return null;
}

export function CinemaCanvas() {
  const mobile = useMediaQuery('(max-width: 820px), (pointer: coarse)');
  const maxDpr = mobile ? render.maxDpr.mobile : render.maxDpr.desktop;
  // AdaptiveResolution owns the pixel ratio; it lives up here so re-renders of the Canvas keep it.
  const [dpr, setDpr] = useState(() => Math.min(window.devicePixelRatio || 1, maxDpr));

  return (
    <Canvas
      frameloop="demand"
      dpr={dpr}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      camera={{ fov: 60, near: 0.05, far: 80, position: [0, 3, 12] }}
      onCreated={({ gl, scene, camera }) => {
        // Dev-only handle for perf checks (draw calls, triangles); stripped from production builds.
        if (import.meta.env.DEV) Object.assign(window, { __seatsight: { gl, scene, camera } });
        // Neutral keeps the flat, illustrated colours true (ACES would shift the reds to orange).
        gl.toneMapping = THREE.NeutralToneMapping;
        gl.toneMappingExposure = render.exposure;
        scene.background = new THREE.Color(colors.room.fog);
      }}
    >
      <ScreenHeartbeat />
      <Intro />
      <AdaptiveResolution maxDpr={maxDpr} onDpr={setDpr} />
      <Lighting />
      <Room />
      <WallFabric />
      <Sconces />
      <Exits />
      <ExitPath />
      <Speakers />
      <Screen />
      <Curtains />
      <Seats />
      <Audience />
      <TallPerson />
      <UserAvatar />
      <GroupFriends />
      <ProjectorBeam />
      <CameraRig />
    </Canvas>
  );
}
