import { rememberPosition, renderX, renderY, shotHits } from './motion';
import { CANVAS_W, CANVAS_H, ENEMY_SHOT_SPEED, MAX_ENEMY_SHOTS, PLAYER_HURT_FRACTION } from './types';
const shots: {x:number; y:number; vx:number; vy:number; life:number}[] = [];
export function clearEnemyShots() { shots.length = 0; }
export function clearShotsInRadius(x:number,y:number,radius:number) {
  for(let i=shots.length-1;i>=0;i--){
    const s=shots[i];
    if(Math.hypot(x-s.x,y-s.y)<=radius+5)shots.splice(i,1);
  }
}
export function enemyShotCount() { return shots.length; }
export function spawnEnemyShot(x:number, y:number, dx:number, dy:number, speed = ENEMY_SHOT_SPEED) {
  if (shots.length >= MAX_ENEMY_SHOTS) return;
  shots.push({x,y,vx:dx*speed,vy:dy*speed,life:240});
}
export function updateEnemyShots(frozen = false) {
  for (let i=shots.length-1;i>=0;i--) {
    const s=shots[i]; rememberPosition(s);
    if(frozen) continue;
    s.x+=s.vx; s.y+=s.vy; s.life--;
    if(s.life<=0 || s.x < -30 || s.x > CANVAS_W+30 || s.y < -30 || s.y > CANVAS_H+30) shots.splice(i,1);
  }
}
export function enemyShotHits(player:{x:number;y:number;width:number;height:number}) {
  for(let i=shots.length-1;i>=0;i--) {
    if(shotHits(shots[i], player, player.width*PLAYER_HURT_FRACTION+5, player.height*PLAYER_HURT_FRACTION+5)) {
      shots.splice(i,1); return true;
    }
  }
  return false;
}
export function drawEnemyShots(ctx:CanvasRenderingContext2D) {
  ctx.save();
  for(const s of shots) {
    const x=renderX(s), y=renderY(s);
    ctx.fillStyle='#ff402477';
    ctx.fillRect(x-s.vx-4,y-s.vy-4,8,8);
    ctx.fillStyle='#ff542e';
    ctx.fillRect(x-8,y-5,16,10);
    ctx.fillRect(x-5,y-8,10,16);
    ctx.fillStyle='#fff8a0';
    ctx.fillRect(x-4,y-4,8,8);
  }
  ctx.restore();
}
