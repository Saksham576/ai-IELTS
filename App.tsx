import { useCallback, useEffect, useRef, useState } from 'react';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import VocabularyBuilder from './components/VocabularyBuilder';
import GrammarCorrector from './components/GrammarCorrector';
import SpeakingPractice from './components/SpeakingPractice';
import WritingAssistant from './components/WritingAssistant';
import VocabularyReview from './components/VocabularyReview';
import ConnectionBar from './components/ConnectionBar';
import ErrorBoundary from './components/common/ErrorBoundary';
import ConfirmDiscard from './components/common/ConfirmDiscard';
import { View } from './types';

function hashView() {
  return Object.values(View).find(view => view === location.hash.slice(1)) ?? View.Dashboard;
}

export default function App() {
  const [view, setView] = useState(hashView);
  const [pending, setPending] = useState<View>();
  const [dirty, setDirty] = useState(false);
  const main = useRef<HTMLElement>(null);
  const previousView = useRef(view);

  const navigate = useCallback((next: View) => {
    if (view === next) return;
    if (dirty) {
      setPending(next);
      if (hashView() !== view) history.replaceState(null, '', '#' + view);
      return;
    }
    setView(next);
    location.hash = next;
  }, [dirty, view]);

  useEffect(() => {
    const sync = () => navigate(hashView());
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, [navigate]);

  useEffect(() => {
    if (previousView.current === view) return;
    previousView.current = view;
    main.current?.focus();
  }, [view]);

  function renderView() {
    switch (view) {
      case View.Dashboard: return <Dashboard onViewChange={navigate} />;
      case View.Vocabulary: return <VocabularyBuilder onDirty={setDirty} />;
      case View.Grammar: return <GrammarCorrector onDirty={setDirty} />;
      case View.Speaking: return <SpeakingPractice onDirty={setDirty} />;
      case View.Writing: return <WritingAssistant onDirty={setDirty} />;
      case View.Review: return <VocabularyReview />;
    }
  }

  return (
    <div className="min-h-screen md:flex">
      <Sidebar currentView={view} onViewChange={navigate} />
      <main ref={main} tabIndex={-1} className="min-w-0 flex-1 p-4 md:p-8 lg:p-10">
        <div className="mx-auto max-w-7xl">
          <ConnectionBar />
          <ErrorBoundary key={view} onReset={() => setDirty(false)}>{renderView()}</ErrorBoundary>
        </div>
      </main>
      {pending && (
        <ConfirmDiscard
          subject={view === View.Vocabulary ? '词表' : '草稿'}
          cancel={() => setPending(undefined)}
          accept={() => {
            setDirty(false);
            setView(pending);
            location.hash = pending;
            setPending(undefined);
          }}
        />
      )}
    </div>
  );
}
