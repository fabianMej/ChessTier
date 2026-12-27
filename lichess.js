// Chess Tier for lichess.org. chess.com is handled by main_script.js.
//
// Lichess re-renders its pages with a virtual DOM, so we never add, move or
// remove nodes. Each rating element only gets an attribute with its tier, and
// the stylesheet below shows that attribute instead of the original text.

const TIER_NAMES = [
  '🔔 Bronze I', '🔔 Bronze II', '🔔 Bronze III', '🔔 Bronze IV',
  '🥄 Silver I', '🥄 Silver II', '🥄 Silver III', '🥄 Silver IV',
  '⚜ Gold I', '⚜ Gold II', '⚜ Gold III', '⚜ Gold IV',
  '⚔️ Platinum I', '⚔️ Platinum II', '⚔️ Platinum III', '⚔️ Platinum IV',
  '💎 Diamond I', '💎 Diamond II', '💎 Diamond III', '💎 Diamond IV',
  '👑 Champion I', '👑 Champion II', '👑 Champion III', '👑 Champion IV',
  '🔮 Legendary I', '🔮 Legendary II', '🔮 Legendary III', '🔮 Legendary IV',
  'Legendary 🏆 Champion', 'Mythical 🏆 Champion', '✨ Supreme Champion ✨',
];

// Lichess ratings run higher than chess.com ratings, so they need their own
// cutoffs. LIMITS[speed][i] is the first rating that is above TIER_NAMES[i].
// Taken from lichess.org/stat/rating/distribution (December 2026) so that the
// share of players per tier matches the README: 25% Bronze, 25% Silver,
// 25% Gold, 15% Platinum, 7% Diamond, 2.5% Champion, 0.5% Legendary and up.
// The bullet data stops at 2800, so the last bullet cutoff is an estimate.
const LIMITS = {
  bullet: [
    880, 995, 1080, 1160, 1240, 1320, 1400, 1480, 1560, 1645, 1735, 1830,
    1895, 1960, 2035, 2120, 2170, 2220, 2295, 2380, 2420, 2470, 2540, 2645,
    2670, 2705, 2730, 2770, 2800, 2900,
  ],
  blitz: [
    845, 970, 1060, 1135, 1215, 1290, 1360, 1430, 1505, 1575, 1650, 1725,
    1780, 1835, 1900, 1970, 2015, 2060, 2115, 2195, 2230, 2280, 2345, 2450,
    2475, 2515, 2555, 2625, 2680, 2775,
  ],
  rapid: [
    785, 910, 1000, 1075, 1145, 1210, 1280, 1350, 1420, 1490, 1560, 1635,
    1685, 1740, 1805, 1870, 1910, 1955, 2010, 2080, 2110, 2155, 2210, 2305,
    2330, 2360, 2395, 2455, 2515, 2620,
  ],
  // Also used for correspondence, which has no published distribution.
  classical: [
    995, 1105, 1190, 1270, 1340, 1400, 1455, 1510, 1560, 1610, 1665, 1730,
    1765, 1810, 1855, 1910, 1940, 1980, 2025, 2085, 2110, 2145, 2200, 2275,
    2295, 2320, 2350, 2410, 2450, 2575,
  ],
};

// Profile ratings by Lichess key. Variants and puzzles are not listed, so they
// keep their number.
const PROFILE_SPEEDS = {
  ultraBullet: 'bullet',
  bullet: 'bullet',
  blitz: 'blitz',
  rapid: 'rapid',
  classical: 'classical',
  correspondence: 'classical',
};

const STYLES = `
  [data-chesstier] { font-size: 0 !important; }
  [data-chesstier] > * { display: none !important; }
  [data-chesstier]::after {
    content: attr(data-chesstier);
    font-size: var(--chesstier-size);
    letter-spacing: normal;
    white-space: nowrap;
  }
  /* Profile sidebar: tier on its own line, games played below it. */
  .sub-ratings strong[data-chesstier] { display: block; }
  .sub-ratings strong[data-chesstier]::after { white-space: normal; }
  [data-chesstier-change] { color: #a7a6a2 !important; }
  good[data-chesstier-change] { color: #85a94e !important; }
`;

function calculateTier(ratingNum, speed) {
  const index = LIMITS[speed].findIndex((limit) => ratingNum < limit);
  return TIER_NAMES[index === -1 ? TIER_NAMES.length - 1 : index];
}

