import { mountGameApp } from './apps/gameApp';
import { mountLeaderboardApp } from './apps/leaderboardApp';

const root = document.querySelector<HTMLElement>('#app');
if (!root) {
  throw new Error('Missing #app root');
}

const params = new URLSearchParams(window.location.search);
const mode = params.get('mode');

const teardown =
  mode === 'leaderboard' ? mountLeaderboardApp(root) : mountGameApp(root);

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    teardown();
  });
}