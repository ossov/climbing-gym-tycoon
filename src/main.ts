import { createLocalSession } from './net/session';
import { loadSolo, writeSolo } from './net/saves';
import { openingDay } from './sim/game';
import { createUi } from './ui/createUi';
import { createWorld } from './world/createWorld';
import { portrait } from './world/people';
import { GYM_LAYOUT } from './world/layout';

function element(id: string): HTMLElement {
  const found = document.getElementById(id);
  if (!found) throw new Error('Missing #' + id);
  return found;
}

const session = createLocalSession(GYM_LAYOUT, 73, loadSolo() ?? openingDay(GYM_LAYOUT, 73), writeSolo);
const world = createWorld(element('world'), GYM_LAYOUT);
const ui = createUi(element('ui'), session, GYM_LAYOUT, world, portrait);

window.addEventListener('pagehide', () => { void session.save(); });
let previous = performance.now();
function frame(now: number) {
  const dt = Math.max(0,now-previous)/1000;
  previous = now;
  session.advance(dt);
  world.render(session.state,dt);
  ui.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
