import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createLevel,derive,reduce} from './engine.js';
class El{constructor(tag='div'){this.tag=tag;this.children=[];this.attrs={};this.events={};this.dataset={};this.classList={toggle(){},add(){},remove(){}};this.disabled=false;this.hidden=false;this.textContent='';this.firstChild={textContent:''};} append(e){this.children.push(e)} replaceChildren(){this.children=[]} setAttribute(k,v){this.attrs[k]=v} addEventListener(k,v){this.events[k]=v} querySelector(){return this.span??=new El('span')} click(){if(!this.disabled)this.events.click?.({stopPropagation(){}})}}
const ids=new Map(),get=id=>{if(!ids.has(id))ids.set(id,new El(id));return ids.get(id)};
const buttons=['up','right','down','left'].map(x=>{const el=new El('button');el.dataset.move=x;return el});
const moves=Object.fromEntries(['N','E','S','W'].map((d,i)=>[d,buttons[i]]));
globalThis.document={getElementById:get,createElement:n=>new El(n),createElementNS:(ns,n)=>new El(n),querySelectorAll:()=>buttons};
const winEvents={};globalThis.window={addEventListener:(k,cb)=>winEvents[k]=cb};globalThis.HTMLButtonElement=El;
await import('./ui.js');
const all=e=>e.children.flatMap(x=>[x,...all(x)]);
const find=(e,f)=>all(e).filter(f);
const key=k=>winEvents.keydown({key:k,target:null,preventDefault(){}});
const replays=JSON.parse(readFileSync(new URL('./replays.json',import.meta.url)));
assert.equal(get('room-number').textContent,'ROOM 01');
assert.equal(get('rotate').disabled,false);
const initial=createLevel(0);get('rotate').click();assert.equal(find(get('board'),e=>e.attrs.class==='shadow-solid').length,2);
get('rotate-back').click();assert.equal(find(get('board'),e=>e.attrs.class==='shadow-solid').length,0);
get('reset').click();assert.equal(get('steps').textContent,'00');
for(const {index,actions} of replays){
 let s=createLevel(index);assert.equal(get('room-number').textContent,'ROOM '+String(index+1).padStart(2,'0'));
 for(let i=0;i<actions.length;i++){
  const a=actions[i];
  if(a.type==='move'){
    // Exercise both button and keyboard routes; first move via adjacent tile.
    if(index===0&&i===0){const v=derive(s),tile=find(get('board'),e=>e.attrs['aria-label']===`Tile ${v.player.x+2}, ${v.player.y+1}`)[0];assert.ok(tile);tile.click()}
    else if(i%2===0)key({N:'ArrowUp',E:'ArrowRight',S:'ArrowDown',W:'ArrowLeft'}[a.dir]);else moves[a.dir].click();
  }else if(a.type==='rotate'){assert.equal(derive(s).legalLamps[0],a.lampId);if(a.delta===1&&i%2===0){const lamp=find(get('board'),e=>e.attrs['aria-label']===`Rotate lamp ${a.lampId}`)[0];assert.ok(lamp);lamp.click()}else get(a.delta===1?'rotate':'rotate-back').click()}
  s=reduce(s,a);
  const v=derive(s);
  assert.equal(get('steps').textContent,String(s.moves).padStart(2,'0'));
  assert.equal(find(get('board'),e=>e.attrs.class==='shadow-solid').length,v.bridges.length);
  assert.equal(get('key-indicator').querySelector().textContent,v.hasKey?'Key collected':'Find the key');
  assert.equal(get('win').hidden,!v.won);
 }
 assert.equal(s.won,true);assert.equal(get('win').hidden,false);console.log('PASS room',index+1,actions.length,'UI actions and board states');get('next').click();
}
assert.equal(get('room-number').textContent,'ROOM 01');assert.equal(get('win').hidden,true);assert.equal(get('steps').textContent,'00');
key('q');assert.equal(find(get('board'),e=>e.attrs.class==='shadow-solid').length,1);key('r');assert.equal(get('steps').textContent,'00');
console.log('PASS complete game, replay/restart, clockwise/counterclockwise, touch/keyboard/board click');
