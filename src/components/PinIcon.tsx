import React from 'react';
import { PinShape } from '../shared/types';

interface PinIconProps {
  shape: PinShape;
  color: string;
  size?: number;
  label?: string;
  outlineOnly?: boolean;
}

export const PinIcon: React.FC<PinIconProps> = ({
  shape,
  color,
  size = 20,
  label,
  outlineOnly = false,
}) => {
  const fill = outlineOnly ? 'rgba(255,255,255,0.92)' : color;
  const stroke = outlineOnly ? color : '#FFFFFF';
  const strokeWidth = outlineOnly ? 2.4 : 1.8;

  const renderShape = () => {
    switch (shape) {
      case 'diamond':
        return <polygon points="12,2 22,12 12,22 2,12" fill={fill} stroke={stroke} strokeWidth={strokeWidth} />;
      case 'triangle':
        return <polygon points="12,2.5 21.5,20 2.5,20" fill={fill} stroke={stroke} strokeWidth={strokeWidth} />;
      case 'square':
        return <rect x="3.5" y="3.5" width="17" height="17" rx="3" fill={fill} stroke={stroke} strokeWidth={strokeWidth} />;
      case 'star':
        return (
          <polygon
            points="12,2 14.9,8.4 22,9.2 16.7,14 18.2,21 12,17.4 5.8,21 7.3,14 2,9.2 9.1,8.4"
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth}
          />
        );
      case 'hex':
        return (
          <polygon
            points="12,2 20.5,7 20.5,17 12,22 3.5,17 3.5,7"
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth}
          />
        );
      case 'shield':
        return (
          <path
            d="M12 2.5 L20 5.5 V12 C20 17 16.5 20.5 12 22 C7.5 20.5 4 17 4 12 V5.5 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth}
          />
        );
      case 'heart':
        return (
          <path
            d="M12 21 C12 21 3 15.2 3 8.8 C3 5.7 5.4 3.5 8.1 3.5 C9.9 3.5 11.3 4.5 12 5.9 C12.7 4.5 14.1 3.5 15.9 3.5 C18.6 3.5 21 5.7 21 8.8 C21 15.2 12 21 12 21 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth}
          />
        );
      case 'pentagon':
        return (
          <polygon
            points="12,2.2 21.5,9.2 17.8,20.5 6.2,20.5 2.5,9.2"
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth}
          />
        );
      case 'ring':
        return (
          <>
            <circle cx="12" cy="12" r="9" fill={fill} stroke={stroke} strokeWidth={strokeWidth} />
            <circle cx="12" cy="12" r="3.6" fill={outlineOnly ? color : '#FFFFFF'} />
          </>
        );
      case 'cross':
        return (
          <path
            d="M9 3 H15 V9 H21 V15 H15 V21 H9 V15 H3 V9 H9 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth}
          />
        );
      case 'drop':
        return (
          <path
            d="M12 2.5 C12 2.5 19.5 10.5 19.5 14.5 C19.5 18.6 16.1 21.5 12 21.5 C7.9 21.5 4.5 18.6 4.5 14.5 C4.5 10.5 12 2.5 12 2.5 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth}
          />
        );
      case 'circle':
      default:
        return <circle cx="12" cy="12" r="9.2" fill={fill} stroke={stroke} strokeWidth={strokeWidth} />;
    }
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      style={{ display: 'inline-block', verticalAlign: 'middle', flexShrink: 0 }}
    >
      {renderShape()}
      {label && shape !== 'ring' ? (
        <text
          x="12"
          y="15.2"
          textAnchor="middle"
          fontSize="9.5"
          fontWeight="800"
          fill={outlineOnly ? color : '#FFFFFF'}
          fontFamily="ui-sans-serif, system-ui, sans-serif"
        >
          {label.slice(0, 1).toUpperCase()}
        </text>
      ) : null}
    </svg>
  );
};
