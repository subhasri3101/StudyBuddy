import { Eraser, Lightbulb, RotateCcw, Sparkles } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { focusApi } from '../../api/endpoints'
import { useCelebration } from '../../context/CelebrationContext'
import { getLocalDateStr } from '../planner/dateUtils'

const BASE_4 = [
  [1, 2, 3, 4],
  [3, 4, 1, 2],
  [2, 1, 4, 3],
  [4, 3, 2, 1],
]

const BASE_6 = [
  [1, 2, 3, 4, 5, 6],
  [4, 5, 6, 1, 2, 3],
  [2, 3, 1, 5, 6, 4],
  [5, 6, 4, 2, 3, 1],
  [3, 1, 2, 6, 4, 5],
  [6, 4, 5, 3, 1, 2],
]

function shuffled(arr) {
  const copy = [...arr]
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    const tmp = copy[i]
    copy[i] = copy[j]
    copy[j] = tmp
  }
  return copy
}

function generateSudoku(size) {
  const base = size === 6 ? BASE_6 : BASE_4
  const boxRows = 2
  const boxCols = size === 6 ? 3 : 2
  const digits = shuffled(Array.from({ length: size }, (_, i) => i + 1))

  // Permute row bands & rows inside bands
  const rowBands = shuffled(Array.from({ length: size / boxRows }, (_, b) => b))
  const rowOrder = rowBands.flatMap((b) =>
    shuffled(Array.from({ length: boxRows }, (_, r) => b * boxRows + r)),
  )

  // Permute col stacks & cols inside stacks
  const colStacks = shuffled(Array.from({ length: size / boxCols }, (_, s) => s))
  const colOrder = colStacks.flatMap((s) =>
    shuffled(Array.from({ length: boxCols }, (_, c) => s * boxCols + c)),
  )

  const solution = rowOrder.map((r) => colOrder.map((c) => digits[base[r][c] - 1]))

  const allCoords = shuffled(
    Array.from({ length: size * size }, (_, idx) => [Math.floor(idx / size), idx % size]),
  )
  const removeCount = size === 6 ? 19 : 8
  const puzzle = solution.map((row) => [...row])
  for (let i = 0; i < removeCount; i += 1) {
    const [r, c] = allCoords[i]
    puzzle[r][c] = 0
  }

  return {
    size,
    boxRows,
    boxCols,
    puzzle,
    fixed: puzzle.map((row) => row.map((v) => v !== 0)),
    solution,
  }
}

