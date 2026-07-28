"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ARENA, CARDS } from "./cards";
import { createGame, deploy, step } from "./engine";
import { renderGame } from "./render";
import { GameAudio } from "./audio";
import type { GameState, Point } from "./types";

const fmt = (seconds:number) => `${Math.floor(Math.max(0,seconds)/60)}:${Math.floor(Math.max(0,seconds)%60).toString().padStart(2,"0")}`;

export function CrownfallGame() {
  const [initialGame]=useState(createGame);
  const canvasRef=useRef<HTMLCanvasElement>(null), gameRef=useRef<GameState>(initialGame), audioRef=useRef(new GameAudio());
  const selectedRef=useRef<string|null>(null), previewRef=useRef<Point|null>(null), rafRef=useRef(0);
  const [ui,setUi]=useState(()=>snapshot(initialGame)); const [selected,setSelected]=useState<string|null>(null);
  const [preview,setPreview]=useState<Point|null>(null); const [toast,setToast]=useState<string|null>(null);
  const [muted,setMuted]=useState(false); const [reduced,setReduced]=useState(false);

  const showToast=useCallback((msg:string)=>{setToast(msg);window.setTimeout(()=>setToast(null),1000);},[]);
  useEffect(()=>{const saved=localStorage.getItem("crownfall-muted")==="true",lessMotion=matchMedia("(prefers-reduced-motion: reduce)").matches;audioRef.current.setMuted(saved);requestAnimationFrame(()=>{setMuted(saved);setReduced(lessMotion);});},[]);
  useEffect(()=>{selectedRef.current=selected;previewRef.current=preview;},[selected,preview]);
  useEffect(()=>{
    let last=performance.now(),acc=0,uiClock=0,previousSound:string|null=null;
    const frame=(now:number)=>{const dt=Math.min(.05,(now-last)/1000);last=now;acc+=dt;while(acc>=1/60){step(gameRef.current,1/60);acc-=1/60;}uiClock+=dt;
      if(gameRef.current.lastSound&&gameRef.current.lastSound!==previousSound){audioRef.current.play(gameRef.current.lastSound);previousSound=gameRef.current.lastSound;gameRef.current.lastSound=null;}
      if(gameRef.current.message){showToast(gameRef.current.message);gameRef.current.message=null;}
      if(canvasRef.current)renderGame(canvasRef.current,gameRef.current,previewRef.current,selectedRef.current,reduced);
      if(uiClock>.1){setUi(snapshot(gameRef.current));uiClock=0;}rafRef.current=requestAnimationFrame(frame);};
    rafRef.current=requestAnimationFrame(frame);return()=>cancelAnimationFrame(rafRef.current);
  },[reduced,showToast]);

  const pointFromEvent=(e:React.PointerEvent):Point=>{const r=canvasRef.current!.getBoundingClientRect();return{x:(e.clientX-r.left)/r.width*ARENA.width,y:(e.clientY-r.top)/r.height*ARENA.height};};
  const place=useCallback((p:Point)=>{
    const id=selectedRef.current;if(!id)return;
    if(deploy(gameRef.current,"player",id,p)){setSelected(null);setPreview(null);audioRef.current.unlock();}
    else showToast(gameRef.current.elixir.player<CARDS[id].cost?"Not enough elixir":"Deploy on your side");
  },[showToast]);
  const choose=(id:string)=>{audioRef.current.unlock();setSelected(v=>v===id?null:id);};
  const restart=()=>{gameRef.current=createGame(Date.now()>>>0);setSelected(null);setPreview(null);setUi(snapshot(gameRef.current));};
  const togglePause=()=>{if(gameRef.current.phase==="ended")return;gameRef.current.paused=!gameRef.current.paused;setUi(snapshot(gameRef.current));};
  const toggleMute=()=>{const v=!muted;setMuted(v);audioRef.current.setMuted(v);localStorage.setItem("crownfall-muted",String(v));};
  useEffect(()=>{const onKey=(e:KeyboardEvent)=>{if(["1","2","3","4"].includes(e.key))choose(gameRef.current.decks.player[Number(e.key)-1]);else if(e.key==="Escape")setSelected(null);else if(e.code==="Space"){e.preventDefault();togglePause();}else if(e.key.toLowerCase()==="r")restart();};addEventListener("keydown",onKey);return()=>removeEventListener("keydown",onKey);});

  const hand=ui.deck.slice(0,4),next=ui.deck[4],double=ui.phase==="overtime"||(ui.phase==="battle"&&ui.time<=60);
  return <main className="game-shell">
    <section className="brand-panel" aria-label="Game introduction">
      <span className="eyebrow">Original fantasy tactics</span><h1>Crownfall <span>Arena</span></h1>
      <p>Summon a tiny army, outwit the rival warden, and bring down the crown tower before time runs dry.</p>
      <div className="tips"><strong>Field notes</strong><ul><li><b>1</b> Pick a card, then tap the arena</li><li><b>2</b> Drag cards directly into battle</li><li><b>3</b> Spells can land anywhere</li></ul></div>
    </section>

    <section className="arena-column" aria-label="Crownfall Arena game">
      <header className="battle-bar">
        <div className="player-tag"><div className="crest">♜</div><div className="tag-copy">You<small>Azure Wardens · {ui.crowns.player} crowns</small></div></div>
        <div className="timer">{fmt(ui.time)}<small>{ui.phase==="overtime"?"sudden death":double?"double elixir":"battle time"}</small></div>
        <div className="player-tag enemy"><div className="tag-copy">Rival Warden<small>Ember Court · {ui.crowns.enemy} crowns</small></div><div className="crest">♜</div></div>
      </header>

      <div className={`arena-frame ${selected?"dragging":""}`}
        onPointerMove={e=>{if(selected){const p=pointFromEvent(e);setPreview(p);}}}
        onPointerLeave={()=>setPreview(null)}
        onPointerUp={e=>{if(selected)place(pointFromEvent(e));}}>
        <canvas ref={canvasRef} className="arena-canvas" aria-label="Battle arena. Select a card, then choose a deployment position." />
        {toast&&<div className="toast" role="status">{toast}</div>}
        {ui.paused&&ui.phase!=="ended"&&<div className="pause-overlay"><div className="overlay-card"><div className="crown">⏸</div><h2>Battle paused</h2><p>Your troops are holding their breath.</p><button className="primary" onClick={togglePause}>Resume battle</button></div></div>}
        {ui.phase==="ended"&&<div className="result-overlay"><div className="overlay-card"><div className="crown">{ui.winner==="player"?"♛":ui.winner==="enemy"?"⚔️":"🤝"}</div><h2>{ui.winner==="player"?"Victory!":ui.winner==="enemy"?"Defeated":"Draw"}</h2><p>{ui.winner==="player"?"The arena crowns a new champion.":ui.winner==="enemy"?"The Ember Court holds the field.":"Evenly matched to the last spark."}</p><button className="primary" onClick={restart}>Battle again</button></div></div>}
      </div>

      <footer className="hand-panel">
        <div className="hand-top"><div className="elixir-num">{Math.floor(ui.elixir)}</div><div className="elixir-track" aria-label={`${Math.floor(ui.elixir)} of 10 elixir`}><div className="elixir-fill" style={{width:`${ui.elixir*10}%`}} /></div>{double&&<span className="double-badge">2× FLOW</span>}</div>
        <div className="hand">
          {hand.map((id,i)=>{const c=CARDS[id],poor=ui.elixir<c.cost;return <button key={id} className={`card ${selected===id?"selected":""} ${poor?"unaffordable":""}`} style={{"--card":c.color} as React.CSSProperties} aria-label={`${c.name}, costs ${c.cost} elixir. Card ${i+1}.`} onClick={()=>choose(id)} onPointerDown={e=>{if(e.pointerType!=="mouse"||e.button===0){choose(id);(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);}}} onPointerMove={e=>{if(selectedRef.current===id&&e.buttons){const r=canvasRef.current!.getBoundingClientRect();setPreview({x:(e.clientX-r.left)/r.width*ARENA.width,y:(e.clientY-r.top)/r.height*ARENA.height});}}} onPointerUp={e=>{if(selectedRef.current===id&&previewRef.current){place(previewRef.current);e.stopPropagation();}}}><span className="cost">{c.cost}</span><span className="card-art">{c.icon}</span><span className="card-name">{c.name}</span></button>})}
          <div className="next-card">Next<div className="mini" title={CARDS[next].name}>{CARDS[next].icon}</div></div>
        </div>
      </footer>
    </section>

    <aside className="intel-panel">
      <div className="stats-card"><span className="eyebrow">Battle controls</span><strong>Hold the line</strong><div className="stats-row"><span>Your elixir</span><b>{ui.elixir.toFixed(1)} / 10</b></div><div className="stats-row"><span>Troops deployed</span><b>{ui.unitCount}</b></div><div className="legend"><span>🗿 Tower hunter</span><span>🪽 Flying unit</span><span>🔥 Splash damage</span><span>❄️ Slows enemies</span></div><div className="icon-actions"><button className="icon-btn" onClick={togglePause} aria-label={ui.paused?"Resume game":"Pause game"}>{ui.paused?"▶":"Ⅱ"}</button><button className="icon-btn" onClick={toggleMute} aria-label={muted?"Unmute sound":"Mute sound"}>{muted?"🔇":"🔊"}</button><button className="icon-btn" onClick={restart} aria-label="Restart game">↻</button></div></div>
    </aside>
  </main>;
}

function snapshot(g:GameState){return{time:g.time,phase:g.phase,winner:g.winner,paused:g.paused,elixir:g.elixir.player,deck:[...g.decks.player],crowns:{...g.crowns},unitCount:g.units.filter(u=>u.side==="player").length};}
