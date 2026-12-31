import { memo, useEffect, useState } from 'react';
import { Image as KonvaImage, Rect } from 'react-konva';
import type { BoardImageElement } from '../../core/model';
import { getAssetUrl } from '../../core/persistence/assets';
import { isFullCrop } from './cropGeometry';

export interface ImageNodeProps {
  element: BoardImageElement;
}

export const ImageNode = memo(function ImageNode({ element }: ImageNodeProps) {
  const [imageEl, setImageEl] = useState<HTMLImageElement | null>(null);

  useEffect(() => {
    let active = true;
    void getAssetUrl(element.assetId).then((url) => {
      if (!active || !url) return;
      const img = new window.Image();
      img.onload = () => {
        if (active) setImageEl(img);
      };
      img.src = url;
    });
    return () => {
      active = false;
    };
  }, [element.assetId]);

  if (!imageEl) {
    return (
      <Rect
        x={element.x}
        y={element.y}
        rotation={element.rotation}
        scaleX={element.scaleX}
        scaleY={element.scaleY}
        width={element.width}
        height={element.height}
        fill="#E5E7EB"
        listening={false}
      />
    );
  }

  const cropAttr =
    element.crop && !isFullCrop(element.crop)
      ? {
          x: imageEl.naturalWidth * element.crop.x,
          y: imageEl.naturalHeight * element.crop.y,
          width: imageEl.naturalWidth * element.crop.width,
          height: imageEl.naturalHeight * element.crop.height,
        }
      : undefined;

  return (
    <KonvaImage
      image={imageEl}
      crop={cropAttr}
      x={element.x}
      y={element.y}
      rotation={element.rotation}
      scaleX={element.scaleX}
      scaleY={element.scaleY}
      width={element.width}
      height={element.height}
      opacity={element.opacity}
      listening={false}
    />
  );
});
