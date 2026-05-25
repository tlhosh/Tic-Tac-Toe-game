import { useReducer, useState, useEffect, useRef, useCallback } from "react";
import { FaTimes, FaRegCircle } from "react-icons/fa";
import { X, Circle } from "lucide-react";
import { User } from "lucide-react";
import { FaUserCircle } from "react-icons/fa";
import { Bot } from "lucide-react";
import { FaRobot } from "react-icons/fa";
import { Undo2, RotateCcw, RefreshCw } from "lucide-react"


const WINNING_squares = [
  [0,1,2],[3,4,5],[6,7,8],
  [0,3,6],[1,4,7],[2,5,8],
  [0,4,8],[2,4,6],
];

function checkWinner(board) {
  for (const [a,b,c] of WINNING_squares) {
    if (board[a] && board[a] === board[b] && board[a] === board[c])
      return { winner: board[a], line: [a,b,c] };
  }
  if (board.every(Boolean)) return { winner: "draw", line: [] };
  return null;
}

function getBestMove(board, AIspot, gamerSpot) {
  const empty = board.map((v,i) => v ? null : i).filter(i => i !== null);
 
  for (const i of empty) {
    const b = [...board]; b[i] = AIspot;
    if (checkWinner(b)?.winner === AIspot) return i;
  }

  for (const i of empty) {
    const b = [...board]; b[i] = gamerSpot;
    if (checkWinner(b)?.winner === gamerSpot) return i;
  }

  if (empty.includes(4)) return 4;

  const corners = [0,2,6,8].filter(i => empty.includes(i));
  if (corners.length) return corners[Math.floor(Math.random()*corners.length)];
  return empty[Math.floor(Math.random()*empty.length)];
}


const initialState = {
  board: Array(9).fill(null),
  currentPlayer: "X",
  result: null,
  winLine: [],
  history: [Array(9).fill(null)],
  historyStep: 0,
  scores: { X: 0, O: 0, draw: 0 },
};

function reducer(state, action) {
  switch (action.type) {
    case "MAKE_MOVE": {
      const { index } = action;
      if (state.board[index] || state.result) return state;
      const board = [...state.board];
      board[index] = state.currentPlayer;
      const outcome = checkWinner(board);
      const newHistory = state.history.slice(0, state.historyStep + 1);
      newHistory.push(board);
      const scores = { ...state.scores };
      if (outcome) {
        if (outcome.winner === "Draw") scores.draw += 1;
        else scores[outcome.winner] += 1;
      }
      return {
        ...state,
        board,
        currentPlayer: state.currentPlayer === "X" ? "O" : "X",
        result: outcome,
        winLine: outcome?.line ?? [],
        history: newHistory,
        historyStep: newHistory.length - 1,
        scores,
      };
    }
    case "RESET": {
      return {
        ...state,
        board: Array(9).fill(null),
        currentPlayer: "X",
        result: null,
        winLine: [],
        history: [Array(9).fill(null)],
        historyStep: 0,
      };
    }
    case "UNDO": {
      if (state.historyStep < 1) return state;
      const step = state.historyStep - 1;
      const board = state.history[step];
      const scores = { ...state.scores };
      if (state.result) {
        if (state.result.winner === "DRAW") scores.draw = Math.max(0, scores.draw - 1);
        else scores[state.result.winner] = Math.max(0, scores[state.result.winner] - 1);
      }
      return {
        ...state,
        board,
        currentPlayer: step % 2 === 0 ? "X" : "O",
        result: checkWinner(board),
        winLine: checkWinner(board)?.line ?? [],
        historyStep: step,
        scores,
      };
    }
    case "FORWARD": {
      const { step } = action;
      const board = state.history[step];
      return {
        ...state,
        board,
        currentPlayer: step % 2 === 0 ? "X" : "O",
        result: checkWinner(board),
        winLine: checkWinner(board)?.line ?? [],
        historyStep: step,
      };
    }
    case "RESET_SCORES":
      return { ...state, scores: { X: 0, O: 0, draw: 0 } };
    default:
      return state;
  }
}


function Cell({ value, index, onClick, isWin, disabled }) {
  return (
    <button
      className= {`cell ${value ? "filled":"empty"} ${isWin ? "win-cell" :""} ${disabled ? "disabled" :""}`}
      onClick={
        () => onClick(index)
      }
      disabled={
        disabled || !!value
      }
      aria-label={
        value ? `${value} at cell ${index+1}` : `Empty cell ${index+1}`
      }
    >
      {value && (
        <span className={`mark mark-${value}`}>{value}</span>
      )}
    </button>
  );
}

