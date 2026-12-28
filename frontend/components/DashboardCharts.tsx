import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';

export interface SparklineProps {
  color: string;
  active: boolean;
}

/** Lightweight visual sparkline curve; stays flat baseline when count/value is 0. */
export function SparklineGraphic({ color, active }: SparklineProps) {
  const heights = active ? [5, 11, 8, 17, 13, 24] : [3, 3, 3, 3, 3, 3];
  return (
    <View style={styles.sparkRow}>
      {heights.map((h, index) => (
        <View
          key={index}
          style={[
            styles.sparkBar,
            {
              height: h,
              backgroundColor: color,
              opacity: active ? 0.35 + index * 0.12 : 0.25,
            },
          ]}
        />
      ))}
    </View>
  );
}

export interface PaymentDonutProps {
  total: number;
  upiTotal: number;
  cashTotal: number;
  size?: number;
}

/**
 * Pure RN circular donut ring splitting UPI (green/lime) vs Cash (amber).
 * Displays a clean neutral ring with ₹0 when no payments exist yet.
 */
export function PaymentDonutChart({
  total,
  upiTotal,
  cashTotal,
  size = 112,
}: PaymentDonutProps) {
  const thickness = 16;
  const sum = upiTotal + cashTotal;
  const upiRatio = sum > 0 ? Math.min(1, Math.max(0, upiTotal / sum)) : 0;
  const upiDeg = Math.round(upiRatio * 360);

  const halfSize = size / 2;
  const innerSize = size - thickness * 2;

  const rightDeg = Math.min(180, upiDeg);
  const leftDeg = Math.max(0, upiDeg - 180);

  const baseRingColor = sum > 0 ? colors.warning : '#252A34';

  return (
    <View
      style={[
        styles.donutWrap,
        { width: size, height: size, borderRadius: halfSize },
      ]}
    >
      {/* Base ring (Cash amber when active, neutral border when 0) */}
      <View
        style={[
          styles.fullCircle,
          {
            width: size,
            height: size,
            borderRadius: halfSize,
            backgroundColor: baseRingColor,
          },
        ]}
      />

      {/* Right-half UPI arc (0..180 deg) */}
      {upiDeg > 0 ? (
        <View
          style={[
            styles.halfMask,
            {
              left: halfSize,
              width: halfSize,
              height: size,
            },
          ]}
        >
          <View
            style={[
              styles.halfCircleRight,
              {
                left: -halfSize,
                width: size,
                height: size,
                borderRadius: halfSize,
                transform: [{ rotate: `${rightDeg - 180}deg` }],
              },
            ]}
          >
            <View
              style={[
                styles.halfFill,
                {
                  left: halfSize,
                  width: halfSize,
                  height: size,
                  backgroundColor: '#5BE019',
                },
              ]}
            />
          </View>
        </View>
      ) : null}

      {/* Left-half UPI arc (180..360 deg) */}
      {leftDeg > 0 ? (
        <View
          style={[
            styles.halfMask,
            {
              left: 0,
              width: halfSize,
              height: size,
            },
          ]}
        >
          <View
            style={[
              styles.halfCircleRight,
              {
                left: 0,
                width: size,
                height: size,
                borderRadius: halfSize,
                transform: [{ rotate: `${leftDeg}deg` }],
              },
            ]}
          >
            <View
              style={[
                styles.halfFill,
                {
                  left: halfSize,
                  width: halfSize,
                  height: size,
                  backgroundColor: '#5BE019',
                },
              ]}
            />
          </View>
        </View>
      ) : null}

      {/* Inner cutout */}
      <View
        style={[
          styles.innerCutout,
          {
            width: innerSize,
            height: innerSize,
            borderRadius: innerSize / 2,
          },
        ]}
      >
        <Text style={styles.donutTotal} numberOfLines={1} adjustsFontSizeToFit>
          ₹{total.toLocaleString('en-IN')}
        </Text>
        <Text style={styles.donutSub}>Total</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sparkRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 3,
    height: 26,
  },
  sparkBar: {
    width: 4,
    borderRadius: 2,
  },
  donutWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  fullCircle: {
    position: 'absolute',
  },
  halfMask: {
    position: 'absolute',
    top: 0,
    overflow: 'hidden',
  },
  halfCircleRight: {
    position: 'absolute',
    top: 0,
    overflow: 'hidden',
  },
  halfFill: {
    position: 'absolute',
    top: 0,
  },
  innerCutout: {
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
    zIndex: 4,
  },
  donutTotal: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  donutSub: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '600',
  },
});
