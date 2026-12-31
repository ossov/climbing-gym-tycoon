import { createLocalSession } from './net/session';
import type { PlayerId } from './shared/contract';
import { createUi } from './ui/createUi';
import { createWorld } from './world/createWorld';
import { GYM_LAYOUT } from './world/layout';

const LOCAL_PLAYER: PlayerId = 'p1';

function element(id: string): HTMLElement {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Missing #${id}`);
  return found;
}

const session = createLocalSession(GYM_LAYOUT, Date.now());
const world = createWorld(element('world'), GYM_LAYOUT);
const ui = createUi(element('ui'), session, GYM_LAYOUT, LOCAL_PLAYER);
world.onSelectCustomer((id) => ui.selectCustomer(id));

let previous = performance.now();
function frame(now: number): void {
  const deltaSeconds = Math.max(0, now - previous) / 1000;
  previous = now;
  session.advance(deltaSeconds);
  world.render(session.state, deltaSeconds);
  ui.render(session.state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
