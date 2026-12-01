import type { BranchFlowEdge } from '../utils/storyBuilder';

interface BranchOverviewMapProps {
  flows: BranchFlowEdge[];
  currentBranch: string | null;
  onSelectBranch: (branchName: string) => void;
}

export function BranchOverviewMap({
  flows,
  currentBranch,
  onSelectBranch,
}: BranchOverviewMapProps) {
  if (flows.length === 0) return null;

  return (
    <section className="branch-map">
      <div className="branch-map-header">
        <span className="branch-map-title">Branch Connection Map</span>
        <span className="branch-map-sub">
          Click any branch to filter its flow below ({flows.length} connection
          {flows.length === 1 ? '' : 's'})
        </span>
      </div>

      <div className="branch-map-grid">
        {flows.slice(0, 8).map((flow) => {
          const isOpen = flow.openPrCount > 0;
          return (
            <div
              key={`${flow.source}->${flow.target}`}
              className={`branch-flow-pill ${isOpen ? 'branch-flow-pill-open' : ''}`}
            >
              <button
                type="button"
                className={`branch-node-btn ${flow.source === currentBranch ? 'branch-node-current' : ''}`}
                onClick={() => onSelectBranch(flow.source)}
                title={`Filter by ${flow.source}`}
              >
                ⎇ {flow.source}
              </button>

              <span className="branch-flow-arrow">
                <span className="branch-flow-count">
                  {isOpen
                    ? `${flow.openPrCount} open PR`
                    : `${flow.mergeCount} merge${flow.mergeCount === 1 ? '' : 's'}`}
                </span>
                <span className="branch-flow-line">━━▶</span>
              </span>

              <button
                type="button"
                className={`branch-node-btn ${flow.target === currentBranch ? 'branch-node-current' : ''}`}
                onClick={() => onSelectBranch(flow.target)}
                title={`Filter by ${flow.target}`}
              >
                ⎇ {flow.target}
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
