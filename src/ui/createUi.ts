import type { Command, GameState, GradeDisplay, GymLayout, Profile, RoomId, Speed, WorldView } from '../shared/contract';
import type { GameSession } from '../net/session';
import { clockAt } from '../sim/clock';
import { BALANCE } from '../sim/balance';
import { HOLD_COLOURS } from '../shared/palette';
import { graphic, icon, logo, tabs, type Tab } from './icons';
import { dailyCost, ROOM_RULES, topPrice } from '../sim/rooms';
import { holdType, type HoldId } from '../shared/holds';
import { climbers, control, expansion, finances, holdInventory, logbook, money, mood, pricing, profile, roomDetails, routes, setting,
  timeOf } from './views';
import { activity } from './profile';
import { crewDetail, crewList, rosterTabs } from './crews';
import './ui.css';

type Panel = Tab | 'crew' | 'settings' | 'profile' | 'route' | 'room' | 'holds' | 'game' | 'help';
const cameraHelp='<h3>Look around</h3><p>Click a room or a spot to focus on it, then turn around it. Drag with the left mouse button or one finger to orbit and tilt. Right-drag or slide two fingers to pan. Scroll or pinch to zoom. Press 0 or use Fit gym to view to recenter.</p>';
const titles: Record<Panel,string> = {
  pricing:'Day pass', routes:'Route setting', climbers:'Climbers', build:'Expand the gym', room:'New room', holds:'Hold inventory', finances:'Finances', log:'Logbook',
  crew:'Climbing crew', profile:'Climber profile', route:'Reset route', game:'My gym', settings:'Settings', help:'How to play',
};
const tabIds=Object.keys(tabs) as Tab[];
const speed: Speed[]=[0,1,2,4];
const gradeModes: Record<GradeDisplay,string> = {hover:'Hover',always:'Always',off:'Off'};
const iconButtons = [
  control('talk','talk','Hide conversations'),
  control('zoom-in','add','Zoom in'),
  control('home','center','Fit gym to view'),
  control('zoom-out','minus','Zoom out'),
];

