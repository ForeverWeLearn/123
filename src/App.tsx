import { useEffect } from 'react';
import { CameraView } from './components/CameraView';
import { StartScreen } from './components/StartScreen';
import { WorkspacePage } from './components/WorkspacePage';
import { useAnnotationStore } from './store/useAnnotationStore';

export default function App() {
  const screen = useAnnotationStore((s) => s.screen);
  const theme = useAnnotationStore((s) => s.theme);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  if (screen === 'camera') {
    return <CameraView />;
  }

  if (screen === 'workspace') {
    return <WorkspacePage />;
  }

  return <StartScreen />;
}
