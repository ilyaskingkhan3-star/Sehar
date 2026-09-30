import React from 'react';
import { ActiveView } from '../types';
import { GestureNav, GestureNavProps } from './GestureNav';

export interface BottomNavProps extends GestureNavProps {}

/**
 * Replaced the legacy button-based bottom navigation with the fluid
 * Mobile Gesture Navigation Dock (Home, Chat, Voice, Settings)
 */
export const BottomNav: React.FC<BottomNavProps> = (props) => {
  return <GestureNav {...props} />;
};

export default BottomNav;
