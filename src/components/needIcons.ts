import type { NeedKey } from '../features/needs/needs';
import type { IconName } from './Icon';

export const NEED_ICONS: Record<NeedKey, IconName> = {
  hunger: 'silverware-fork-knife',
  energy: 'lightning-bolt',
  fun: 'gamepad-variant',
  social: 'account-group',
  hygiene: 'shower-head',
  bladder: 'toilet',
  comfort: 'sofa',
  environment: 'home-heart',
};

/** Each need has its own badge colour, so the list is easy to scan. (The meter colour shows the level.) */
export const NEED_COLORS: Record<NeedKey, string> = {
  hunger: '#FF8A3D',
  energy: '#F2B100',
  fun: '#EE5A9E',
  social: '#2F9FF2',
  hygiene: '#1FBFC4',
  bladder: '#7B84F0',
  comfort: '#A46AE0',
  environment: '#35BE6A',
};
