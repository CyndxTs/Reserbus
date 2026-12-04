import { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer, RoundedBox, Sparkles } from '@react-three/drei';
import * as THREE from 'three';

// Bus 3D del inicio (diseño v1.3) con los colores de Reserbus avanzando por una carretera.
// Las líneas de la pista y las estelas de luz corren hacia atrás, las ruedas giran y el bus sigue al puntero.
const VIOLETA = '#4f2ff0';
const VIOLETA_OSC = '#2f1ba8';
const TINTA = '#1b1647';
const SENAL = '#ff5a1f';
const SUELO = -1.02;
const LARGO = 4.8;          // largo del bus
const VEL = 3.2;            // velocidad de la pista (unidades por segundo)

// Rueda del bus (diseño v1.3) que gira con la velocidad de la pista
function Rueda({ position, animado }: { position: [number, number, number]; animado: boolean }) {
  const r = useRef<THREE.Group>(null);
  useFrame((_, dt) => { if (r.current && animado) r.current.rotation.y -= dt * (VEL / 0.38); });
  return (
    <group position={position} rotation={[Math.PI / 2, 0, 0]}>
      <group ref={r}>
        <mesh>
          <cylinderGeometry args={[0.38, 0.38, 0.32, 36]} />
          <meshStandardMaterial color={TINTA} roughness={0.55} />
        </mesh>
        {[-0.17, 0.17].map((y) => (
          <group key={y} position={[0, y, 0]}>
            <mesh>
              <cylinderGeometry args={[0.2, 0.2, 0.02, 28]} />
              <meshStandardMaterial color={VIOLETA} metalness={0.85} roughness={0.2} />
            </mesh>
            {/* rayos para que se note el giro */}
            {[0, 1, 2].map((k) => (
              <mesh key={k} rotation={[0, (k * Math.PI) / 3, 0]} position={[0, Math.sign(y) * 0.012, 0]}>
                <boxGeometry args={[0.34, 0.012, 0.045]} />
                <meshStandardMaterial color="#d9d4ff" metalness={0.8} roughness={0.25} />
              </mesh>
            ))}
          </group>
        ))}
      </group>
    </group>
  );
}

// Bus con el diseño de la v1.3: carrocería blanca, faldón violeta, ventanas corridas y línea naranja
function Bus({ animado }: { animado: boolean }) {
  return (
    <group>
      <RoundedBox args={[LARGO, 1.6, 1.8]} radius={0.32} smoothness={6}>
        <meshPhysicalMaterial color="#ffffff" roughness={0.22} clearcoat={1} clearcoatRoughness={0.15} />
      </RoundedBox>
      <RoundedBox args={[LARGO + 0.04, 0.5, 1.84]} radius={0.2} smoothness={4} position={[0, -0.55, 0]}>
        <meshPhysicalMaterial color={VIOLETA} roughness={0.3} clearcoat={0.8} />
      </RoundedBox>
      {/* ventanas laterales */}
      <RoundedBox args={[4.0, 0.55, 1.86]} radius={0.12} smoothness={4} position={[-0.2, 0.3, 0]}>
        <meshPhysicalMaterial color={TINTA} metalness={0.9} roughness={0.08} clearcoat={1} />
      </RoundedBox>
      {/* parabrisas */}
      <RoundedBox args={[0.12, 0.85, 1.5]} radius={0.05} position={[2.4, 0.2, 0]}>
        <meshPhysicalMaterial color={TINTA} metalness={0.9} roughness={0.08} />
      </RoundedBox>
      {/* línea de luz y faros en naranja señal */}
      <mesh position={[0, -0.28, 0]}>
        <boxGeometry args={[LARGO - 0.1, 0.035, 1.86]} />
        <meshBasicMaterial color={SENAL} toneMapped={false} />
      </mesh>
      {[-0.6, 0.6].map((z) => (
        <group key={z}>
          <mesh position={[2.42, -0.4, z]}>
            <boxGeometry args={[0.06, 0.14, 0.34]} />
            <meshBasicMaterial color={SENAL} toneMapped={false} />
          </mesh>
          <mesh position={[-2.42, -0.3, z]}>
            <boxGeometry args={[0.06, 0.3, 0.16]} />
            <meshBasicMaterial color={SENAL} toneMapped={false} />
          </mesh>
        </group>
      ))}
      <RoundedBox args={[1.3, 0.2, 0.9]} radius={0.08} position={[0.3, 0.9, 0]}>
        <meshStandardMaterial color="#e9e5ff" roughness={0.4} />
      </RoundedBox>
      {[1.55, -1.5].flatMap((x) => [0.88, -0.88].map((z) => <Rueda key={`${x}${z}`} position={[x, -0.62, z]} animado={animado} />))}
    </group>
  );
}

