import type { CommitNode, GraphEdge } from '../../shared/protocol.js';

type UnpositionedCommit = Omit<CommitNode, 'lane' | 'colorIndex'>;

interface ActiveLane {
  expectedHash: string;
  colorIndex: number;
}

/**
 * Computes a clean chronological swimlane layout for a topo-ordered commit list.
 * Keeps first-parent chains continuous on the same lane and minimizes crossings.
 */
export function computeGraphLayout(commits: UnpositionedCommit[]): {
  commits: CommitNode[];
  edges: GraphEdge[];
} {
  const lanes: (ActiveLane | null)[] = [];
  const positioned: CommitNode[] = [];
  const edges: GraphEdge[] = [];
  let nextColor = 0;

  const allocColor = () => nextColor++;

  const findFreeLane = (): number => {
    const idx = lanes.findIndex((l) => l === null);
    if (idx !== -1) return idx;
    lanes.push(null);
    return lanes.length - 1;
  };

  for (const commit of commits) {
    // 1. Find all active lanes expecting this commit
    const matchingLaneIndices: number[] = [];
    for (let i = 0; i < lanes.length; i++) {
      if (lanes[i]?.expectedHash === commit.hash) {
        matchingLaneIndices.push(i);
      }
    }

    let commitLane: number;
    let commitColor: number;

    if (matchingLaneIndices.length > 0) {
      // Prefer the leftmost lane expecting this commit
      commitLane = matchingLaneIndices[0];
      commitColor = lanes[commitLane]!.colorIndex;

      // Close duplicate lanes converging into this commit
      for (let i = 1; i < matchingLaneIndices.length; i++) {
        lanes[matchingLaneIndices[i]] = null;
      }
    } else {
      commitLane = findFreeLane();
      commitColor = allocColor();
    }

    positioned.push({
      ...commit,
      lane: commitLane,
      colorIndex: commitColor,
    });

    // 2. Wire parents into lanes
    if (commit.parents.length === 0) {
      lanes[commitLane] = null;
    } else {
      // First parent continues on the same lane
      const firstParent = commit.parents[0];
      const existingFirstIdx = lanes.findIndex(
        (l, idx) => idx !== commitLane && l?.expectedHash === firstParent,
      );

      if (existingFirstIdx !== -1 && existingFirstIdx < commitLane) {
        // Merge into an already-open lane to the left
        lanes[commitLane] = null;
        edges.push({
          fromHash: commit.hash,
          toHash: firstParent,
          fromLane: commitLane,
          toLane: existingFirstIdx,
          colorIndex: commitColor,
          kind: 'normal',
        });
      } else {
        lanes[commitLane] = { expectedHash: firstParent, colorIndex: commitColor };
        edges.push({
          fromHash: commit.hash,
          toHash: firstParent,
          fromLane: commitLane,
          toLane: commitLane,
          colorIndex: commitColor,
          kind: 'normal',
        });
      }

      // Additional parents (merge commits)
      for (let p = 1; p < commit.parents.length; p++) {
        const parentHash = commit.parents[p];
        let targetLane = lanes.findIndex((l) => l?.expectedHash === parentHash);
        let edgeColor: number;

        if (targetLane === -1) {
          targetLane = findFreeLane();
          edgeColor = allocColor();
          lanes[targetLane] = { expectedHash: parentHash, colorIndex: edgeColor };
        } else {
          edgeColor = lanes[targetLane]!.colorIndex;
        }

        edges.push({
          fromHash: commit.hash,
          toHash: parentHash,
          fromLane: commitLane,
          toLane: targetLane,
          colorIndex: edgeColor,
          kind: 'merge',
        });
      }
    }

    // Trim trailing empty lanes
    while (lanes.length > 0 && lanes[lanes.length - 1] === null) {
      lanes.pop();
    }
  }

  return { commits: positioned, edges };
}