function StatusBanner({ result, currentPlayer, names, mode, AIspot }) {
  if (!result) {
    const name = currentPlayer === "X" ? names.X : names.O;
    const isAiTurn = mode === "ai" && currentPlayer === AIspot;
    return (
      <div className="status">
        <span className="status-dot" data-player={currentPlayer} />
        <span>{isAiTurn ? "AI is thinking…" : `${name}'s turn`}

        </span>
      </div>
    );
  }
  if (result.winner === "draw") return <div className="status result draw">It's a draw!</div>;
  const winnerName = result.winner === "X" ? names.X : names.O;
  return <div className="status result win">{winnerName} wins!</div>;
}


export default function TicTacToe() {
  const [state, dispatch] = useReducer(reducer, initialState);
  const [mode, setMode] = useState(null);
  const [names, setNames] = useState({ X: "Player 1", O: "Player 2" });
  const [nameInput, setNameInput] = useState({ X: "", O: "" });
  const [AIspot] = useState("O");
  const [aiThinking, setAiThinking] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [timer, setTimer] = useState(10);
  const timerRef = useRef(null);

  const gamerSpot = AIspot === "O" ? "X" : "O";

  const isAiTurn = mode === "ai" && state.currentPlayer === AIspot && !state.result;


  useEffect(() => {
    if (!mode || state.result || isAiTurn || aiThinking) {
      clearInterval(timerRef.current);
      return;
    }
    setTimer(10);
    timerRef.current = setInterval(() => {
      setTimer(t => {
        if (t <= 1) {
          clearInterval(timerRef.current);
          dispatch({ type: "MAKE_MOVE", index: state.board.findIndex(v => !v) });
          return 10;
        }
        return t - 1;
      });
    }, 
  1000);
    return () => clearInterval(timerRef.current);
  }, [state.currentPlayer, mode, state.result]);

 
  useEffect(() => {
    if (!isAiTurn || aiThinking) return;
    setAiThinking(true);
    const timeout = setTimeout(() => {
      const move = getBestMove(state.board, AIspot, gamerSpot);
      if (move !== undefined && move !== null) dispatch({ type: "MAKE_MOVE", index: move });
      setAiThinking(false);
    }, 600);
    return () => clearTimeout(timeout);
  }, [isAiTurn, state.board]);

  const handleCellClick = useCallback((index) => {
    if (isAiTurn || aiThinking) return;
    dispatch({ type: "MAKE_MOVE", index });
    clearInterval(timerRef.current);
  }, [isAiTurn, aiThinking]);

  const handleReset = () => {
    dispatch({ type: "RESET" });
    setShowHistory(false);
  };

  const handleUndo = () => {
    const steps = mode === "ai" ? 2 : 1;
    for (let i = 0; i < steps; i++) dispatch({ type: "UNDO" });
  };

  const startGame = (selectedMode) => {
    const finalNames = {
      X: nameInput.X.trim() || (selectedMode === "ai" ? "You" : "Player 1"),
      O: nameInput.O.trim() || (selectedMode === "ai" ? "AI" : "Player 2"),
    };
    setNames(finalNames);
    setMode(selectedMode);
    dispatch({ type: "RESET" });
  };

  
  if (!mode) {
    return (
      <div className="app">
        <div className="menu-card">
          <div className="logo">
            <span className="logo-x"> <FaTimes/>  </span>
            <span className="logo-o"> <FaRegCircle/> </span>
          </div>
          <h1 className="title">Tic Tac Toe</h1>
          <p className="subtitle">choose your mode</p>

          <div className="name-inputs">
            <label>
              <span>Player X name</span>
              <input
                value={nameInput.X}
                onChange={e => setNameInput(n => ({ ...n, X: e.target.value }))}
                placeholder="e.g. Rose"
                maxLength={12}
              />
            </label>
            <label>
              <span>Player O name</span>
              <input
                value={nameInput.O}
                onChange={e => setNameInput(n => ({ ...n, O: e.target.value }))}
                placeholder="e.g. Lily"
                maxLength={12}
              />
            </label>
          </div>

          <div className="mode-buttons">
            <button className="mode-btn friend" onClick={() => startGame("friend")}>
              <span className="mode-icon"> <User size={32}/> </span>
              <span className="mode-label">Play with Friend</span>
              <span className="mode-sub">2 players, same device</span>
            </button>
            <button className="mode-btn ai" onClick={() => startGame("ai")}>
              <span className="mode-icon"> <Bot size={32}/> </span>
              <span className="mode-label">Play vs AI</span>
              <span className="mode-sub">You are X, AI is O</span>
            </button>
          </div>
        </div>

        <Style />
      </div>
    );
  }


  const cellDisabled = !!state.result || (mode === "ai" && state.currentPlayer === AIspot);

  return (
    <div className="app">
      <div className="game-container">
      
        <div className="game-header">
          <button className="back-btn" onClick={() => { setMode(null); dispatch({ type: "RESET" }); }}>menu</button>
          <div className="header-title">
            <span className="logo-x small"><FaTimes/> </span>
            <span className="logo-o small"> <FaRegCircle/> </span>
          </div>
          <button className="history-toggle" onClick={() => setShowHistory(h => !h)}>
            {showHistory ? "hide log" : "move log"}
          </button>
        </div>

        
        <div className="scoreboard">
          <div className="score-item">
            <span className="score-name score-x">{names.X}</span>
            <span className="score-val">{state.scores.X}</span>
          </div>
          <div className="score-item draw">
            <span className="score-name">draws</span>
            <span className="score-val">{state.scores.draw}</span>
          </div>
          <div className="score-item">
            <span className="score-name score-o">{names.O}</span>
            <span className="score-val">{state.scores.O}</span>
          </div>
        </div>

     
        <StatusBanner
          result={state.result}
          currentPlayer={state.currentPlayer}
          names={names}
          mode={mode}
          AIspot={AIspot} 
        />

        
        {!state.result && !(isAiTurn) && (
          <div className="timer-wrap">
            <div className="timer-bar" style={
              { width: `${(timer/10)*100}%`,
               backgroundColor: timer <= 3 ? "#e8728a" : "#c9a0dc" }
               } />
            <span className="timer-label">{timer}s</span>
          </div>
        )}

       
        <div className="board" role="grid">
          {state.board.map((val, i) => (
            <Cell
              key={i}
              value={val}
              index={i}
              onClick={handleCellClick}
              isWin={state.winLine.includes(i)}
              disabled={cellDisabled}
            />
          ))}
        </div>

       
        <div className="controls">
          <button className="ctrl-btn" onClick={handleUndo} disabled={state.historyStep < (mode === "ai" ? 2 : 1)}>
           <Undo2 size={24} />
          </button>
          <button className="ctrl-btn primary" onClick={handleReset}>
           <RotateCcw size={24} />
          </button>
          <button className="ctrl-btn danger" onClick={() => { dispatch({ type: "RESET_SCORES" }); handleReset(); }}>
           <RefreshCw size={24} />
          </button>
        </div>

       
        {showHistory && (
          <div className="history-panel">
            <p className="history-title">move history</p>
            <div className="history-list">
              {state.history.map((_, step) => (
                <button
                  key={step}
                  className={`history-btn ${step === state.historyStep ? "active" : ""}`}
                  onClick={() => dispatch({ type: "TIME_TRAVEL", step })}
                >
                  {step === 0 ? "start" : `move ${step}`}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <Style />
    </div>
  );
}


function Style() {
  return (
    <style>{`
      @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400&family=DM+Sans:wght@300;400;500&display=swap');

      *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

      .app {
        min-height: 100vh;
        background: linear-gradient(135deg, #fce8f3 0%, #f5e6ff 40%, #e8f0ff 100%);
        display: flex;
        align-items: center;
        justify-content: center;
        font-family: 'DM Sans', sans-serif;
        padding: 1rem;
      }

     
      .menu-card {
        background: rgba(255,255,255,0.72);
        backdrop-filter: blur(20px);
        border: 1px solid rgba(255,255,255,0.9);
        border-radius: 32px;
        padding: 3rem 2.5rem;
        width: 100%;
        max-width: 420px;
        text-align: center;
        box-shadow: 0 8px 48px rgba(201,160,220,0.18);
      }

      .logo { display: flex; justify-content: center; gap: 0.5rem; margin-bottom: 1rem; }
      .logo-x { font-family: 'Cormorant Garamond', serif; font-size: 2.5rem; color: #c9a0dc; font-weight: 600; }
      .logo-o { font-family: 'Cormorant Garamond', serif; font-size: 2.5rem; color: #e8728a; font-weight: 600; }
      .logo-x.small, .logo-o.small { font-size: 1.4rem; }

      .title {
        font-family: 'Cormorant Garamond', serif;
        font-size: 2.2rem;
        font-weight: 600;
        color: #4a2060;
        letter-spacing: 0.02em;
        margin-bottom: 0.25rem;
      }
      .subtitle { font-size: 0.85rem; color: #a080c0; letter-spacing: 0.12em; text-transform: lowercase; margin-bottom: 2rem; }

      .name-inputs { display: flex; flex-direction: column; gap: 0.75rem; margin-bottom: 1.75rem; text-align: left; }
      .name-inputs label { display: flex; flex-direction: column; gap: 0.3rem; }
      .name-inputs span { font-size: 0.78rem; color: #a080c0; letter-spacing: 0.08em; font-weight: 500; }
      .name-inputs input {
        padding: 0.6rem 1rem;
        border: 1.5px solid rgba(201,160,220,0.4);
        border-radius: 14px;
        font-family: inherit;
        font-size: 0.95rem;
        background: rgba(255,255,255,0.8);
        color: #4a2060;
        outline: none;
        transition: border-color 0.2s;
      }
      .name-inputs input:focus { border-color: #c9a0dc; }
      .name-inputs input::placeholder { color: #c0a8d8; }

      .mode-buttons { display: flex; flex-direction: column; gap: 0.85rem; }
      .mode-btn {
        display: flex; align-items: center; gap: 1rem;
        padding: 1rem 1.4rem;
        border-radius: 18px;
        border: 1.5px solid rgba(201,160,220,0.3);
        background: rgba(255,255,255,0.7);
        cursor: pointer;
        text-align: left;
        transition: all 0.2s;
      }
      .mode-btn:hover { transform: translateY(-2px); box-shadow: 0 6px 24px rgba(201,160,220,0.25); border-color: #c9a0dc; }
      .mode-btn.ai:hover { border-color: #e8728a; }
      .mode-icon { font-size: 1.8rem; }
      .mode-label { font-size: 1rem; font-weight: 500; color: #4a2060; display: block; }
      .mode-sub { font-size: 0.75rem; color: #a080c0; display: block; }

    
      .game-container {
        background: rgba(255,255,255,0.72);
        backdrop-filter: blur(20px);
        border: 1px solid rgba(255,255,255,0.9);
        border-radius: 32px;
        padding: 2rem 2rem 2.5rem;
        width: 100%;
        max-width: 440px;
        box-shadow: 0 8px 48px rgba(201,160,220,0.18);
      }

      .game-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 1.5rem;
      }
      .back-btn, .history-toggle {
        background: none; border: 1px solid rgba(201,160,220,0.4);
        border-radius: 10px; padding: 0.3rem 0.75rem;
        font-family: inherit; font-size: 0.78rem; color: #a080c0;
        cursor: pointer; transition: all 0.2s; letter-spacing: 0.05em;
      }
      .back-btn:hover, .history-toggle:hover { background: rgba(201,160,220,0.12); color: #4a2060; }
      .header-title { display: flex; gap: 0.3rem; }

      .scoreboard {
        display: grid; grid-template-columns: 1fr auto 1fr;
        gap: 0.5rem; margin-bottom: 1.25rem;
        background: rgba(248,235,255,0.6); border-radius: 18px; padding: 0.9rem 1rem;
      }
      .score-item { display: flex; flex-direction: column; align-items: center; gap: 0.15rem; }
      .score-item.draw { border-left: 1px solid rgba(201,160,220,0.25); border-right: 1px solid rgba(201,160,220,0.25); }
      .score-name { font-size: 0.72rem; font-weight: 500; letter-spacing: 0.06em; color: #a080c0; text-transform: lowercase; }
      .score-name.score-x { color: #9966cc; }
      .score-name.score-o { color: #e8728a; }
      .score-val { font-family: 'Cormorant Garamond', serif; font-size: 1.6rem; font-weight: 600; color: #4a2060; line-height: 1; }

      .status {
        text-align: center; font-size: 0.95rem; color: #7050a0;
        margin-bottom: 1rem; height: 1.8rem; display: flex;
        align-items: center; justify-content: center; gap: 0.5rem;
        font-weight: 400; letter-spacing: 0.02em;
      }
      .status.result { font-family: 'Cormorant Garamond', serif; font-size: 1.4rem; font-weight: 600; color: #4a2060; }
      .status.win { color: #9966cc; }
      .status.draw { color: #e8728a; }
      .status-dot { width: 8px; height: 8px; border-radius: 50%; }
      .status-dot[data-player="X"] { background: #c9a0dc; }
      .status-dot[data-player="O"] { background: #e8728a; }

      .timer-wrap {
        height: 4px; background: rgba(201,160,220,0.2); border-radius: 2px;
        margin-bottom: 1.25rem; position: relative; overflow: hidden;
      }
      .timer-bar { height: 100%; border-radius: 2px; transition: width 1s linear, background-color 0.5s; }
      .timer-label {
        position: absolute; right: 0; top: 6px;
        font-size: 0.65rem; color: #a080c0; letter-spacing: 0.05em;
      }

     
      .board {
        display: grid; grid-template-columns: repeat(3, 1fr);
        gap: 10px; margin-bottom: 1.5rem;
      }

      .cell {
        aspect-ratio: 1;
        background: rgba(255,255,255,0.85);
        border: 1.5px solid rgba(201,160,220,0.35);
        border-radius: 18px;
        cursor: pointer;
        display: flex; align-items: center; justify-content: center;
        transition: all 0.18s;
        position: relative; overflow: hidden;
      }
      .cell.empty:not(.disabled):hover {
        background: rgba(248,235,255,0.95);
        border-color: #c9a0dc;
        transform: scale(1.04);
        box-shadow: 0 4px 18px rgba(201,160,220,0.3);
      }
      .cell.win-cell {
        background: linear-gradient(135deg, rgba(255,220,240,0.9), rgba(240,220,255,0.9));
        border-color: #c9a0dc;
        animation: pulse 0.6s ease;
      }
      @keyframes pulse { 0%,100%{transform:scale(1)} 50%{transform:scale(1.06)} }
      .cell.disabled { cursor: not-allowed; }
      .cell.filled { cursor: default; }

      .mark {
        font-family: 'Cormorant Garamond', serif;
        font-size: clamp(1.8rem, 6vw, 2.6rem);
        font-weight: 600;
        line-height: 1;
        animation: markIn 0.22s cubic-bezier(0.34,1.56,0.64,1);
      }
      .mark-X { color: #9966cc; }
      .mark-O { color: #e8728a; }
      @keyframes markIn { from{transform:scale(0) rotate(-15deg);opacity:0} to{transform:scale(1) rotate(0);opacity:1} }

     
      .controls { display: flex; gap: 0.6rem; }
      .ctrl-btn {
        flex: 1; padding: 0.65rem 0.5rem;
        border: 1.5px solid rgba(201,160,220,0.4);
        border-radius: 14px; background: rgba(255,255,255,0.7);
        font-family: inherit; font-size: 0.78rem; color: #7050a0;
        cursor: pointer; transition: all 0.2s; letter-spacing: 0.04em;
        white-space: nowrap;
      }
      .ctrl-btn:hover:not(:disabled) { background: rgba(248,235,255,0.9); border-color: #c9a0dc; color: #4a2060; }
      .ctrl-btn:disabled { opacity: 0.4; cursor: not-allowed; }
      .ctrl-btn.primary { background: linear-gradient(135deg, rgba(201,160,220,0.3), rgba(232,114,138,0.2)); border-color: #c9a0dc; font-weight: 500; }
      .ctrl-btn.danger { color: #e8728a; }
      .ctrl-btn.danger:hover { background: rgba(255,220,230,0.6); border-color: #e8728a; color: #c04060; }

      .history-panel {
        margin-top: 1.25rem;
        background: rgba(248,235,255,0.5);
        border-radius: 18px; padding: 1rem;
        border: 1px solid rgba(201,160,220,0.25);
      }
      .history-title { font-size: 0.72rem; letter-spacing: 0.1em; color: #a080c0; margin-bottom: 0.7rem; text-transform: lowercase; }
      .history-list { display: flex; flex-wrap: wrap; gap: 0.4rem; }
      .history-btn {
        padding: 0.3rem 0.7rem;
        border-radius: 10px; border: 1px solid rgba(201,160,220,0.35);
        background: rgba(255,255,255,0.7);
        font-family: inherit; font-size: 0.78rem; color: #7050a0;
        cursor: pointer; transition: all 0.15s;
      }
      .history-btn:hover, .history-btn.active {
        background: rgba(201,160,220,0.25); border-color: #c9a0dc; color: #4a2060;
      }
      .history-btn.active { font-weight: 500; }

     
      @media (max-width: 480px) {
        .menu-card, .game-container { padding: 1.75rem 1.25rem 2rem; border-radius: 24px; }
        .title { font-size: 1.8rem; }
        .board { gap: 7px; }
        .cell { border-radius: 14px; }
        .controls { gap: 0.4rem; }
        .ctrl-btn { font-size: 0.72rem; padding: 0.6rem 0.35rem; }
      }
    `}</style>
  );
}
