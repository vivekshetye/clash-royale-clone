export class GameAudio {
  private ctx: AudioContext | null = null;
  muted = false;
  unlock() { if (!this.ctx) this.ctx = new AudioContext(); if (this.ctx.state === "suspended") void this.ctx.resume(); }
  setMuted(value: boolean) { this.muted = value; if (value) void this.ctx?.suspend(); else { this.unlock(); } }
  play(name: string) {
    if (this.muted) return; this.unlock(); const ctx=this.ctx!; const now=ctx.currentTime;
    const tone=(f:number,t:number,d:number,type:OscillatorType="sine",gain=.055)=>{
      const o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.setValueAtTime(f,now+t);g.gain.setValueAtTime(gain,now+t);g.gain.exponentialRampToValueAtTime(.001,now+t+d);o.connect(g).connect(ctx.destination);o.start(now+t);o.stop(now+t+d);
    };
    if(name==="deploy"){tone(220,0,.13,"triangle");tone(440,.06,.2,"sine");}
    else if(name==="hit"){tone(105,0,.08,"square",.028);}
    else if(name==="fireball"){tone(140,0,.45,"sawtooth");tone(70,.05,.5,"square",.035);}
    else if(name==="frost"){tone(720,0,.35,"sine");tone(940,.08,.4,"sine",.03);}
    else if(name==="warning"){tone(520,0,.08,"square",.025);}
    else if(name==="tower"){tone(130,0,.6,"sawtooth");tone(80,.18,.7,"square",.045);}
    else if(name==="overtime"){tone(330,0,.18);tone(440,.2,.18);tone(660,.4,.35);}
    else if(name==="victory"){[0,4,7,12].forEach((n,i)=>tone(330*2**(n/12),i*.13,.4,"triangle"));}
    else if(name==="defeat"){tone(260,0,.35,"triangle");tone(190,.22,.5,"triangle");}
  }
}
