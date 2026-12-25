import React from 'react';
import { Image, ImageStyle, StyleProp } from 'react-native';

export type BrandType = 'whatsapp' | 'gmail';

export interface BrandIconProps {
  brand: BrandType;
  size?: number;
  style?: StyleProp<ImageStyle>;
}

const BRAND_SOURCES: Record<BrandType, number> = {
  whatsapp: require('../assets/whatsapp-logo.png'),
  gmail: require('../assets/gmail-logo.png'),
};

/** Authentic WhatsApp and Gmail brand logo icons. */
export function BrandIcon({ brand, size = 18, style }: BrandIconProps) {
  return (
    <Image
      source={BRAND_SOURCES[brand]}
      style={[{ width: size, height: size, borderRadius: size * 0.22 }, style]}
      resizeMode="contain"
    />
  );
}
