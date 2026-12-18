import React from 'react';

interface LightingProps {
  quality: 'low' | 'medium' | 'high';
  variant?: 'anatomy' | 'organ' | 'microscopic';
}

export const LightingSystem: React.FC<LightingProps> = ({ quality, variant = 'anatomy' }) => {
  const shadows = quality === 'high';

  if (variant === 'microscopic') {
    return (
      <>
        <color attach="background" args={['#09161e']} />
        <fog attach="fog" args={['#09161e', 14, 38]} />
        <hemisphereLight args={['#9ec8cc', '#0d2229', 0.85]} />
        <directionalLight position={[10, 14, 10]} intensity={1.1} color="#e7f3f2" />
        <directionalLight position={[-12, -6, -8]} intensity={0.55} color="#4e8f96" />
        <pointLight position={[0, 0, 0]} intensity={0.6} distance={22} decay={2} color="#b7dfe0" />
      </>
    );
  }

  return (
    <>
      <color attach="background" args={['#081219']} />
      <fog attach="fog" args={['#081219', variant === 'organ' ? 10 : 14, variant === 'organ' ? 24 : 30]} />
      <hemisphereLight args={['#eef6f8', '#243c47', 1.15]} />
      <directionalLight
        position={[4.5, 6.5, 5.5]}
        intensity={2.1}
        color="#fff6ec"
        castShadow={shadows}
        shadow-mapSize={shadows ? [1024, 1024] : [512, 512]}
      />
      <directionalLight position={[-5, 2.5, -3.5]} intensity={1.15} color="#8ac6cd" />
      <directionalLight position={[0, -3, 4]} intensity={0.65} color="#a4c4ca" />
      <pointLight position={[0, 2.8, 3.2]} intensity={0.85} distance={14} decay={2} color="#f5e6df" />
    </>
  );
};
