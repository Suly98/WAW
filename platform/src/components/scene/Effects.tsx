'use client';
import { EffectComposer, N8AO, Bloom, ToneMapping, Vignette, SMAA, HueSaturation, BrightnessContrast } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { useStore } from '@/state/store';

/** Cinematic post stack: ambient occlusion, bloom on lamps/LEDs, ACES tone mapping, grading, vignette, SMAA. */
export function Effects() {
  const quality = useStore(s => s.quality), time = useStore(s => s.time), mode = useStore(s => s.mode);
  if (quality === 'low') return null;
  const ao = quality === 'high' || quality === 'ultra';
  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      {ao ? <N8AO aoRadius={mode === 'walk' || mode === 'tour' ? 0.9 : 2.4} distanceFalloff={1} intensity={quality === 'ultra' ? 3 : 2.2} halfRes={quality !== 'ultra'} quality={quality === 'ultra' ? 'high' : 'performance'} /> : <></>}
      <Bloom mipmapBlur intensity={time === 'night' ? 0.85 : 0.22} luminanceThreshold={time === 'night' ? 0.72 : 0.92} luminanceSmoothing={0.2} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <HueSaturation saturation={time === 'sunset' ? 0.08 : 0.04} />
      <BrightnessContrast contrast={0.07} brightness={0.0} />
      <Vignette offset={0.28} darkness={mode === 'intro' ? 0.6 : 0.42} />
      <SMAA />
    </EffectComposer>
  );
}
