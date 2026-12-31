import type { Activity, GameState, GymLayout, PlayerId, Speed } from '../shared/contract';
import type { GameSession } from '../net/session';
import { clockAt } from '../sim/clock';
import './ui.css';

const SPEEDS: { speed: Speed; label: string }[] = [
  { speed: 0, label: 'Pause' },
  { speed: 1, label: '1×' },
  { speed: 2, label: '2×' },
  { speed: 4, label: '4×' },
];
const ACTIVITY_LABELS: Record<Activity, string> = {
  walking: 'Walking',
  checkingIn: 'Checking in',
  climbing: 'Climbing',
  resting: 'Resting',
};

export interface GameUi {
  render(state: Readonly<GameState>): void;
  selectCustomer(id: number | null): void;
}

export function createUi(root: HTMLElement, session: GameSession, layout: GymLayout, playerId: PlayerId): GameUi {
  root.innerHTML = `
    <header class="bar">
      <strong data-ref="clock"></strong>
      <span data-ref="cash"></span>
      <span data-ref="visitors"></span>
      <label>Day pass $<input data-ref="price" type="number" min="0" step="1" /></label>
      <div data-ref="speeds" role="group" aria-label="Game speed"></div>
    </header>
    <aside class="profile" data-ref="profile" hidden>
      <strong data-ref="name"></strong>
      <span data-ref="activity"></span>
    </aside>`;
  const ref = <T extends HTMLElement = HTMLElement>(name: string): T => {
    const element = root.querySelector<T>(`[data-ref="${name}"]`);
    if (!element) throw new Error(`Missing UI element: ${name}`);
    return element;
  };

  const clock = ref('clock');
  const cash = ref('cash');
  const visitors = ref('visitors');
  const profile = ref('profile');
  const name = ref('name');
  const activity = ref('activity');
  const price = ref<HTMLInputElement>('price');
  price.value = String(session.state.dayPassPrice);
  price.addEventListener('change', () => {
    if (price.value !== '') session.send({ type: 'setDayPassPrice', playerId, price: price.valueAsNumber });
    price.value = String(session.state.dayPassPrice);
  });

  const speedButtons = SPEEDS.map(({ speed, label }) => {
    const button = document.createElement('button');
    button.textContent = label;
    button.addEventListener('click', () => session.send({ type: 'setSpeed', playerId, speed }));
    ref('speeds').append(button);
    return { speed, button };
  });

  let selectedId: number | null = null;
  return {
    selectCustomer(id) {
      selectedId = id;
    },
    render(state) {
      const { day, hour, minute } = clockAt(state.tick);
      clock.textContent = `Day ${day}, ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
      cash.textContent = `$${state.cash.toLocaleString('en-US')}`;
      visitors.textContent = `${state.customers.length} in the gym`;
      for (const { speed, button } of speedButtons) button.setAttribute('aria-pressed', String(speed === state.speed));

      const customer = state.customers.find((c) => c.id === selectedId);
      profile.hidden = !customer;
      if (customer) {
        const place = layout.zones.find((z) => z.id === customer.zoneId)?.name ?? 'Exit';
        name.textContent = customer.name;
        activity.textContent = `${ACTIVITY_LABELS[customer.activity]} · ${place}`;
      }
    },
  };
}
