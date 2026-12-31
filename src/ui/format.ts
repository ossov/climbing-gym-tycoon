import type { Route } from '../shared/contract';
import { gradeLabel } from '../shared/palette';
import { clockAt } from '../sim/clock';

export function escaped(value:string){
  return String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
    .replaceAll('"','&quot;').replaceAll("'","&#39;");
}
export const timeOf=(tick:number) => {
  const { hour, minute }=clockAt(tick);
  return (hour%12||12)+':'+String(minute).padStart(2,'0')+(hour<12?' AM':' PM');
};

export const colorChip=(r:Route)=>`<span class="grade" style="--hold:${r.colour}">${gradeLabel(r.zoneId,r.grade)}</span>`;
