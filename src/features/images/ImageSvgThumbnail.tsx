import { useEffect, useState } from 'react';
import type { BoardImageElement } from '../../core/model';
import { getAssetUrl, getCachedAssetUrl } from '../../core/persistence/assets';

export interface ImageSvgThumbnailProps {
  element: BoardImageElement;
}

export function ImageSvgThumbnail({ element }: ImageSvgThumbnailProps) {
  const [url, setUrl] = useState<string | null>(() => getCachedAssetUrl(element.assetId));

  useEffect(() => {
    let active = true;
    if (url) return;
    void getAssetUrl(element.assetId).then((resolved) => {
      if (active && resolved) setUrl(resolved);
    });
    return () => {
      active = false;
    };
  }, [element.assetId, url]);

  const transform = `translate(${element.x}, ${element.y}) rotate(${element.rotation}) scale(${element.scaleX}, ${element.scaleY})`;

  if (!url) {
    return (
      <rect
        transform={transform}
        x={0}
        y={0}
        width={element.width}
        height={element.height}
        fill="#E5E7EB"
        opacity={element.opacity}
      />
    );
  }

  return (
    <image
      transform={transform}
      href={url}
      x={0}
      y={0}
      width={element.width}
      height={element.height}
      opacity={element.opacity}
      preserveAspectRatio="none"
    />
  );
}
