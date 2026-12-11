import React, { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import QRCode from 'qrcode';

interface QrMatrixProps {
  value: string;
  size?: number;
  color?: string;
  backgroundColor?: string;
}

export default function QrMatrix({
  value,
  size = 132,
  color = '#0F172A',
  backgroundColor = '#FFFFFF',
}: QrMatrixProps) {
  const { modules, count } = useMemo(() => {
    try {
      const qr = QRCode.create(value || 'AeroTwin', { errorCorrectionLevel: 'M' });
      const sizeCount = qr.modules.size;
      const data = qr.modules.data;
      const cells: Array<{ x: number; y: number }> = [];
      for (let r = 0; r < sizeCount; r++) {
        for (let c = 0; c < sizeCount; c++) {
          if (data[r * sizeCount + c]) {
            cells.push({ x: c, y: r });
          }
        }
      }
      return { modules: cells, count: sizeCount };
    } catch {
      return { modules: [], count: 21 };
    }
  }, [value]);

  const cellSize = size / count;

  return (
    <View style={{ width: size, height: size, backgroundColor, padding: 6, borderRadius: 10 }}>
      <Svg width={size - 12} height={size - 12} viewBox={`0 0 ${size} ${size}`}>
        <Rect x={0} y={0} width={size} height={size} fill={backgroundColor} />
        {modules.map((m, idx) => (
          <Rect
            key={idx}
            x={m.x * cellSize}
            y={m.y * cellSize}
            width={cellSize + 0.2}
            height={cellSize + 0.2}
            fill={color}
          />
        ))}
      </Svg>
    </View>
  );
}
