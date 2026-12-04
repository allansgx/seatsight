import { Header } from './ui/Header';
import { SceneCard } from './ui/SceneCard';
import { SeatMap } from './ui/SeatMap';
import { SeatInfoPanel } from './ui/SeatInfoPanel';
import { Tips } from './ui/Tips';
import { TallPersonCard } from './ui/TallPersonCard';

export function App() {
  return (
    <div className="page">
      <Header />
      <main className="layout">
        <SceneCard />
        <aside className="side" aria-label="Seat details">
          <SeatMap />
          <SeatInfoPanel />
          <TallPersonCard />
          <Tips />
        </aside>
      </main>
    </div>
  );
}
