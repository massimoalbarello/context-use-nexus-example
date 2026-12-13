import { useEffect, useRef } from 'react';
import { drawRings, drawSky } from '../lib/rings';
import type { Photo } from '../queries/photos';

export function Sky() {
  const sky = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const node = sky.current!;
    const observer = new ResizeObserver(() => drawSky(node));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return <canvas id="sky" ref={sky} />;
}

export function Rings({
  photos,
  library,
  open,
}: {
  photos: Photo[];
  library: Photo[];
  open?: (photo: Photo) => void;
}) {
  const disc = useRef<HTMLCanvasElement>(null);
  const points = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const canvas = disc.current!;
    const layer = points.current!;
    const draw = () =>
      drawRings({ disc: canvas, points: layer, photos, library, open: open ?? (() => {}) });
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    let active = true;
    void document.fonts.ready.then(() => {
      if (active) {
        draw();
      }
    });
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [photos, library, open]);
  return (
    <figure className="cosmos" aria-label="Gli Anelli" inert={!open}>
      <canvas id="disc" ref={disc} />
      <div id="points" ref={points} />
    </figure>
  );
}
