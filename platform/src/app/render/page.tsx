'use client';
import dynamic from 'next/dynamic';

/** Internal: frame-by-frame render stage used by scripts/render-shots.cjs (not linked from the site). */
const RenderStage = dynamic(() => import('@/components/cinema/RenderStage'), { ssr: false });
export default function Page() { return <RenderStage />; }
