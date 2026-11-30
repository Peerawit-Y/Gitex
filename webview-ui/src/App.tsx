import { useEffect, useState } from 'react';
import type {
  GraphSnapshot,
  HostToWebviewMessage,
  WebviewToHostMessage,
} from '../../shared/protocol';

declare global {
  interface Window {
    acquireVsCodeApi?: () => {
      postMessage: (msg: WebviewToHostMessage) => void;
    };
  }
}

const vscode = window.acquireVsCodeApi?.();

export default function App() {
  const [snapshot, setSnapshot] = useState<GraphSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onMessage = (event: MessageEvent<HostToWebviewMessage>) => {
      const msg = event.data;
      if (msg.type === 'graph:data') {
        setSnapshot(msg.payload);
        setError(null);
      } else if (msg.type === 'graph:error') {
        setError(msg.message);
      }
    };

    window.addEventListener('message', onMessage);
    vscode?.postMessage({ type: 'webview:ready' });
    return () => window.removeEventListener('message', onMessage);
  }, []);

  return (
    <div className="gitex-root">
      <header className="gitex-header">
        <h1>Gitex</h1>
        <span className="gitex-repo">{snapshot?.repoName ?? 'Loading...'}</span>
      </header>
      <main className="gitex-main">
        {error ? (
          <p className="gitex-error">{error}</p>
        ) : (
          <p className="gitex-empty">
            Gitex base scaffold is ready. Commits loaded: {snapshot?.commits.length ?? 0}
          </p>
        )}
      </main>
    </div>
  );
}
