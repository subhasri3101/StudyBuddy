import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, RotateCcw } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'

function createEmptyGrid() {
  return Array.from({ length: 4 }, () => [0, 0, 0, 0])
}

function addRandomTile(grid) {
  const empty = []
  for (let r = 0; r < 4; r += 1) {
    for (let c = 0; c < 4; c += 1) {
      if (grid[r][c] === 0) empty.push([r, c])
    }
  }
  if (empty.length === 0) return grid
  const [r, c] = empty[Math.floor(Math.random() * empty.length)]
  const next = grid.map((row) => [...row])
  next[r][c] = Math.random() < 0.9 ? 2 : 4
  return next
}

function initBoard() {
  return addRandomTile(addRandomTile(createEmptyGrid()))
}

function slideAndMergeRow(row) {
  const nonZero = row.filter((v) => v !== 0)
  const merged = []
  let points = 0
  let i = 0
  while (i < nonZero.length) {
    if (i + 1 < nonZero.length && nonZero[i] === nonZero[i + 1]) {
      const val = nonZero[i] * 2
      merged.push(val)
      points += val
      i += 2
    } else {
      merged.push(nonZero[i])
      i += 1
    }
  }
  while (merged.length < 4) merged.push(0)
  return { row: merged, points }
}

function rotateCW(grid) {
  return grid[0].map((_, c) => grid.map((row) => row[c]).reverse())
}

function moveGrid(grid, direction) {
  let working = grid.map((r) => [...r])
  const rotations = { left: 0, down: 1, right: 2, up: 3 }[direction] ?? 0
  for (let i = 0; i < rotations; i += 1) working = rotateCW(working)

  let gained = 0
  let moved = false
  const slid = working.map((row) => {
    const res = slideAndMergeRow(row)
    gained += res.points
    if (res.row.some((v, idx) => v !== row[idx])) moved = true
    return res.row
  })

  let restored = slid
  for (let i = 0; i < (4 - rotations) % 4; i += 1) restored = rotateCW(restored)

  return { grid: moved ? addRandomTile(restored) : grid, gained, moved }
}

function canMove(grid) {
  for (let r = 0; r < 4; r += 1) {
    for (let c = 0; c < 4; c += 1) {
      if (grid[r][c] === 0) return true
      if (r + 1 < 4 && grid[r][c] === grid[r + 1][c]) return true
      if (c + 1 < 4 && grid[r][c] === grid[r][c + 1]) return true
    }
  }
  return false
}

const TILE_STYLES = {
  0: { bg: '#E2E8F0', fg: 'transparent' },
  2: { bg: '#EFF6FF', fg: '#1E3A8A' },
  4: { bg: '#DBEAFE', fg: '#1E40AF' },
  8: { bg: '#FDE68A', fg: '#78350F' },
  16: { bg: '#FBBF24', fg: '#78350F' },
  32: { bg: '#FB923C', fg: '#FFFFFF' },
  64: { bg: '#F97316', fg: '#FFFFFF' },
  128: { bg: '#34D399', fg: '#064E3B' },
  256: { bg: '#10B981', fg: '#FFFFFF' },
  512: { bg: '#059669', fg: '#FFFFFF' },
  1024: { bg: '#8B5CF6', fg: '#FFFFFF' },
  2048: { bg: '#2563EB', fg: '#FFFFFF' },
}

export default function Quick2048Game({ bestScore = 0, onGameFinish }) {
  const [grid, setGrid] = useState(() => initBoard())
  const [score, setScore] = useState(0)
  const [localBest, setLocalBest] = useState(() => Number(localStorage.getItem('sb_2048_best') || 0))
  const [reportedBest, setReportedBest] = useState(() =>
    Math.max(bestScore, Number(localStorage.getItem('sb_2048_best') || 0)),
  )

  const gameOver = !canMove(grid)
  const hasWon = grid.some((row) => row.some((v) => v >= 2048))

  const handleMove = useCallback(
    (dir) => {
      if (!canMove(grid)) return
      const res = moveGrid(grid, dir)
      if (!res.moved) return
      const nextScore = score + res.gained
      setGrid(res.grid)
      setScore(nextScore)
      if (nextScore > reportedBest && nextScore > 0) {
        localStorage.setItem('sb_2048_best', String(nextScore))
        setLocalBest(nextScore)
        setReportedBest(nextScore)
        onGameFinish?.('2048', nextScore)
      }
    },
    [grid, score, reportedBest, onGameFinish],
  )

  useEffect(() => {
    const onKeyDown = (e) => {
      const map = {
        ArrowLeft: 'left',
        ArrowRight: 'right',
        ArrowUp: 'up',
        ArrowDown: 'down',
      }
      const dir = map[e.key]
      if (!dir) return
      e.preventDefault()
      handleMove(dir)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handleMove])

  const resetBoard = () => {
    setGrid(initBoard())
    setScore(0)
  }

  return (
    <div className="mini-game-wrap">
      <div className="flex-between" style={{ marginBlockEnd: '0.85rem' }}>
        <div className="flex-row">
          <span className="badge badge-primary tabular">Score: {score}</span>
          <span className="badge badge-sage tabular">Best: {Math.max(bestScore, localBest, reportedBest, score)}</span>
          {hasWon ? <span className="badge badge-warning">2048 Reached!</span> : null}
          {gameOver ? <span className="badge badge-danger">No Moves Left</span> : null}
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={resetBoard}>
          <RotateCcw size={14} aria-hidden="true" />
          <span>New Board</span>
        </button>
      </div>

      <div className="game2048-layout">
        <div className="game2048-board" role="region" aria-label="2048 number puzzle board">
          {grid.flat().map((val, idx) => {
            const style = TILE_STYLES[val] || { bg: '#1E293B', fg: '#FFFFFF' }
            return (
              <div
                key={idx}
                className="game2048-tile tabular"
                style={{ background: style.bg, color: style.fg }}
              >
                {val > 0 ? val : ''}
              </div>
            )
          })}
        </div>

        <div className="game2048-controls">
          <p className="muted-caption" style={{ textAlign: 'center', margin: 0 }}>
            Use Arrow Keys or tap directional buttons to combine matching numbers:
          </p>
          <div className="dpad">
            <button type="button" className="btn btn-secondary btn-sm dpad-up" aria-label="Move Up" onClick={() => handleMove('up')}>
              <ArrowUp size={16} aria-hidden="true" />
            </button>
            <button type="button" className="btn btn-secondary btn-sm dpad-left" aria-label="Move Left" onClick={() => handleMove('left')}>
              <ArrowLeft size={16} aria-hidden="true" />
            </button>
            <button type="button" className="btn btn-secondary btn-sm dpad-down" aria-label="Move Down" onClick={() => handleMove('down')}>
              <ArrowDown size={16} aria-hidden="true" />
            </button>
            <button type="button" className="btn btn-secondary btn-sm dpad-right" aria-label="Move Right" onClick={() => handleMove('right')}>
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
