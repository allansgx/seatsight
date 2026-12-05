import { useEffect, useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import { colors } from '../../design/tokens';
import { useCinemaStore } from '../../store/useCinemaStore';
import { personLook } from '../../domain/occupancy';
import { body, heightScale, PERSON } from '../../domain/body';
import { createAvatarGeometry } from '../geometry';

/**
 * The rest of your group, seated next to you: the same faceted bust as your avatar in a softer,
 * non-glowing teal, so they read as "with you" without competing with you.
 */
export function GroupFriends() {
  const seats = useCinemaStore((s) => s.layout.seats);
  const group = useCinemaStore((s) => s.group);
  const selected = useCinemaStore((s) => s.selected);
  const seed = useCinemaStore((s) => s.cfg.occupancy.seed);
  const invalidate = useThree((s) => s.invalidate);
  const geometry = useMemo(createAvatarGeometry, []);
  const friends = group.filter((i) => i !== selected);

  useEffect(() => invalidate(), [group, selected, invalidate]);

  return (
    <group>
      {friends.map((i) => {
        const s = seats[i];
        // Friends vary in height like everyone else in the room.
        const scale = heightScale(PERSON.refHeightCm * personLook(i, seed).height);
        return (
          <group key={i} position={[s.x, s.floorY, s.z]} rotation={[0, s.yaw, 0]}>
            <mesh
              geometry={geometry}
              scale={scale}
              position-y={body.seatHeight * (1 - scale)}
              position-z={PERSON.backZ * (1 - scale)}
              raycast={() => null}
            >
              <meshStandardMaterial
                vertexColors
                color={colors.accentSoft}
                emissive={colors.accentSoft}
                emissiveIntensity={0.12}
                roughness={0.7}
                flatShading
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}
