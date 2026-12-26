import { useCallback, useEffect, useRef, useState } from 'react';
import { DIRS, newGame, step } from '../../utils/snakeGame';

const COLS = 15;
const ROWS = 11;
const BEST_KEY = 'mk_snake_best';
const SWIPE_PX = 18;
const STEP_MS = 185; // time per move at the start (bigger = slower)
const STEP_MIN_MS = 110; // never faster than this

const readBest = () => { try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch { return 0; } };
const saveBest = (n) => { try { localStorage.setItem(BEST_KEY, String(n)); } catch { /* storage may be unavailable */ } };

/**
 * Dotted-grid snake for the "order placed" page. Swipe or arrow keys / WASD; the snake takes the tab colour.
 * Just a time-pass: nothing is sent to the server.
 */
const SnakeGame = ({ color = '#3E5A44', title = 'Play while you wait' }) => {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const game = useRef(newGame(COLS, ROWS));
  const want = useRef(null);
  const [status, setStatus] = useState('idle'); // idle | playing | over
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(readBest);
  const [cell, setCell] = useState(22);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const w = COLS * cell;
    const h = ROWS * cell;
    if (canvas.width !== w * dpr) { canvas.width = w * dpr; canvas.height = h * dpr; }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const g = game.current;
    ctx.fillStyle = '#cbd5e1';
    for (let y = 0; y < ROWS; y += 1) {
      for (let x = 0; x < COLS; x += 1) {
        ctx.beginPath();
        ctx.arc(x * cell + cell / 2, y * cell + cell / 2, cell * 0.085, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = color;
    if (g.food) {
      ctx.globalAlpha = 0.28;
      ctx.beginPath();
      ctx.arc(g.food.x * cell + cell / 2, g.food.y * cell + cell / 2, cell * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(g.food.x * cell + cell / 2, g.food.y * cell + cell / 2, cell * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
    const len = g.snake.length;
    g.snake.forEach((s, i) => {
      const r = cell * Math.max(0.2, 0.44 - (0.24 * i) / Math.max(len - 1, 1));
      ctx.beginPath();
      ctx.arc(s.x * cell + cell / 2, s.y * cell + cell / 2, r, 0, Math.PI * 2);
      ctx.fill();
    });
    const head = g.snake[0];
    ctx.fillStyle = '#fff';
    const side = { x: -g.dir.y, y: g.dir.x };
    [-1, 1].forEach((k) => {
      ctx.beginPath();
      ctx.arc(
        head.x * cell + cell / 2 + g.dir.x * cell * 0.14 + side.x * k * cell * 0.15,
        head.y * cell + cell / 2 + g.dir.y * cell * 0.14 + side.y * k * cell * 0.15,
        cell * 0.07, 0, Math.PI * 2,
      );
      ctx.fill();
    });
  }, [cell, color]);

  // fit the board to the card
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return undefined;
    const fit = () => setCell(Math.max(12, Math.floor(Math.min(el.clientWidth, 520) / COLS)));
    fit();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fit) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, []);

  useEffect(() => { draw(); }, [draw, status]);

  const finish = useCallback((final) => {
    setStatus('over');
    setBest((b) => { if (final > b) { saveBest(final); return final; } return b; });
  }, []);

  // game loop: gets a little faster with every dot eaten
  useEffect(() => {
    if (status !== 'playing') return undefined;
    let timer;
    const tick = () => {
      if (!document.hidden) {
        const next = step(game.current, want.current);
        want.current = null;
        game.current = next;
        setScore(next.score);
        draw();
        if (next.over) { finish(next.score); return; }
      }
      timer = setTimeout(tick, Math.max(STEP_MIN_MS, STEP_MS - game.current.score * 3));
    };
    timer = setTimeout(tick, STEP_MS);
    return () => clearTimeout(timer);
  }, [status, draw, finish]);

  const start = useCallback(() => {
    game.current = newGame(COLS, ROWS);
    want.current = null;
    setScore(0);
    setStatus('playing');
  }, []);

  const steer = useCallback((name) => { want.current = DIRS[name]; }, []);

  // keyboard (only while playing, so the page scrolls normally otherwise)
  useEffect(() => {
    const map = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right' };
    const onKey = (e) => {
      if (status !== 'playing' || !map[e.key]) return;
      e.preventDefault();
      steer(map[e.key]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [status, steer]);

  // swipe / drag (touch and mouse)
  const origin = useRef(null);
  const onPointerDown = (e) => { origin.current = { x: e.clientX, y: e.clientY }; };
  const onPointerMove = (e) => {
    if (status !== 'playing' || !origin.current) return;
    const dx = e.clientX - origin.current.x;
    const dy = e.clientY - origin.current.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_PX) return;
    steer(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
    origin.current = { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = () => { origin.current = null; };

  return (
    <section data-testid="snake-game" className="bg-white rounded-[28px] p-4 border border-slate-100/60 shadow-lg max-w-md w-full relative z-10">
      <div className="flex items-center justify-between mb-2 px-1">
        <h3 className="text-[13px] font-black text-slate-800">{title}</h3>
        <div className="text-[11px] font-black text-slate-500 tabular-nums">
          Score <span data-testid="snake-score" style={{ color }}>{score}</span>
          <span className="mx-1.5 text-slate-300">|</span>
          Best <span data-testid="snake-best">{best}</span>
        </div>
      </div>
      <div ref={wrapRef} className="relative mx-auto" style={{ width: '100%' }}>
        <canvas
          ref={canvasRef}
          data-testid="snake-canvas"
          className="block mx-auto rounded-2xl bg-slate-50"
          style={{ width: COLS * cell, height: ROWS * cell, touchAction: 'none' }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onPointerLeave={onPointerUp}
        />
        {status !== 'playing' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-2xl bg-white/70 backdrop-blur-[1px]">
            {status === 'over' && <p className="text-[13px] font-black text-slate-800" data-testid="snake-over">Game over - score {score}</p>}
            <button
              type="button"
              data-testid="snake-start"
              onClick={start}
              className="px-6 py-2.5 rounded-full text-white text-[12px] font-black uppercase tracking-widest shadow-md active:scale-95 transition-transform"
              style={{ backgroundColor: color }}
            >
              {status === 'over' ? 'Play again' : 'Tap to play'}
            </button>
            {status === 'idle' && <p className="text-[11px] font-semibold text-slate-500">Swipe or use arrow keys to steer</p>}
          </div>
        )}
      </div>
    </section>
  );
};

export default SnakeGame;