// Same formula as Lichess: initial time + 40 increments.
function getSpeed(limitSeconds, incrementSeconds) {
  const total = limitSeconds + 40 * incrementSeconds;
  if (total < 180) return 'bullet';
  if (total < 480) return 'blitz';
  if (total < 1500) return 'rapid';
  return 'classical';
}

// Reads the clock ("3+2", "½+0") rather than the name of the time control,
// because the name is translated. No clock means correspondence.
function getPageSpeed() {
  const setup = document.querySelector('.game__meta .setup');
  if (setup === null) return null;
  const clock = setup.textContent.match(/^\s*(\d+(?:\.\d+)?|[¼½¾])\+(\d+)/);
  if (clock === null) return 'classical';
  const minutes = { '¼': 0.25, '½': 0.5, '¾': 0.75 }[clock[1]] || Number(clock[1]);
  return getSpeed(minutes * 60, Number(clock[2]));
}

// Variants have their own ratings and distributions, so they are left alone.
function isVariantPage() {
  const board = document.querySelector('.round__app[class*="variant-"], main.analyse[class*="variant-"]');
  return board !== null && !board.matches('.variant-standard, .variant-fromPosition');
}

function getMiniGameSpeed(miniGame) {
  // Broadcast boards have no data-tc: they show FIDE ratings.
  if (!miniGame.dataset.tc || !miniGame.matches('.standard, .fromPosition')) return null;
  const clock = miniGame.dataset.tc.match(/^(\d+)\+(\d+)$/);
  return clock === null ? 'classical' : getSpeed(Number(clock[1]), Number(clock[2]));
}

function setLabel(node, label) {
  if (node.dataset.chesstier === label) return;
  if (node.dataset.chesstier === undefined) {
    node.style.setProperty('--chesstier-size', getComputedStyle(node).fontSize);
  }
  node.dataset.chesstier = label;
}

function clearLabel(node) {
  delete node.dataset.chesstier;
  delete node.dataset.chesstierChange;
}

function showTier(ratingNode, speed) {
  const parent = ratingNode.parentElement;
  const changeNode = parent.querySelector(':scope > good, :scope > bad');
  const text = ratingNode.textContent;
  const rating = text.match(/\d{3,4}/);
  if (speed === null || rating === null) {
    clearLabel(ratingNode);
    if (changeNode !== null) clearLabel(changeNode);
    return;
  }

  // Lichess shows the rating from before the game next to the change.
  const oldRating = Number(rating[0]);
  let newRating = oldRating;
  if (changeNode !== null) {
    const points = Number(changeNode.textContent.replace(/\D/g, ''));
    newRating += changeNode.matches('good') ? points : -points;
  }

  const tier = calculateTier(newRating, speed);
  setLabel(ratingNode, text.includes('(') ? ` (${tier})` : tier);
  if (changeNode !== null) {
    const changed = tier !== calculateTier(oldRating, speed);
    changeNode.dataset.chesstierChange = '';
    setLabel(changeNode, !changed ? '' : newRating > oldRating ? 'Promoted!' : 'Demoted.');
  }
}

// Not showTier: the change next to a profile rating is the recent progress,
// which is already included in the rating.
function showProfileTier(ratingNode) {
  const speed = PROFILE_SPEEDS[ratingNode.closest('a').dataset.perf];
  const rating = ratingNode.textContent.match(/\d{3,4}/);
  if (speed === undefined || rating === null) {
    clearLabel(ratingNode);
  } else {
    setLabel(ratingNode, calculateTier(Number(rating[0]), speed));
  }
}

function run() {
  const pageSpeed = isVariantPage() ? null : getPageSpeed();
  document.querySelectorAll('.ruser > rating, .game__meta__players .rating').forEach((node) => {
    showTier(node, pageSpeed);
  });
  document.querySelectorAll('.mini-game .rating').forEach((node) => {
    showTier(node, getMiniGameSpeed(node.closest('.mini-game')));
  });
  document.querySelectorAll('.sub-ratings a[data-perf] rating > strong').forEach(showProfileTier);
}

chrome.storage.sync.get(['useTier'], ({ useTier }) => {
  if (useTier === false) return;

  const style = document.createElement('style');
  style.textContent = STYLES;
  document.head.appendChild(style);

  // Clocks change the page many times per second, so run once per frame at most.
  let scheduled = false;
  new MutationObserver(() => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      run();
    });
  }).observe(document.body, { childList: true, subtree: true });
  run();
});