// Carretera con líneas que corren hacia atrás y estelas de luz a los costados
function Carretera({ animado }: { animado: boolean }) {
  const lineas = useRef<THREE.Group>(null);
  const estelas = useRef<THREE.Group>(null);
  const N = 4, PASO = 2.2;
  const datosEstelas = useMemo(() => Array.from({ length: 7 }, (_, i) => ({
    z: (i % 2 ? 1 : -1) * (1.55 + (i % 3) * 0.28), y: SUELO + 0.1 + (i % 3) * 0.32, largo: 1.4 + (i % 4) * 0.6, x0: i * 2,
    color: i % 3 === 0 ? SENAL : i % 3 === 1 ? VIOLETA : '#9a8bff',
  })), []);
  // La pista se desvanece en los extremos (sin cortes duros en el borde del lienzo)
  const desvanecer = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 1;
    const g = c.getContext('2d')!;
    const grad = g.createLinearGradient(0, 0, 256, 0);
    grad.addColorStop(0, '#000'); grad.addColorStop(0.34, '#fff'); grad.addColorStop(0.66, '#fff'); grad.addColorStop(1, '#000');
    g.fillStyle = grad; g.fillRect(0, 0, 256, 1);
    return new THREE.CanvasTexture(c);
  }, []);
  useFrame(({ clock }) => {
    if (!animado) return;
    const t = clock.elapsedTime;
    lineas.current?.children.forEach((m, i) => {
      m.position.x = ((i * PASO - t * VEL) % (N * PASO) + N * PASO) % (N * PASO) - (N * PASO) / 2;
      ((m as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - Math.abs(m.position.x) / 4.2);
    });
    estelas.current?.children.forEach((m, i) => {
      const d = datosEstelas[i];
      const ciclo = 9;
      m.position.x = (((d.x0 - t * VEL * 2.4) % ciclo) + ciclo) % ciclo - ciclo / 2;
      ((m as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.9 * Math.max(0, 1 - Math.abs(m.position.x) / 4.4);
    });
  });
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, SUELO, 0]}>
        <planeGeometry args={[6.6, 3.2]} />
        <meshStandardMaterial color={TINTA} roughness={0.85} transparent opacity={0.95} alphaMap={desvanecer} depthWrite={false} />
      </mesh>
      {[-1.58, 1.58].map((z) => (
        <mesh key={z} rotation={[-Math.PI / 2, 0, 0]} position={[0, SUELO + 0.005, z]}>
          <planeGeometry args={[6.6, 0.05]} />
          <meshBasicMaterial color={VIOLETA} toneMapped={false} transparent alphaMap={desvanecer} />
        </mesh>
      ))}
      <group ref={lineas}>
        {Array.from({ length: N }, (_, i) => (
          <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[i * PASO - (N * PASO) / 2, SUELO + 0.006, 0]}>
            <planeGeometry args={[0.9, 0.07]} />
            <meshBasicMaterial color={SENAL} toneMapped={false} transparent />
          </mesh>
        ))}
      </group>
      <group ref={estelas}>
        {datosEstelas.map((d, i) => (
          <mesh key={i} position={[d.x0 - 11, d.y, d.z]}>
            <boxGeometry args={[d.largo, 0.025, 0.025]} />
            <meshBasicMaterial color={d.color} toneMapped={false} transparent opacity={0.85} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

// El bus sigue al puntero (nada se mueve por hacer scroll)
function Plataforma({ animado }: { animado: boolean }) {
  const grupo = useRef<THREE.Group>(null);
  const cuerpo = useRef<THREE.Group>(null);
  useFrame(({ pointer, clock }, dt) => {
    const g = grupo.current;
    if (!g) return;
    const objetivoY = animado ? pointer.x * 0.35 : 0;
    const objetivoX = animado ? -pointer.y * 0.08 : 0;
    g.rotation.y = THREE.MathUtils.damp(g.rotation.y, objetivoY, 3, dt);
    g.rotation.x = THREE.MathUtils.damp(g.rotation.x, objetivoX, 3, dt);
    // suspensión: el bus se mece un poco sobre las ruedas
    if (cuerpo.current && animado) {
      cuerpo.current.position.y = Math.sin(clock.elapsedTime * 6) * 0.012 + Math.sin(clock.elapsedTime * 1.3) * 0.02;
      cuerpo.current.rotation.z = Math.sin(clock.elapsedTime * 1.7) * 0.006;
    }
  });
  return (
    <group ref={grupo}>
      <group ref={cuerpo}><Bus animado={animado} /></group>
      <Carretera animado={animado} />
    </group>
  );
}

export default function BusScene({ animado = true }: { animado?: boolean }) {
  return (
    <Canvas dpr={[1, 1.75]} camera={{ position: [7.1, 2.6, 8.9], fov: 29 }} frameloop={animado ? 'always' : 'demand'} gl={{ antialias: true, alpha: true }} aria-label="Modelo 3D de un bus de Reserbus en carretera">
      <ambientLight intensity={0.6} />
      <directionalLight position={[5, 7, 5]} intensity={1.5} />
      <Environment resolution={256}>
        <Lightformer form="rect" intensity={2.4} position={[0, 5, -5]} scale={[12, 4, 1]} color="#ffffff" />
        <Lightformer form="rect" intensity={3.4} position={[-6, 1, 2]} rotation-y={Math.PI / 2} scale={[10, 3, 1]} color="#8b7bff" />
        <Lightformer form="ring" intensity={3} position={[4, 1.5, 4]} scale={3} color={SENAL} />
      </Environment>
      <group position={[-0.2, 0.05, 0]}>
        <Plataforma animado={animado} />
      </group>
      {animado && <Sparkles count={60} scale={[11, 4, 7]} size={3.4} speed={0.4} color="#7a63ff" opacity={0.85} />}
      <ContactShadows position={[0, SUELO + 0.01, 0]} opacity={0.5} scale={14} blur={2.2} far={4} color={VIOLETA_OSC} />
    </Canvas>
  );
}
