import React, { useRef, useState } from 'react';
import { PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Colors, Fonts } from '@/constants/theme';

export function SignaturePad({
  onChangeSvgPayload,
}: {
  onChangeSvgPayload: (base64Payload: string) => void;
}) {
  const [paths, setPaths] = useState<string[]>([]);
  const currentPath = useRef<string>('');

  const encodeSignature = (allPaths: string[]) => {
    const svgXml = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="140" viewBox="0 0 320 140"><rect width="100%" height="100%" fill="#ffffff"/>${allPaths
      .map((d) => `<path d="${d}" stroke="#0B1E3B" stroke-width="2.5" fill="none" stroke-linecap="round"/>`)
      .join('')}</svg>`;
    const encoded = typeof btoa === 'function' ? btoa(svgXml) : svgXml;
    onChangeSvgPayload(`data:image/svg+xml;base64,${encoded}`);
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (evt) => {
        const { locationX, locationY } = evt.nativeEvent;
        currentPath.current = `M${locationX.toFixed(1)},${locationY.toFixed(1)}`;
        setPaths((prev) => [...prev, currentPath.current]);
      },
      onPanResponderMove: (evt) => {
        const { locationX, locationY } = evt.nativeEvent;
        currentPath.current += ` L${locationX.toFixed(1)},${locationY.toFixed(1)}`;
        setPaths((prev) => {
          const next = [...prev.slice(0, -1), currentPath.current];
          return next;
        });
      },
      onPanResponderRelease: () => {
        setPaths((prev) => {
          encodeSignature(prev);
          return prev;
        });
      },
    })
  ).current;

  return (
    <View>
      <View style={styles.header}>
        <Text style={styles.label}>Receiver Digital Signature</Text>
        <Pressable
          onPress={() => {
            setPaths([]);
            onChangeSvgPayload('');
          }}
        >
          <Text style={styles.clear}>Clear</Text>
        </Pressable>
      </View>
      <View style={styles.pad} {...panResponder.panHandlers}>
        <Svg width="100%" height={140}>
          {paths.map((d, idx) => (
            <Path key={idx} d={d} stroke={Colors.navy900} strokeWidth={2.5} fill="none" strokeLinecap="round" />
          ))}
        </Svg>
        {paths.length === 0 ? (
          <Text style={styles.placeholder}>Sign inside this box with finger</Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  label: { fontFamily: Fonts.semibold, fontSize: 13, color: Colors.charcoal700 },
  clear: { fontFamily: Fonts.semibold, fontSize: 13, color: Colors.orange600 },
  pad: {
    height: 140,
    backgroundColor: Colors.white,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: Colors.borderStrong,
    borderRadius: 12,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  placeholder: {
    position: 'absolute',
    alignSelf: 'center',
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: Colors.charcoal400,
  },
});
