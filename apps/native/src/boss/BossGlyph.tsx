import { useId } from 'react';
import Svg, { Ellipse, G, Mask, Path, Rect } from 'react-native-svg';
import { COMET_HOUND_BODY, COMET_HOUND_EYES, COMET_HOUND_VIEWBOX } from '@moonshot/core/boss/art/cometHound';
import {
  ECLIPSE_MAW_ARCS,
  ECLIPSE_MAW_BACK,
  ECLIPSE_MAW_FACE,
  ECLIPSE_MAW_GAP,
  ECLIPSE_MAW_HEAD,
  ECLIPSE_MAW_RING,
  ECLIPSE_MAW_RING_TILT,
  ECLIPSE_MAW_TEETH,
  ECLIPSE_MAW_VIEWBOX,
} from '@moonshot/core/boss/art/eclipseMaw';
import { CRESCENT_TYRANT_PATH, CRESCENT_TYRANT_VIEWBOX } from '@moonshot/core/boss/art/crescentTyrant';
import { STORM_WYRM_BOLT, STORM_WYRM_FACE, STORM_WYRM_HEAD, STORM_WYRM_MIRROR, STORM_WYRM_SIDE, STORM_WYRM_WHISKER } from '@moonshot/core/boss/art/stormWyrm';
import { RADIANT_GOLEM_BODY, RADIANT_GOLEM_CUTS } from '@moonshot/core/boss/art/radiantGolem';
import { useTheme } from '../ui/theme';

/** Indexes in BOSS_NAMES of the bosses with their own drawing. */
const STORM_WYRM = 1;
const COMET_HOUND = 2;
const ECLIPSE_MAW = 3;
const RADIANT_GOLEM = 4;
const CRESCENT_TYRANT = 5;

/**
 * A boss, in the color of the rank it guards, drawn as the web's BossGlyph from the same shared path data. The Storm
 * Wyrm, the Comet Hound, the Eclipse Maw, the Radiant Golem and the Crescent Tyrant have their own drawings; every
 * other boss is still the crescent with two eyes.
 */
export function BossGlyph({ k, fill, size = 44, faded = false, solid = false }: { k: number; fill: string; size?: number; faded?: boolean; solid?: boolean }) {
  const t = useTheme();
  // `faded`: felled, or still ahead, it's eyeless; faded it's also see-through, unless `solid` (a boss still ahead,
  // on the Bosses page).
  const style = faded && !solid ? { opacity: 0.45 } : undefined;
  const maskId = 'boss' + useId().replace(/[^\w-]/g, '');
  if (k === STORM_WYRM) {
    const side = (
      <>
        <Path d={STORM_WYRM_SIDE} fill={fill} />
        <Path d={STORM_WYRM_WHISKER} fill="none" stroke={fill} strokeWidth={4} strokeLinecap="round" />
      </>
    );
    return (
      <Svg style={style} width={size} height={size} viewBox="0 0 220 220">
        {faded ? null : (
          <Mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="220" height="220">
            <Rect width="220" height="220" fill="#fff" />
            <G fill="#000">
              <Path d={STORM_WYRM_FACE} />
              <Path d={STORM_WYRM_FACE} transform={STORM_WYRM_MIRROR} />
              <Path d={STORM_WYRM_BOLT} />
            </G>
          </Mask>
        )}
        <G mask={faded ? undefined : `url(#${maskId})`}>
          <Path d={STORM_WYRM_HEAD} fill={fill} />
          {side}
          <G transform={STORM_WYRM_MIRROR}>{side}</G>
        </G>
      </Svg>
    );
  }
  if (k === COMET_HOUND) {
    return (
      <Svg style={style} width={size} height={size} viewBox={COMET_HOUND_VIEWBOX}>
        {COMET_HOUND_BODY.map(([d, x, y], i) => (
          <Path key={i} d={d} transform={`translate(${x},${y})`} fill={fill} />
        ))}
        {faded
          ? null
          : COMET_HOUND_EYES.map(([d, x, y], i) => <Path key={'e' + i} d={d} transform={`translate(${x},${y})`} fill={t.colors.surface} />)}
      </Svg>
    );
  }
  if (k === ECLIPSE_MAW) {
    const gap = { fill: '#000', stroke: '#000', strokeWidth: ECLIPSE_MAW_GAP };
    return (
      <Svg style={style} width={size} height={size} viewBox={ECLIPSE_MAW_VIEWBOX}>
        <Mask id={maskId + 'r'} maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024">
          <Rect width="1024" height="1024" fill="#fff" />
          <Path d={ECLIPSE_MAW_HEAD} {...gap} />
          <Path d={ECLIPSE_MAW_RING} fillRule="evenodd" transform={ECLIPSE_MAW_RING_TILT} {...gap} />
        </Mask>
        <Mask id={maskId + 'f'} maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024">
          <Rect width="1024" height="1024" fill="#fff" />
          <Path d={ECLIPSE_MAW_HEAD} {...gap} />
        </Mask>
        <G mask={`url(#${maskId}r)`} fill={fill}>
          {ECLIPSE_MAW_BACK.map((d, i) => (
            <Path key={i} d={d} />
          ))}
          {ECLIPSE_MAW_ARCS.map((d, i) => (
            <Path key={'a' + i} d={d} fillRule="evenodd" />
          ))}
        </G>
        <Path d={ECLIPSE_MAW_RING} fill={fill} fillRule="evenodd" transform={ECLIPSE_MAW_RING_TILT} mask={`url(#${maskId}f)`} />
        <Path d={faded ? ECLIPSE_MAW_HEAD : ECLIPSE_MAW_HEAD + ECLIPSE_MAW_FACE} fill={fill} fillRule="evenodd" />
        {faded ? null : <Path d={ECLIPSE_MAW_TEETH} fill={fill} />}
      </Svg>
    );
  }
  if (k === RADIANT_GOLEM) {
    return (
      <Svg style={style} width={size} height={size} viewBox="0 0 220 220">
        {faded ? null : (
          <Mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="220" height="220">
            <Rect width="220" height="220" fill="#fff" />
            <Path d={RADIANT_GOLEM_CUTS} fill="#000" />
          </Mask>
        )}
        <Path d={RADIANT_GOLEM_BODY} fill={fill} mask={faded ? undefined : `url(#${maskId})`} />
      </Svg>
    );
  }
  if (k === CRESCENT_TYRANT) {
    return (
      <Svg style={style} width={size} height={size} viewBox={CRESCENT_TYRANT_VIEWBOX}>
        <Path d={CRESCENT_TYRANT_PATH} fill={fill} fillRule="evenodd" />
      </Svg>
    );
  }
  return (
    <Svg style={style} width={size} height={size} viewBox="0 0 220 220">
      <Path d="M150 40 A78 78 0 1 0 150 180 A62 62 0 1 1 150 40 Z" fill={fill} />
      {faded ? null : (
        <>
          <Ellipse cx="80" cy="96" rx="9" ry="13" fill={t.colors.surface} />
          <Ellipse cx="80" cy="132" rx="9" ry="13" fill={t.colors.surface} />
        </>
      )}
    </Svg>
  );
}
