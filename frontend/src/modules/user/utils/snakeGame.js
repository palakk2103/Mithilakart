// Pure rules of the order-page snake game (no React, no canvas) so they can be tested on their own.
export const DIRS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const same = (a, b) => a.x === b.x && a.y === b.y;
export const isReverse = (a, b) => a.x + b.x === 0 && a.y + b.y === 0;

export const spawnFood = (cols, rows, snake, rand = Math.random) => {
  const free = [];
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      if (!snake.some((s) => s.x === x && s.y === y)) free.push({ x, y });
    }
  }
  if (!free.length) return null; // the board is full: the player has won
  return free[Math.floor(rand() * free.length)];
};

export const newGame = (cols, rows, rand = Math.random) => {
  const y = Math.floor(rows / 2);
  const x = Math.floor(cols / 3);
  const snake = [{ x: x + 1, y }, { x, y }, { x: x - 1, y }]; // head first, moving right
  return { cols, rows, snake, dir: DIRS.right, food: spawnFood(cols, rows, snake, rand), score: 0, over: false };
};

/** One tick. `want` is the direction asked for since the last tick (a reversal is ignored). */
export const step = (state, want, rand = Math.random) => {
  if (state.over) return state;
  const dir = want && !isReverse(want, state.dir) ? want : state.dir;
  const head = { x: state.snake[0].x + dir.x, y: state.snake[0].y + dir.y };
  if (head.x < 0 || head.y < 0 || head.x >= state.cols || head.y >= state.rows) return { ...state, dir, over: true };
  const eats = state.food && same(head, state.food);
  // the tail cell is free again this tick unless the snake grows
  const body = eats ? state.snake : state.snake.slice(0, -1);
  if (body.some((s) => same(s, head))) return { ...state, dir, over: true };
  const snake = [head, ...body];
  if (!eats) return { ...state, dir, snake };
  const food = spawnFood(state.cols, state.rows, snake, rand);
  return { ...state, dir, snake, food, score: state.score + 1, over: food === null };
};
