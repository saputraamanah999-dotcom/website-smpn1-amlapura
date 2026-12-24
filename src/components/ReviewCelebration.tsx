import { useEffect, useRef, useState } from 'react';

/**
 * Selebrasi three.js saat ulasan berhasil dikirim: ledakan partikel bintang
 * 3D (kuning-emas) yang melayang lalu memudar. three.js dimuat dinamis
 * (hanya saat komponen ini tampil) sehingga bundle utama tetap ringan.
 */
export default function ReviewCelebration({ onDone }: { onDone?: () => void }) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let disposed = false;
    let cleanup: (() => void) | null = null;

    (async () => {
      try {
        const THREE = await import('three');
        if (disposed || !hostRef.current) return;
        const host = hostRef.current;
        const width = host.clientWidth || 320;
        const height = host.clientHeight || 240;

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 100);
        camera.position.z = 7;

        const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
        renderer.setSize(width, height);
        renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
        host.appendChild(renderer.domElement);

        // Bentuk bintang 2D dipakai sebagai geometri partikel
        const starShape = new THREE.Shape();
        for (let i = 0; i < 10; i += 1) {
          const ang = -Math.PI / 2 + (i * Math.PI) / 5;
          const r = i % 2 === 0 ? 0.34 : 0.16;
          const x = Math.cos(ang) * r;
          const y = Math.sin(ang) * r;
          if (i === 0) starShape.moveTo(x, y);
          else starShape.lineTo(x, y);
        }
        starShape.closePath();
        const geo = new THREE.ShapeGeometry(starShape);

        const COUNT = 90;
        const materials = [
          new THREE.MeshBasicMaterial({ color: 0xe8b923, side: THREE.DoubleSide, transparent: true }),
          new THREE.MeshBasicMaterial({ color: 0xffd96b, side: THREE.DoubleSide, transparent: true }),
          new THREE.MeshBasicMaterial({ color: 0x3ba7e0, side: THREE.DoubleSide, transparent: true }),
        ];
        const stars: { mesh: import('three').Mesh; v: import('three').Vector3; spin: number }[] = [];
        for (let i = 0; i < COUNT; i += 1) {
          const mesh = new THREE.Mesh(geo, materials[i % materials.length]);
          mesh.position.set(0, 0.6, 0);
          const ang = Math.random() * Math.PI * 2;
          const speed = 2.2 + Math.random() * 3.4;
          stars.push({
            mesh,
            v: new THREE.Vector3(Math.cos(ang) * speed, Math.sin(ang) * speed + 2.4, (Math.random() - 0.5) * 1.6),
            spin: (Math.random() - 0.5) * 6,
          });
          scene.add(mesh);
        }

        const clock = new THREE.Clock();
        let elapsed = 0;
        let raf = 0;
        const tick = () => {
          if (disposed) return;
          const dt = Math.min(0.05, clock.getDelta());
          elapsed += dt;
          for (const s of stars) {
            s.v.y -= 4.2 * dt; // gravitasi ringan
            s.mesh.position.addScaledVector(s.v, dt);
            s.mesh.rotation.z += s.spin * dt;
            const m = s.mesh.material as import('three').MeshBasicMaterial;
            if (elapsed > 1.1) m.opacity = Math.max(0, 1 - (elapsed - 1.1) / 1.1);
          }
          renderer.render(scene, camera);
          if (elapsed < 2.4) raf = requestAnimationFrame(tick);
          else onDone?.();
        };
        raf = requestAnimationFrame(tick);

        cleanup = () => {
          cancelAnimationFrame(raf);
          renderer.dispose();
          geo.dispose();
          materials.forEach((m) => m.dispose());
          if (renderer.domElement.parentNode === host) host.removeChild(renderer.domElement);
        };
      } catch {
        if (!disposed) setFailed(true); // WebGL/three gagal: fallback CSS tetap tampil
      }
    })();

    return () => {
      disposed = true;
      cleanup?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div ref={hostRef} className="pointer-events-none relative h-56 w-full overflow-hidden rounded-2xl" aria-hidden="true">
      {failed && (
        <div className="absolute inset-0 grid place-items-center">
          <span className="celebrate-fallback text-4xl">🤩🌟✨🎉</span>
        </div>
      )}
    </div>
  );
}