export default function MiniSudokuGame({ bestScore = 0, onGameReward }) {
  const { celebrate } = useCelebration()

  const [size, setSize] = useState(4)
  const [boardData, setBoardData] = useState(() => generateSudoku(4))
  const [grid, setGrid] = useState(() => boardData.puzzle.map((r) => [...r]))
  const [selected, setSelected] = useState(null) // [r, c]
  const [wrongCellKey, setWrongCellKey] = useState('')
  const [hintsLeft, setHintsLeft] = useState(2)
  const [mistakes, setMistakes] = useState(0)
  const [elapsedSec, setElapsedSec] = useState(0)
  const [solvedInfo, setSolvedInfo] = useState(null)

  const [localBest, setLocalBest] = useState(() => Number(localStorage.getItem('sb_sudoku_best') || 0))

  useEffect(() => {
    if (solvedInfo) return undefined
    const timer = setInterval(() => setElapsedSec((s) => s + 1), 1000)
    return () => clearInterval(timer)
  }, [solvedInfo])

  const startNewPuzzle = useCallback((nextSize = size) => {
    const next = generateSudoku(nextSize)
    setSize(nextSize)
    setBoardData(next)
    setGrid(next.puzzle.map((r) => [...r]))
    setSelected(null)
    setWrongCellKey('')
    setHintsLeft(2)
    setMistakes(0)
    setElapsedSec(0)
    setSolvedInfo(null)
  }, [size])

  const checkSolved = useCallback(
    (nextGrid, nextMistakes) => {
      for (let r = 0; r < boardData.size; r += 1) {
        for (let c = 0; c < boardData.size; c += 1) {
          if (nextGrid[r][c] !== boardData.solution[r][c]) return
        }
      }
      const modeBonus = boardData.size === 6 ? 240 : 140
      const score = Math.max(60, modeBonus - nextMistakes * 15 - elapsedSec)
      const best = Math.max(bestScore, localBest, score)
      localStorage.setItem('sb_sudoku_best', String(best))
      setLocalBest(best)
      setSolvedInfo({ score, xpEarned: 25 })
      celebrate({ xp: 25, label: `Mini Sudoku (${boardData.size}×${boardData.size}) Solved!` })
      focusApi
        .rewardGame('mini_sudoku', score, 25, getLocalDateStr())
        .then((res) => onGameReward?.(res))
        .catch(() => {})
    },
    [boardData, elapsedSec, bestScore, localBest, celebrate, onGameReward],
  )

  const enterNumber = useCallback(
    (num) => {
      if (solvedInfo || !selected) return
      const [r, c] = selected
      if (boardData.fixed[r][c]) return

      if (num === 0) {
        setGrid((prev) => prev.map((row, ri) => (ri === r ? row.map((v, ci) => (ci === c ? 0 : v)) : row)))
        setWrongCellKey('')
        return
      }

      if (num > boardData.size) return

      const isRight = boardData.solution[r][c] === num
      const nextGrid = grid.map((row, ri) => (ri === r ? row.map((v, ci) => (ci === c ? num : v)) : row))
      setGrid(nextGrid)

      if (!isRight) {
        const nextMistakes = mistakes + 1
        setMistakes(nextMistakes)
        setWrongCellKey(`${r}-${c}-${Date.now()}`)
      } else {
        setWrongCellKey('')
        checkSolved(nextGrid, mistakes)
      }
    },
    [solvedInfo, selected, boardData, grid, mistakes, checkSolved],
  )

  useEffect(() => {
    const onKey = (e) => {
      if (solvedInfo) return
      if (e.key >= '1' && e.key <= String(boardData.size)) {
        enterNumber(Number(e.key))
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        enterNumber(0)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [boardData.size, enterNumber, solvedInfo])

  const useHint = () => {
    if (solvedInfo || hintsLeft <= 0) return
    let target = selected
    if (!target || boardData.fixed[target[0]][target[1]] || grid[target[0]][target[1]] === boardData.solution[target[0]][target[1]]) {
      target = null
      for (let r = 0; r < boardData.size && !target; r += 1) {
        for (let c = 0; c < boardData.size; c += 1) {
          if (grid[r][c] !== boardData.solution[r][c]) {
            target = [r, c]
            break
          }
        }
      }
    }
    if (!target) return
    const [tr, tc] = target
    const ans = boardData.solution[tr][tc]
    const nextGrid = grid.map((row, ri) => (ri === tr ? row.map((v, ci) => (ci === tc ? ans : v)) : row))
    setGrid(nextGrid)
    setSelected([tr, tc])
    setHintsLeft((h) => h - 1)
    setWrongCellKey('')
    checkSolved(nextGrid, mistakes)
  }

  const selectedVal = selected ? grid[selected[0]][selected[1]] : 0

  return (
    <div className="mini-game-wrap">
      <div className="flex-between" style={{ marginBlockEnd: '0.9rem', gap: '0.6rem' }}>
        <div className="flex-row">
          <button
            type="button"
            className={`btn btn-sm ${size === 4 ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => startNewPuzzle(4)}
          >
            Easy (4×4)
          </button>
          <button
            type="button"
            className={`btn btn-sm ${size === 6 ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => startNewPuzzle(6)}
          >
            Challenge (6×6)
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={hintsLeft <= 0 || Boolean(solvedInfo)}
            onClick={useHint}
          >
            <Lightbulb size={14} aria-hidden="true" />
            <span>Hint ({hintsLeft})</span>
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => startNewPuzzle(size)}>
            <RotateCcw size={14} aria-hidden="true" />
            <span>New Puzzle</span>
          </button>
        </div>

        <div className="flex-row">
          <span className="badge badge-neutral tabular">Time: {elapsedSec}s</span>
          <span className={`badge ${mistakes > 0 ? 'badge-warning' : 'badge-neutral'} tabular`}>
            Mistakes: {mistakes}
          </span>
          <span className="badge badge-sage tabular">
            Best: {Math.max(bestScore, localBest, solvedInfo?.score || 0)}
          </span>
        </div>
      </div>

      {solvedInfo ? (
        <div className="alert alert-success flex-between" role="status">
          <span className="flex-row">
            <Sparkles size={16} aria-hidden="true" />
            <strong>Puzzle Solved!</strong> Score: <strong className="tabular">{solvedInfo.score}</strong> · +
            {solvedInfo.xpEarned} XP awarded!
          </span>
          <button type="button" className="btn btn-sage btn-sm" onClick={() => startNewPuzzle(size)}>
            Play Another
          </button>
        </div>
      ) : null}

      <div className="sudoku-layout">
        <div
          className={`sudoku-board sudoku-${boardData.size}`}
          role="grid"
          aria-label={`Mini Sudoku ${boardData.size} by ${boardData.size}`}
        >
          {grid.map((row, r) =>
            row.map((val, c) => {
              const isFixed = boardData.fixed[r][c]
              const isSelected = selected && selected[0] === r && selected[1] === c
              const isPeer = selected && (selected[0] === r || selected[1] === c)
              const isMatch = val > 0 && selectedVal > 0 && val === selectedVal && !isSelected
              const isWrong = val > 0 && !isFixed && val !== boardData.solution[r][c]
              const shouldShake = wrongCellKey.startsWith(`${r}-${c}-`)
              const boxBottom = (r + 1) % boardData.boxRows === 0 && r + 1 < boardData.size
              const boxRight = (c + 1) % boardData.boxCols === 0 && c + 1 < boardData.size

              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  className={[
                    'sudoku-cell',
                    'tabular',
                    isFixed ? 'fixed' : 'editable',
                    isSelected ? 'selected' : '',
                    isPeer && !isSelected ? 'peer' : '',
                    isMatch ? 'match' : '',
                    isWrong ? 'wrong' : '',
                    shouldShake ? 'sudoku-cell-shake' : '',
                    boxBottom ? 'box-bottom' : '',
                    boxRight ? 'box-right' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  aria-label={`Row ${r + 1} Column ${c + 1}, value ${val || 'empty'}`}
                  onClick={() => setSelected([r, c])}
                >
                  {val || ''}
                </button>
              )
            }),
          )}
        </div>

        <div className="sudoku-pad">
          <p className="muted-caption" style={{ margin: 0, textAlign: 'center' }}>
            {selected
              ? boardData.fixed[selected[0]][selected[1]]
                ? 'Fixed clue — pick an empty tile'
                : `Selected R${selected[0] + 1} C${selected[1] + 1} — tap a number:`
              : 'Tap any cell on the board'}
          </p>
          <div className="sudoku-num-row">
            {Array.from({ length: boardData.size }, (_, idx) => idx + 1).map((num) => (
              <button
                key={num}
                type="button"
                className="btn btn-secondary sudoku-num-btn tabular"
                disabled={!selected || boardData.fixed[selected[0]][selected[1]] || Boolean(solvedInfo)}
                onClick={() => enterNumber(num)}
              >
                {num}
              </button>
            ))}
            <button
              type="button"
              className="btn btn-secondary sudoku-num-btn"
              title="Clear cell"
              aria-label="Clear selected cell"
              disabled={!selected || boardData.fixed[selected[0]][selected[1]] || Boolean(solvedInfo)}
              onClick={() => enterNumber(0)}
            >
              <Eraser size={15} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
