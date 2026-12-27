import { rememberPosition, renderX, renderY, shotHits } from './motion';
import { CANVAS_W, CANVAS_H, ENEMY_SHOT_SPEED, MAX_ENEMY_SHOTS, PLAYER_HURT_FRACTION } from './types';
const shots: {x:number; y:number; vx:number; vy:number; life:number; wing?: boolean}[] = [];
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
// Formations cross in 198 ticks. Keep their bolts well ahead of the ships
// even on a wide monitor where the regular battery speed is capped.
export function spawnWingShot(x: number, y: number, speed: number) {
  if (shots.length >= MAX_ENEMY_SHOTS) return;
  const vx = -Math.max(speed, (CANVAS_W + 110) / 124);
  shots.push({ x, y, vx, vy: 0, life: 240, wing: true });
}
export function updateEnemyShots() {
  for (let i=shots.length-1;i>=0;i--) {
    const s=shots[i]; rememberPosition(s); s.x+=s.vx; s.y+=s.vy; s.life--;
    if(s.life<=0 || s.x < -30 || s.x > CANVAS_W+30 || s.y < -30 || s.y > CANVAS_H+30) shots.splice(i,1);
  }
}
export function enemyShotHits(player:{x:number;y:number;width:number;height:number}) {
  for(let i=shots.length-1;i>=0;i--) {
    // A straight, telegraphed bolt can hit the brow or chin. Keep the
    // smaller dodge box for dense boss fans and other enemy projectiles.
    const halfW = player.width * (shots[i].wing ? 0.4 : PLAYER_HURT_FRACTION);
    const halfH = player.height * (shots[i].wing ? 0.45 : PLAYER_HURT_FRACTION);
    if(shotHits(shots[i], player, halfW + 5, halfH + 5)) {
      shots.splice(i,1); return true;
    }
  }
  return false;
}
export function drawEnemyShots(ctx:CanvasRenderingContext2D) {
  ctx.save();
  for(const s of shots) {
    const x=renderX(s), y=renderY(s);
    if (s.wing) {
      drawWingShot(ctx, Math.round(x), Math.round(y));
      continue;
    }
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

// A left-facing, fork-tailed plasma dart. Its dark outline keeps the
// white-hot leading edge readable against snow and sunlit sand.
function drawWingShot(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = '#ff196b66';
  ctx.fillRect(x - 8, y - 8, 38, 16);
  ctx.fillRect(x + 10, y - 3, 37, 6);
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#2e0b35';
    ctx.fillRect(x - 2, y + side * 4 - 4, 19, 8);
    ctx.fillRect(x + 6, y + side * 8 - 4, 11, 8);
    ctx.fillStyle = '#ff2373';
    ctx.fillRect(x, y + side * 4 - 2, 26, 4);
    ctx.fillRect(x + 8, y + side * 8 - 2, 7, 4);
    ctx.fillStyle = '#ffda4a';
    ctx.fillRect(x, y + side * 3 - 2, 10, 4);
  }
  ctx.fillStyle = '#2e0b35';
  ctx.fillRect(x - 7, y - 5, 7, 10);
  ctx.fillStyle = '#fffbea';
  ctx.fillRect(x - 5, y - 3, 15, 6);
}
