import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { useWorkspaceStore } from './store/useWorkspaceStore';
import './index.css';

// Dev/e2e-only hook so end-to-end tests and debugging tools can drive the workspace state.
// It is not present in the regular production build.
if (import.meta.env.DEV || import.meta.env.MODE === 'e2e') {
  (window as unknown as { __smartprepStore: typeof useWorkspaceStore }).__smartprepStore = useWorkspaceStore;
}

createRoot(document.getElementById('root')!).render(<App />);
