import type { Profile } from '../shared/contract';
import { line, poly, type Ctx } from './art';
import { drawHead } from './characters/face';
import { appearance } from './characters/style';

// Menus supply a 2D canvas. Share the same seed, wardrobe and face as the
// articulated model so a guest is recognizable between visits and views.
export function portrait(c:Ctx,p:Profile){
  const look=appearance(p), shirt=look.shirt;
  c.clearRect(0,0,c.canvas.width,c.canvas.height);
  c.save();
  c.translate(c.canvas.width*.5,c.canvas.height*.48);
  c.scale(c.canvas.width/27,c.canvas.height/27);
  const width=look.build*9;
  line(c,look.skin.dark,5.6,[0,4],[0,10]);
  poly(c,shirt.dark,[-width,10],[-3,6.4],[2,6.4],[width,9],[width+2,16],[-width-2,16]);
  poly(c,shirt.base,[-width,10],[-3,6.4],[1,8],[4,7.2],[width,9],[width-1,16],[-width-2,16]);
  if(look.top==='hoodie')line(c,shirt.light,2.4,[-7,8],[-3,6],[1,9],[5,7]);
  if(look.top==='jersey')line(c,look.accent,2.5,[-9,15],[9,9]);
  if(look.top==='tank')line(c,look.accent,1,[-4,7],[1,10],[5,7]);
  drawHead(c,[.35,0],look,false,-.03,'happy',0,true);
  c.restore();
}
