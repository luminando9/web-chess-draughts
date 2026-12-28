/** What the search needs to know about a game. Scores favour the player to move. */
export interface SearchModel<Node, Move> {
  /** May include moves that turn out to be illegal when played. */
  readonly moves: (node: Node) => readonly Move[];
  /**
   * Moves worth following beyond the search depth, such as captures. With `mustMove`, they are all
   * the moves there are and the player cannot choose to stop. `extra` counts the turns already
   * followed beyond the search depth.
   */
  readonly tacticalMoves: (node: Node, extra: number) => { readonly moves: readonly Move[]; readonly mustMove: boolean };
  /** The next position, or null if the move is illegal. */
  readonly play: (node: Node, move: Move) => Node | null;
  readonly evaluate: (node: Node) => number;
  /** Whether having no moves means losing. Otherwise it is a draw. */
  readonly isLostWithoutMoves: (node: Node) => boolean;
  readonly key: (node: Node) => string;
  /** Moves with a higher priority are tried first. */
  readonly priority: (node: Node, move: Move) => number;
  /** Small number shared by similar moves, used to learn which ones tend to be good. */
  readonly moveId: (move: Move) => number;
}

export interface SearchOptions {
  readonly maxDepth: number;
  readonly timeMs: number;
  /** Moves this close to the best one are considered equally good, for variety. */
  readonly margin: number;
  /** Positions that have already occurred in the game. Repeating one counts as a draw. */
  readonly seen: ReadonlySet<string>;
  readonly random: () => number;
  readonly now: () => number;
}

export interface SearchResult {
  /** Index of the chosen move in the list of root moves. */
  readonly index: number;
  readonly depth: number;
  readonly score: number;
}

const WIN = 1_000_000;
/** Scores beyond this mean a forced win or loss. */
const DECIDED = WIN - 1000;
const TABLE_LIMIT = 300_000;
const NODES_BETWEEN_TIME_CHECKS = 128;

type Bound = 'exact' | 'lower' | 'upper';

interface TableEntry {
  readonly depth: number;
  readonly score: number;
  readonly bound: Bound;
  readonly best: number;
}

class OutOfTime extends Error {}

/** Iterative deepening with alpha-beta pruning. The root moves must be legal and not empty. */
export function search<Node, Move>(
  model: SearchModel<Node, Move>,
  root: Node,
  rootMoves: readonly Move[],
  { maxDepth, timeMs, margin, seen, random, now }: SearchOptions,
): SearchResult {
  const deadline = now() + timeMs;
  const table = new Map<string, TableEntry>();
  const history = new Map<number, number>();
  const line = new Set<string>([model.key(root)]);
  let nodes = 0;

  function countNode(): void {
    nodes++;
    if (nodes % NODES_BETWEEN_TIME_CHECKS === 0 && now() >= deadline) throw new OutOfTime();
  }

  /** Indexes of the moves, the most promising first. */
  function order(node: Node, moves: readonly Move[], first: number): number[] {
    const value = moves.map((move, index) =>
      index === first ? Infinity : model.priority(node, move) * 1_000_000 + (history.get(model.moveId(move)) ?? 0),
    );
    return moves.map((_, index) => index).sort((a, b) => (value[b] ?? 0) - (value[a] ?? 0));
  }

  function followTactics(node: Node, alpha: number, beta: number, ply: number, extra: number): number {
    countNode();
    const { moves, mustMove } = model.tacticalMoves(node, extra);
    let best = mustMove ? -Infinity : model.evaluate(node);
    if (best >= beta) return best;
    let low = Math.max(alpha, best);
    for (const index of order(node, moves, -1)) {
      const next = model.play(node, moves[index] as Move);
      if (next === null) continue;
      const score = -followTactics(next, -beta, -low, ply + 1, extra + 1);
      if (score > best) best = score;
      if (best >= beta) return best;
      if (best > low) low = best;
    }
    if (best === -Infinity) return model.isLostWithoutMoves(node) ? ply - WIN : 0;
    return best;
  }

  function negamax(node: Node, depth: number, alpha: number, beta: number, ply: number): number {
    if (depth <= 0) return followTactics(node, alpha, beta, ply, 0);
    countNode();
    const key = model.key(node);
    if (seen.has(key) || line.has(key)) return 0;

    const known = table.get(key);
    if (known && known.depth >= depth) {
      // Wins are stored as a distance from this position, not from the root.
      const score = known.score > DECIDED ? known.score - ply : known.score < -DECIDED ? known.score + ply : known.score;
      if (known.bound === 'exact') return score;
      if (known.bound === 'lower' && score >= beta) return score;
      if (known.bound === 'upper' && score <= alpha) return score;
    }

    line.add(key);
    const moves = model.moves(node);
    let best = -Infinity;
    let bestIndex = -1;
    let low = alpha;
    for (const index of order(node, moves, known?.best ?? -1)) {
      const move = moves[index] as Move;
      const next = model.play(node, move);
      if (next === null) continue;
      const score = -negamax(next, depth - 1, -beta, -low, ply + 1);
      if (score > best) {
        best = score;
        bestIndex = index;
      }
      if (best > low) low = best;
      if (low >= beta) {
        const id = model.moveId(move);
        history.set(id, Math.min(900_000, (history.get(id) ?? 0) + depth * depth));
        break;
      }
    }
    line.delete(key);
    if (bestIndex === -1) return model.isLostWithoutMoves(node) ? ply - WIN : 0;

    if (table.size >= TABLE_LIMIT) table.clear();
    table.set(key, {
      depth,
      score: best > DECIDED ? best + ply : best < -DECIDED ? best - ply : best,
      bound: best <= alpha ? 'upper' : best >= beta ? 'lower' : 'exact',
      best: bestIndex,
    });
    return best;
  }

  let ranking = order(root, rootMoves, -1).map((index) => ({ index, score: 0 }));
  let reached = 0;
  if (rootMoves.length > 1) {
    let scores: { index: number; score: number }[] = [];
    try {
      for (let depth = 1; depth <= maxDepth; depth++) {
        let best = -Infinity;
        scores = [];
        for (const { index } of ranking) {
          const next = model.play(root, rootMoves[index] as Move);
          if (next === null) continue;
          const score = -negamax(next, depth - 1, -Infinity, -(best - margin - 1), 1);
          scores.push({ index, score });
          if (score > best) best = score;
        }
        ranking = scores.sort((a, b) => b.score - a.score);
        reached = depth;
        if (Math.abs(best) > DECIDED || now() >= deadline) break;
      }
    } catch (error) {
      if (!(error instanceof OutOfTime)) throw error;
      // An unfinished depth is only useful when there is nothing better.
      if (reached === 0 && scores.length > 0) ranking = scores.sort((a, b) => b.score - a.score);
    }
  }

  const best = ranking[0]?.score ?? 0;
  const tolerance = Math.abs(best) > DECIDED ? 0 : margin;
  const good = ranking.filter(({ score }) => score >= best - tolerance);
  const chosen = good[Math.floor(random() * good.length)] ?? good[0];
  return { index: chosen?.index ?? 0, depth: reached, score: chosen?.score ?? 0 };
}
