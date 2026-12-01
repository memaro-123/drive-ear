import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { colors } from '../theme';
import { inputLevel } from '../services/InputLevel';

const BAR_COUNT = 28;
const SAMPLE_MS = 70;

type Props = {
  active: boolean;
};

/**
 * Scrolling input meter. Bars are fed by the real microphone level, so they
 * spike while the user speaks and settle when the cab is quiet.
 */
export const InputWaveform: React.FC<Props> = ({ active }) => {
  const [bars, setBars] = useState<number[]>(() => new Array(BAR_COUNT).fill(0));
  const latest = useRef(0);

  useEffect(() => {
    if (!active) {
      latest.current = 0;
      setBars(new Array(BAR_COUNT).fill(0));
      return;
    }

    latest.current = inputLevel.get();
    const unsubscribe = inputLevel.subscribe((level) => {
      latest.current = level;
    });

    const timer = setInterval(() => {
      setBars((previous) => {
        const next = previous.slice(1);
        next.push(latest.current);
        return next;
      });
    }, SAMPLE_MS);

    return () => {
      clearInterval(timer);
      unsubscribe();
    };
  }, [active]);

  return (
    <View
      style={styles.waveform}
      accessibilityRole="image"
      accessibilityLabel={active ? 'Microphone input level' : 'Microphone off'}
    >
      {bars.map((value, index) => (
        <View
          key={index}
          style={[
            styles.bar,
            {
              height: 3 + Math.round(value * 28),
              opacity: active ? 0.35 + (index / BAR_COUNT) * 0.65 : 0.18
            }
          ]}
        />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  waveform: {
    flex: 1,
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3
  },
  bar: {
    flex: 1,
    maxWidth: 5,
    borderRadius: 2,
    backgroundColor: colors.accent
  }
});
