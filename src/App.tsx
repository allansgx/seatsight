import { useEffect } from 'react';
import { useCopy } from './copy';
import { useUiStore } from './store/useUiStore';
import { useUrlSync } from './store/useUrlSync';
import { Header } from './ui/Header';
import { SceneCard } from './ui/SceneCard';
import { SidePanel } from './ui/SidePanel';

/** The page's own language, title and description follow the interface language. */
function useDocumentLanguage() {
  const lang = useUiStore((s) => s.lang);
  const copy = useCopy();
  useEffect(() => {
    document.documentElement.lang = lang === 'pt' ? 'pt-BR' : 'en';
    document.title = copy.meta.title;
    document.querySelector('meta[name="description"]')?.setAttribute('content', copy.meta.description);
  }, [lang, copy]);
}

export function App() {
  useUrlSync();
  useDocumentLanguage();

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
