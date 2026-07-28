import { ARENA, CARDS } from "./cards";
import type { GameState, Point, Side, Tower } from "./types";

const round = (ctx: CanvasRenderingContext2D, x:number,y:number,w:number,h:number,r:number) => {
  ctx.beginPath(); ctx.roundRect(x,y,w,h,r); ctx.closePath();
};
const hpBar = (ctx:CanvasRenderingContext2D, x:number,y:number,w:number,p:number,color:string) => {
  round(ctx,x-w/2,y,w,10,5); ctx.fillStyle="#07101dcc"; ctx.fill();
  round(ctx,x-w/2+2,y+2,(w-4)*Math.max(0,p),6,3); ctx.fillStyle=color; ctx.fill();
};
function tower(ctx:CanvasRenderingContext2D,t:Tower) {
  const color=t.side==="player"?"#36bde8":"#ef4f6e", dark=t.side==="player"?"#1958a5":"#8e294d";
  ctx.save(); ctx.translate(t.x,t.y); if(t.destroyed){ctx.globalAlpha=.45;ctx.fillStyle="#16251f";ctx.beginPath();ctx.ellipse(0,25,70,32,0,0,Math.PI*2);ctx.fill();ctx.restore();return;}
  ctx.fillStyle="#0005";ctx.beginPath();ctx.ellipse(0,44,72,25,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle=dark;round(ctx,-50,-35,100,92,18);ctx.fill();ctx.strokeStyle="#f7d06b";ctx.lineWidth=8;ctx.stroke();
  ctx.fillStyle=color;round(ctx,-38,-70,76,48,14);ctx.fill();ctx.stroke();
  ctx.fillStyle="#fff6";ctx.beginPath();ctx.moveTo(-25,-60);ctx.lineTo(-5,-60);ctx.lineTo(-20,-42);ctx.closePath();ctx.fill();
  if(t.role==="crown"){ctx.fillStyle="#ffd45f";ctx.font="bold 38px sans-serif";ctx.textAlign="center";ctx.fillText("♛",0,18);}
  else {ctx.fillStyle="#e8faff";ctx.beginPath();ctx.moveTo(0,-55);ctx.lineTo(15,-30);ctx.lineTo(0,-12);ctx.lineTo(-15,-30);ctx.closePath();ctx.fill();}
  ctx.restore(); hpBar(ctx,t.x,t.y-92,116,t.hp/t.maxHp,color);
}
function laneMark(ctx:CanvasRenderingContext2D,x:number,y:number,side:Side){
  ctx.fillStyle=side==="player"?"#61ddff22":"#ff728822";ctx.beginPath();ctx.arc(x,y,75,0,Math.PI*2);ctx.fill();
}
export function renderGame(canvas:HTMLCanvasElement,state:GameState,preview:Point|null,selected:string|null,reduced:boolean){
  const rect=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2);
  const width=Math.max(1,Math.round(rect.width*dpr)),height=Math.max(1,Math.round(rect.height*dpr));
  if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
  const ctx=canvas.getContext("2d")!;ctx.setTransform(width/ARENA.width,0,0,height/ARENA.height,0,0);
  ctx.clearRect(0,0,ARENA.width,ARENA.height);
  const shake=reduced?0:state.shake;ctx.save();ctx.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake);
  const grass=ctx.createLinearGradient(0,0,0,ARENA.height);grass.addColorStop(0,"#2f6e46");grass.addColorStop(.5,"#3f8750");grass.addColorStop(1,"#28624b");ctx.fillStyle=grass;ctx.fillRect(0,0,1000,1600);
  ctx.globalAlpha=.17;ctx.fillStyle="#b8e880";for(let y=30;y<1600;y+=70)for(let x=(y/70%2)*35;x<1000;x+=70){ctx.beginPath();ctx.arc(x,y,3,0,7);ctx.fill();}ctx.globalAlpha=1;
  ctx.fillStyle="#2a7395";ctx.fillRect(0,730,1000,140);
  const water=ctx.createLinearGradient(0,730,0,870);water.addColorStop(0,"#43d9ea");water.addColorStop(.5,"#147fa9");water.addColorStop(1,"#43d9ea");ctx.fillStyle=water;ctx.fillRect(0,742,1000,116);
  ctx.strokeStyle="#a4f7ff77";ctx.lineWidth=5;for(let x=-80;x<1000;x+=95){ctx.beginPath();ctx.moveTo(x,775);ctx.quadraticCurveTo(x+45,755,x+90,775);ctx.stroke();ctx.beginPath();ctx.moveTo(x+35,825);ctx.quadraticCurveTo(x+75,805,x+115,825);ctx.stroke();}
  for(const bx of ARENA.bridgeXs){ctx.fillStyle="#6f5944";round(ctx,bx-92,713,184,174,16);ctx.fill();ctx.strokeStyle="#d9b66e";ctx.lineWidth=7;ctx.stroke();ctx.strokeStyle="#4b382d";ctx.lineWidth=4;for(let y=730;y<880;y+=28){ctx.beginPath();ctx.moveTo(bx-87,y);ctx.lineTo(bx+87,y);ctx.stroke();}}
  ctx.setLineDash([16,16]);ctx.strokeStyle="#ffffff22";ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(0,800);ctx.lineTo(1000,800);ctx.stroke();ctx.setLineDash([]);
  laneMark(ctx,280,1080,"player");laneMark(ctx,720,1080,"player");laneMark(ctx,280,520,"enemy");laneMark(ctx,720,520,"enemy");
  if(state.aiPlan){ctx.save();ctx.globalAlpha=.7+.25*Math.sin(performance.now()/90);ctx.strokeStyle="#ff8a9b";ctx.lineWidth=9;ctx.beginPath();ctx.arc(state.aiPlan.x,state.aiPlan.y,50,0,Math.PI*2);ctx.stroke();ctx.font="bold 28px sans-serif";ctx.fillStyle="#fff";ctx.textAlign="center";ctx.fillText("!",state.aiPlan.x,state.aiPlan.y+10);ctx.restore();}
  for(const t of state.towers) tower(ctx,t);
  for(const u of state.units){
    const c=CARDS[u.card];ctx.save();ctx.translate(u.x,u.y);if(c.flying)ctx.translate(0,-10+Math.sin(performance.now()/130+u.id)*8);
    ctx.fillStyle="#0005";ctx.beginPath();ctx.ellipse(0,u.radius*.75,u.radius*1.15,u.radius*.45,0,0,7);ctx.fill();
    ctx.fillStyle=u.side==="player"?"#308fd7":"#df4262";ctx.beginPath();ctx.arc(0,0,u.radius+5,0,7);ctx.fill();ctx.strokeStyle="#fff7";ctx.lineWidth=4;ctx.stroke();
    ctx.fillStyle=c.color;ctx.beginPath();ctx.arc(0,-3,u.radius-3,0,7);ctx.fill();
    ctx.font=`${u.radius+12}px sans-serif`;ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(c.icon,0,-4);
    if(u.slowUntil>0){ctx.strokeStyle="#9cffff";ctx.lineWidth=4;ctx.beginPath();ctx.arc(0,0,u.radius+11,0,7);ctx.stroke();}
    ctx.restore();hpBar(ctx,u.x,u.y-u.radius-20,u.radius*2.3,u.hp/u.maxHp,u.side==="player"?"#62e8ff":"#ff667b");
  }
  for(const p of state.projectiles){ctx.strokeStyle=p.color+"77";ctx.lineWidth=10;ctx.beginPath();ctx.moveTo(p.x,p.y+28);ctx.lineTo(p.x,p.y);ctx.stroke();ctx.fillStyle=p.color;ctx.shadowBlur=20;ctx.shadowColor=p.color;ctx.beginPath();ctx.arc(p.x,p.y,10,0,7);ctx.fill();ctx.shadowBlur=0;}
  for(const p of state.particles){ctx.globalAlpha=Math.max(0,p.life/p.maxLife);ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,p.size*(p.life/p.maxLife),0,7);ctx.fill();}ctx.globalAlpha=1;
  if(preview&&selected){const card=CARDS[selected],valid=card.kind==="spell"||preview.y>855;ctx.fillStyle=valid?"#68e9ff38":"#ff527338";ctx.strokeStyle=valid?"#8cf2ff":"#ff7790";ctx.lineWidth=7;ctx.setLineDash([18,12]);ctx.beginPath();ctx.arc(preview.x,preview.y,card.kind==="spell"?(card.splash??100):55,0,7);ctx.fill();ctx.stroke();ctx.setLineDash([]);}
  ctx.restore();
}
