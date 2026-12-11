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
