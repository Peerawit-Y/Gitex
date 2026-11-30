interface ToolbarProps {
  repoName: string;
  currentBranch: string | null;
  commitCount: number;
  search: string;
  onSearchChange: (value: string) => void;
  mergesOnly: boolean;
  onMergesOnlyChange: (value: boolean) => void;
  loading: boolean;
  onRefresh: () => void;
}

export function Toolbar({
  repoName,
  currentBranch,
  commitCount,
  search,
  onSearchChange,
  mergesOnly,
  onMergesOnlyChange,
  loading,
  onRefresh,
}: ToolbarProps) {
  return (
    <header className="gitex-toolbar">
      <div className="gitex-toolbar-left">
        <span className="gitex-brand">Gitex</span>
        <span className="gitex-repo-name">{repoName}</span>
        {currentBranch && (
          <span className="gitex-pill gitex-pill-branch" title="Current checked-out branch">
            ⎇ {currentBranch}
          </span>
        )}
        <span className="gitex-count">{commitCount} commits</span>
      </div>

      <div className="gitex-toolbar-right">
        <input
          type="search"
          className="gitex-search"
          placeholder="Search commit, branch, author..."
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
        />
        <button
          type="button"
          className={`gitex-btn ${mergesOnly ? 'gitex-btn-active' : ''}`}
          onClick={() => onMergesOnlyChange(!mergesOnly)}
          title="Show only merge commits"
        >
          Merges only
        </button>
        <button
          type="button"
          className="gitex-btn"
          onClick={onRefresh}
          disabled={loading}
          title="Refresh Git graph"
        >
          {loading ? 'Loading...' : '↻ Refresh'}
        </button>
      </div>
    </header>
  );
}