export function createUi(root:HTMLElement, session: GameSession, layout:GymLayout, world:WorldView,
  drawPortrait:(c:CanvasRenderingContext2D,p:Profile)=>void) {
  root.innerHTML=`
  <header>
    <button data-act="game" class="brand panel" title="My gym">
      ${logo}<span><b>Highline</b><small><i class="live"></i><span id="hours">Open</span></small></span>
    </button>
    <div class="stats panel">
      <button data-act="finances" title="Gym finances"><span class="badge cash">${icon('coin',23)}</span>
        <span><small>Balance</small><b id="cash"></b></span></button>
      <button data-act="climbers" title="Climbers inside"><span class="badge people">${icon('folk',23)}</span>
        <span><small>Climbers</small><b id="visits"></b></span></button>
      <button data-act="climbers" title="Average satisfaction"><span class="badge joy">${icon('smile',23)}</span>
        <span><small>Mood</small><b id="mood"></b></span></button>
    </div>
    <div class="time panel">
      <span id="weather">${icon('sun',27)}</span>
      <span class="clock"><small id="day"></small><b id="time"></b></span>
      <div class="speeds" role="group" aria-label="Simulation speed">
      ${speed.map(n=>`<button aria-label="${n?n+'× speed':'Pause'}" data-act="speed/${n}">${n?n+'×':icon('pause',16)}</button>`).join('')}
      </div>
    </div>
    ${control('settings','gear','Settings','panel gear')}
  </header>
  <div class="tools"><div class="panel">${iconButtons[0]}</div><div class="panel">${iconButtons.slice(1).join('')}</div></div>
  <nav class="dock panel" aria-label="Manage gym">
    ${tabIds.map(key=>`<button data-act="${key}">${graphic(key)}<span>${tabs[key][0]}</span></button>`).join('')}
  </nav>
  <button data-act="log" class="live-log" title="Open the logbook">
    <span>${icon('activity',18)}<b>Gym feed</b></span>
    <span id="latest"></span>
  </button>
  <button data-act="game" class="mode">${icon(session.mode==='solo'?'save':'net',16)}<span id="status"></span></button>
  <aside hidden class="drawer panel" aria-label="Gym management">
    <div class="drawer-heading">${control('back','back','Go back')}<h2></h2>${control('close','close','Close panel')}</div>
    <div class="inside"></div>
  </aside>
  <div class="toast" hidden role="status"></div>
  <div class="offline" role="alert" hidden></div>`;
  function find<T extends HTMLElement=HTMLElement>(q:string) {return root.querySelector<T>(q)!;}
  const drawer=find('aside'), content=find('.inside'), alert=find('.toast');
  const text=(q:string,v:string)=>{const n=find(q);if(n.textContent!==v)n.textContent=v;};
  let panel:Panel|null=null,room:RoomId='kids',customer=0,routeId='',grade=0,colour='',holds:HoldId='jug',price=0,version=0;
  let dialogue=true, notification=0, lastTick=-1, lastEvent=-1, lastStatus='', lastBody='';
  let pending=false;
  let showCrews=false,crewId=0,fromCrew=false;
  function notify(message:string) {
    clearTimeout(notification);
    alert.textContent=message;alert.hidden=false;
    notification=window.setTimeout(()=>{alert.hidden=true;},3300);
  }
  try {dialogue=localStorage.getItem('highline.speech')!=='off';}catch{/* Session-only preference. */}
  function syncDialogue(){
    world.setDialogue(dialogue);
    const btn=find('[data-act=talk]');
    btn.innerHTML=icon(dialogue?'talk':'mute');
    btn.setAttribute('aria-pressed',String(dialogue));
    btn.title=(dialogue?'Hide':'Show')+' conversations';
    btn.setAttribute('aria-label',btn.title);
  }
  syncDialogue();
  let gradeDisplay:GradeDisplay='hover';
  try {
    const saved=localStorage.getItem('highline.grades');
    if(saved==='always'||saved==='off')gradeDisplay=saved;
  }catch{/* Session-only preference. */}
  world.setGradeDisplay(gradeDisplay);

  function show(next: Panel|null) {
    panel=next;
    drawer.hidden=panel===null;
    world.focusCustomer(panel==='profile'?customer:null);
    world.focusRoute(panel==='route'?routeId:null);
    const selected=panel==='profile'||panel==='crew'?'climbers':panel==='route'||panel==='holds'?'routes':panel==='room'?'build':panel;
    for(const n of root.querySelectorAll<HTMLElement>('nav button'))n.setAttribute('aria-pressed',String(n.dataset.act===selected));
    if(!panel) return;
    if(panel==='pricing') {price=session.state.dayPassPrice;version=session.state.priceVersion;}
    text('h2',titles[panel]);
    find('[data-act=back]').hidden=!['route','profile','room','holds','help','crew'].includes(panel);
    lastBody='';
    renderPanel(session.state);
    content.scrollTop=0;
  }
  function selectCustomer(id:number|null) {
    if(id===null) {show(null);return;}
    fromCrew=panel==='crew';
    customer=id;show('profile');
  }
  function selectRoute(id:string) {
    const r=session.state.routes.find(a=>a.id===id);
    if(!r)return;
    if(panel!=='route')fromCrew=panel==='crew';
    routeId=r.id;grade=r.grade;colour=r.colour;holds=r.holds;version=r.revision;
    show('route');
  }
  world.onSelectCustomer(selectCustomer);
  world.onSelectRoute(selectRoute);

  function body(s:Readonly<GameState>):string {
    switch(panel){
      case 'pricing':return pricing(price,s);
      case 'finances':return finances(s);
      case 'log':return logbook(s);
      case 'climbers':return rosterTabs(s,showCrews)+(showCrews?crewList(s):climbers(s,layout));
      case 'crew':return crewDetail(s,crewId,c=>activity(s,c,layout));
      case 'profile':return profile(s,customer,layout);
      case 'routes':return routes(s,layout);
      case 'route':return setting(s,s.routes.find(r=>r.id===routeId)!,grade,colour,holds);
      case 'holds':return holdInventory(s);
      case 'build':return expansion(s,layout);
      case 'room':return roomDetails(s,layout,room);
      case 'game':return `<div class="banner gym">${logo}<strong>Highline</strong><small>Climbing Gym Tycoon</small></div>
        <h3>${session.mode==='solo'?'Solo gym':'Shared gym · '+session.seat.toUpperCase()}</h3>
        <p>${session.mode==='solo'?'Your game saves in this browser every five seconds and when you change something. Reopen it here to resume.':'You share the clock, cash and every route. The gym pauses and saves when everyone leaves.'}</p>
        <button class="primary" data-act="save">${icon('save')} Save now</button>
        <h3>Opening hours</h3>
        <p>8 AM – 10 PM · Last entry at 9 PM. The gym keeps running through the night. Use 4× speed to reach the next day faster.</p>
        <button class="secondary" data-act="help">How to play</button>`;
      case 'settings':return `<h3>Route grades</h3>
        <div class="roster-tabs" role="group" aria-label="Route grades">
          ${Object.entries(gradeModes).map(([value,name])=>
            `<button data-act="grades/${value}" aria-pressed="${gradeDisplay===value}">${name}</button>`).join('')}
        </div>
        <button data-act="speech" class="list-item">${icon('talk')}<span>Customer dialogue</span><b>${dialogue?'On':'Off'}</b></button>
        <button data-act="home" class="list-item">${icon('center')}<span>Reset camera</span></button>
        <button data-act="game" class="list-item">${icon('save')}<span>My gym & saves</span>${icon('next',16)}</button>
        <button data-act="help" class="list-item">${icon('help')}<span>How to play</span>${icon('next',16)}</button>
        ${cameraHelp}<p>Hover over a hold to see its grade. Tap a hold to open the route. Choose Always to see grades on the walls or Off to hide them.</p>
        <h3>Keyboard shortcuts</h3><p>Space to pause or resume. Use 1, 2 or 4 for speed. Press + or − to zoom, 0 to centre, and Esc to close a panel.</p>`;
      case 'help':return `<h3>Cover the daily costs</h3>
        <p>Set admission prices and keep climbers happy. Aim to earn ${money(dailyCost(s))} plus any route costs before 10 PM.</p>
        <h3>Expand the gym</h3><p>Open Expand to add rooms. Each one brings more climbers and lets you charge more, but costs more to run.</p>
        <h3>Collect holds</h3><p>Open Routes, then Hold inventory, to buy new kinds of holds. Pick them when you reset a route. Climbers have favourites.</p>
        <h3>Watch the climbers</h3><p>Select a visitor to see today’s goal, their current project and their climbing history. Open a friend’s portrait to see what they remember, even after they leave. Under Climbers, open Crews to follow groups that meet over several days, share projects and plan weekly sessions.</p>
        <h3>Set the walls</h3><p>Select a hold or open Routes. Change a grade and choose new holds. Keep some easy climbs for beginners and harder projects for regulars.</p>
        ${cameraHelp}<p>Near walls turn translucent. Click through them to select a climber or identify furniture. Use the speech button to show or hide dialogue.</p>`;
      default:return '';
    }
  }

  function renderPanel(s:Readonly<GameState>) {
    if(!panel)return;
    const html=body(s);
    if(html===lastBody)return;
    lastBody=html;
    const scroll=content.scrollTop;
    const focused=content.contains(document.activeElement)?(document.activeElement as HTMLElement).dataset.act:null;
    content.innerHTML=html;
    content.scrollTop=scroll;
    for(const canvas of content.querySelectorAll<HTMLCanvasElement>('[data-profile]')) {
      drawPortrait(canvas.getContext('2d')!,s.profiles[Number(canvas.dataset.profile)]);
    }
    if(focused)content.querySelector<HTMLElement>('[data-act="'+focused+'"]')?.focus({preventScroll:true});
  }
  function update(force=false) {
    const s=session.state, status=(session.warning|| (session.mode==='solo'?
      session.saved?'Saved locally':'Solo game':session.seat.toUpperCase()+' · '+session.peers+'/2 online'));
    if(!force&&lastTick===s.tick&&lastEvent===s.eventId&&lastStatus===status&&find('.offline').hidden===session.connected)return;
    lastTick=s.tick;lastEvent=s.eventId;lastStatus=status;
    const {day,hour}=clockAt(s.tick);
    const open=hour>=BALANCE.opensAtHour&&hour<BALANCE.closesAtHour;
    const hours=open?(hour>=BALANCE.lastEntryHour?'Last entry passed':'Open'):'Closed';
    text('#hours',hours);
    find('.live').classList.toggle('closed',!open);
    text('#day','Day '+day); text('#time',timeOf(s.tick));text('#cash',money(s.cash));
    text('#visits',String(s.customers.length));text('#mood',mood(s));
    text('#status',status);text('#latest',s.events[0]?.text||'Gym ready');
    const offline=find('.offline');
    offline.hidden=session.connected;
    if(!session.connected)offline.textContent=session.warning||'Reconnecting to gym…';
    const dayLight=hour>=6&&hour<19;
    const weather=find('#weather');
    if(weather.dataset.day!==String(dayLight)){
      weather.dataset.day=String(dayLight);weather.innerHTML=icon(dayLight?'sun':'moon',27);
    }
    for(const b of root.querySelectorAll<HTMLElement>('.speeds button')) {
      const active=b.dataset.act==='speed/'+s.speed;
      if(b.getAttribute('aria-pressed')!==String(active))b.setAttribute('aria-pressed',String(active));
    }
    if(s.tick%3===0 || force || session.mode==='shared')renderPanel(s);
  }
  async function commit(command:Command, success?:string) {
    if(pending)return;
    pending=true;
    try {
      const error=await session.send(command);
      if(error) {
        notify(error);
        if(panel==='pricing')show('pricing');
        if(panel==='route')selectRoute(routeId);
      } else if(success) {
        notify(success);show(null);
      }
    } finally {pending=false;update(true);}
  }
  function setSpeed(n:Speed) {
    void commit({type:'setSpeed',playerId:session.seat,speed:n,version:session.state.clockVersion});
  }
  function toggleDialogue() {
    dialogue=!dialogue;
    try{localStorage.setItem('highline.speech',dialogue?'on':'off');}catch{/* Session-only preference. */}
    syncDialogue();notify(dialogue?'Conversations on':'Conversations off');
  }
  function setPrice(value:number) {
    price=Math.max(0,Math.min(topPrice(session.state),value));
  }

  root.addEventListener('input',e=>{
    const slider=e.target as HTMLInputElement;
    if(slider.id!=='price-slider')return;
    setPrice(slider.valueAsNumber);
    // Retain the live input during pointer capture.
    const template=document.createElement('template');
    template.innerHTML=pricing(price,session.state);
    for(const q of ['.pass strong','.stepper b','.detail','.meter','p','.primary']){
      const target=content.querySelector(q)!;
      target.replaceWith(template.content.querySelector(q)!);
    }
    lastBody=pricing(price,session.state);
  });
  root.addEventListener('click',async e=>{
    const btn=(e.target as HTMLElement).closest<HTMLButtonElement>('button[data-act]');
    if(!btn)return;
    const [action,arg]=btn.dataset.act!.split('/');
    switch(action) {
      case 'speed':setSpeed(Number(arg) as Speed);return;
      case 'here':case 'crews':
        showCrews=action==='crews';show('climbers');return;
      case 'crew':crewId=Number(arg);showCrews=true;show('crew');return;
      case 'person':selectCustomer(Number(arg));return;
      case 'route':selectRoute(arg);return;
      case 'room':room=arg as RoomId;show('room');return;
      case 'confirm-room':
        await commit({type:'buildRoom',playerId:session.seat,room},ROOM_RULES[room].name+' is open!');return;
      case 'back':
        if(fromCrew&&(panel==='profile'||panel==='route'))show('crew');
        else show(panel==='route'||panel==='holds'?'routes':panel==='room'?'build':panel==='profile'||panel==='crew'?'climbers':'settings');return;
      case 'close':show(null);return;
      case 'grades':
        if(arg!=='hover'&&arg!=='always'&&arg!=='off')return;
        gradeDisplay=arg;
        world.setGradeDisplay(gradeDisplay);
        try{localStorage.setItem('highline.grades',gradeDisplay);}catch{/* Session only. */}
        break;
      case 'talk':case 'speech':toggleDialogue();break;
      case 'zoom-in':world.zoom(1.22);return;
      case 'zoom-out':world.zoom(1/1.22);return;
      case 'home':world.recenter();if(panel==='settings')show(null);return;
      case 'save':notify(await session.save()?'Gym saved':'Could not save your gym');break;
      case 'cheaper':setPrice(price-1);break;
      case 'dearer':setPrice(price+1);break;
      case 'apply-price':
        await commit({type:'setDayPassPrice',playerId:session.seat,price,version},'Day pass set to '+money(price));return;
      case 'easier':grade=Math.max(0,grade-1);break;
      case 'harder':grade=Math.min(8,grade+1);break;
      case 'colour':colour=HOLD_COLOURS[Number(arg)];break;
      case 'pick-hold':holds=arg as HoldId;break;
      case 'buy-holds':
        await commit({type:'buyHolds',playerId:session.seat,holds:arg as HoldId},'Bought '+holdType(arg as HoldId).name.toLowerCase());show('holds');return;
      case 'confirm-route':
        await commit({type:'resetRoute',routeId,playerId:session.seat,grade,colour,holds,version},
          session.state.customers.some(c=>c.routeId===routeId)?'Reset queued · climber finishing':'Fresh route set');return;
      default:show(panel===action?null:action as Panel);return;
    }
    update(true);
  });
  let resume:Speed=1;
  window.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||e.target instanceof HTMLInputElement)return;
    if(e.key==='Escape')show(null);
    if(e.code==='Space' && !e.repeat && !(e.target instanceof HTMLButtonElement)) {
      e.preventDefault();
      if(session.state.speed)resume=session.state.speed;
      setSpeed(session.state.speed?0:resume);
    }
    if(['1','2','4'].includes(e.key))setSpeed(Number(e.key) as Speed);
    if(e.key==='0')world.recenter();
    if(e.key==='+'||e.key==='=')world.zoom(1.22);
    if(e.key==='-')world.zoom(1/1.22);
  });
  update(true);
  return { render:()=>update() };
}
