import type { GitPlatform } from '../../../shared/protocol';

const PLATFORM_LABEL: Record<GitPlatform, string> = {
  github: 'GitHub',
  gitlab: 'GitLab',
  bitbucket: 'Bitbucket',
};

interface ToolbarProps {
  repoName: string;
  currentBranch: string | null;
  commitCount: number;
  prCount: number;
  platform: GitPlatform | null;
  authRequired: boolean;
  onConnectPlatform: () => void;
  search: string;
  onSearchChange: (value: string) => void;
  mergesOnly: boolean;
  onMergesOnlyChange: (value: boolean) => void;
  prsOnly: boolean;
  onPrsOnlyChange: (value: boolean) => void;
  loading: boolean;
  onRefresh: () => void;
}

export function Toolbar({
  repoName,
  currentBranch,
  commitCount,
  prCount,
  platform,
  authRequired,
  onConnectPlatform,
  search,
  onSearchChange,
  mergesOnly,
  onMergesOnlyChange,
  prsOnly,
  onPrsOnlyChange,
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
        <span className="gitex-count">
          {commitCount} commits{prCount > 0 ? ` · ${prCount} PRs` : ''}
        </span>
      </div>

      <div className="gitex-toolbar-right">
        {authRequired && platform && (
          <button
            type="button"
            className="gitex-btn gitex-btn-active"
            onClick={onConnectPlatform}
            title={`Connect ${PLATFORM_LABEL[platform]} to load Pull/Merge Requests`}
          >
            Connect {PLATFORM_LABEL[platform]}
          </button>
        )}
        <input
          type="search"
          className="gitex-search"
          placeholder="Search commit, branch, PR..."
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
        />
        <button
          type="button"
          className={`gitex-btn ${mergesOnly ? 'gitex-btn-active' : ''}`}
          onClick={() => onMergesOnlyChange(!mergesOnly)}
          title="Show only merge commits"
        >
          Merges
        </button>
        <button
          type="button"
          className={`gitex-btn ${prsOnly ? 'gitex-btn-active' : ''}`}
          onClick={() => onPrsOnlyChange(!prsOnly)}
          title="Show only commits linked to a Pull Request"
        >
          PRs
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
