import type { GitPlatform } from '../../shared/protocol.js';
import type { RemoteRepoInfo } from './types.js';

function detectPlatform(host: string): GitPlatform | null {
  const lower = host.toLowerCase();
  if (lower.includes('github')) return 'github';
  if (lower.includes('gitlab')) return 'gitlab';
  if (lower.includes('bitbucket')) return 'bitbucket';
  return null;
}

/**
 * Parses HTTPS or SSH Git remote URLs into structured host/owner/repo info.
 * Examples:
 * - https://github.com/Peerawit-Y/Gitex.git
 * - git@github.com:Peerawit-Y/Gitex.git
 * - ssh://git@gitlab.com/group/sub/repo.git
 */
export function parseRemoteUrl(remoteUrl: string): RemoteRepoInfo | null {
  const trimmed = remoteUrl.trim();
  if (!trimmed) return null;

  let host = '';
  let pathPart = '';

  const sshMatch = trimmed.match(/^(?:[\w.-]+@)([^:/]+):(.+)$/);
  if (sshMatch) {
    host = sshMatch[1];
    pathPart = sshMatch[2];
  } else {
    try {
      const parsed = new URL(trimmed);
      host = parsed.hostname;
      pathPart = parsed.pathname.replace(/^\/+/, '');
    } catch {
      return null;
    }
  }

  const platform = detectPlatform(host);
  if (!platform) return null;

  const cleanedPath = pathPart.replace(/\.git$/i, '').replace(/\/+$/, '');
  const segments = cleanedPath.split('/').filter(Boolean);
  if (segments.length < 2) return null;

  const repo = segments[segments.length - 1];
  const owner = segments.slice(0, -1).join('/');

  return {
    platform,
    host,
    owner,
    repo,
    remoteUrl: trimmed,
  };
}
