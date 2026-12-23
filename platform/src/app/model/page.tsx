import ModelShell from '@/components/ui/ModelShell';
import './model.css';
/** Internal: the live 3D floor model, used to render the reference frames for films and stills. */
export const metadata = { robots: { index: false } };
export default function Page() { return <ModelShell />; }
