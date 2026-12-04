import { useEffect } from 'react';
import { Header } from './ui/Header';
import { SceneCard } from './ui/SceneCard';
import { SidePanel } from './ui/SidePanel';

export function App() {
  // The 3D intro dims the house lights as soon as the room is drawn; if 3D never starts
  // (no WebGL), they still go down.
  useEffect(() => {
    const id = window.setTimeout(() => document.documentElement.classList.add('lights-down'), 3000);
    return () => window.clearTimeout(id);
  }, []);

  return (
    <div className="page">
      <div className="house-lights" aria-hidden="true" />
      <Header />
      <main className="layout">
        <SceneCard />
        <SidePanel />
      </main>
    </div>
  );
}
