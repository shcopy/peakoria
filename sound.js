import { sfx, steps, voiceOf, pitchOf } from "./sfx.js";
// Original, procedural ambient score "Above the Clouds" for Peakoria.
// All tones and textures are synthesized in Web Audio, without third-party recordings.
export class MountainSound {
  constructor(button) {
    this.button=button; this.ctx=null; this.enabled=true; this.playing=false;
    this.stage=0; this.weather=''; this.speed=0; this.stepTime=0; this.beat=0;
    this.nextNote=0; this.nextBird=0; this.timer=null;this.last={};
    try { this.enabled=localStorage.getItem('peakoria-sound')!=='off'; } catch {}
    this.updateButton();
    button.addEventListener('click',()=>this.toggle());
  }
  updateButton(){
    this.button.textContent=this.enabled?'♫':'♪';
    this.button.title=this.enabled?'關閉音樂與音效':'開啟音樂與音效';
    this.button.setAttribute('aria-label',this.button.title);
    this.button.setAttribute('aria-pressed',String(this.enabled));
    this.button.classList.toggle('muted',!this.enabled);
  }
  async unlock(){
    if(!this.enabled)return;
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio){this.enabled=false;this.updateButton();return;}
    try {
      if(!this.ctx){
        const c=this.ctx=new Audio();
        this.master=c.createGain();this.master.gain.value=0;this.master.connect(c.destination);
        this.music=c.createGain();this.music.gain.value=.29;this.music.connect(this.master);
        this.ambience=c.createGain();this.ambience.gain.value=.45;this.ambience.connect(this.master);
        this.fx=c.createGain();this.fx.gain.value=.40;this.fx.connect(this.master);
        this.noise=c.createBuffer(1,c.sampleRate*3,c.sampleRate);
        const samples=this.noise.getChannelData(0);let last=0;
        for(let i=0;i<samples.length;i++){last=.94*last+.06*(Math.random()*2-1);samples[i]=last*2;}
        this.windFilter=c.createBiquadFilter();this.windFilter.type='lowpass';this.windFilter.frequency.value=580;
        this.windGain=c.createGain();this.windGain.gain.value=.06;
        const wind=c.createBufferSource();wind.buffer=this.noise;wind.loop=true;wind.connect(this.windFilter).connect(this.windGain).connect(this.ambience);wind.start();
        this.nextNote=c.currentTime+.08;this.nextBird=c.currentTime+3;
        this.timer=setInterval(()=>this.schedule(),90);
      }
      await this.ctx.resume();
      this.master.gain.setTargetAtTime(this.enabled?.72:0,this.ctx.currentTime,.12);
    }catch(e){console.warn('Audio could not start',e)}
  }
  toggle(){
    this.enabled=!this.enabled;this.updateButton();
    try{localStorage.setItem('peakoria-sound',this.enabled?'on':'off')}catch{}
    if(this.enabled)this.unlock();else if(this.ctx)this.master.gain.setTargetAtTime(0,this.ctx.currentTime,.08);
  }
  tone(midi,time,duration,vol,bus=this.music,kind='sine',attack=.025){
    if(!this.ctx)return;
    const c=this.ctx, osc=c.createOscillator(),gain=c.createGain();
    osc.type=kind;osc.frequency.value=440*Math.pow(2,(midi-69)/12);
    gain.gain.setValueAtTime(.0001,time);gain.gain.exponentialRampToValueAtTime(Math.max(.0002,vol),time+attack);
    gain.gain.exponentialRampToValueAtTime(.0001,time+duration);
    osc.connect(gain).connect(bus);osc.start(time);osc.stop(time+duration+.03);
    osc.onended=()=>{osc.disconnect();gain.disconnect()};
  }
  schedule(){
    if(!this.ctx||this.ctx.state!=='running')return;
    const c=this.ctx,now=c.currentTime;
    if(!this.enabled){this.nextNote=now+.1;this.nextBird=now+2;return}
    if(this.nextNote<now-.5)this.nextNote=now+.05;
    // G major/E minor, gentle 6/8 pattern. Eight original measures.
    const chords=[[55,59,62,67],[52,55,59,64],[48,55,60,64],[50,57,62,66],[55,59,62,67],[52,55,59,64],[48,55,60,67],[50,57,62,67]];
    const melody=[[74,71,69],[71,67,69],[72,76,74],[69,71,66],[74,79,76],[71,74,67],[72,76,79],[74,69,67]];
    const pulse=this.stage>=4?.60:.48;
    while(this.nextNote<now+.24){
      const measure=Math.floor(this.beat/6)%chords.length,slot=this.beat%6,chord=chords[measure],t=this.nextNote;
      if(slot===0){this.tone(chord[0]-12,t,pulse*5.8,.07,this.music,'sine',.28);for(const n of chord.slice(1))this.tone(n,t,pulse*5.8,.025,this.music,'sine',.44)}
      const n=chord[[0,2,1,3,2,1][slot]]+(slot===3?12:0);
      this.tone(n,t,pulse*1.8,.105,this.music,'sine',.018);
      this.tone(n+12,t,pulse*.7,.018,this.music,'triangle',.01);
      if(slot%2===0)this.tone(melody[measure][slot/2],t+.035,pulse*2.2,.057,this.music,'sine',.065);
      this.nextNote+=pulse;this.beat++;
    }
    this.windFilter.frequency.setTargetAtTime(this.weather==='rain'?2600:this.weather==='fog'?420:850,now,.5);
    this.windGain.gain.setTargetAtTime(this.weather==='rain'?.30:this.weather==='fog'?.13:.07,now,.45);
    this.music.gain.setTargetAtTime(this.playing?.31:.16,now,.4);
    if(this.playing&&this.stage<4&&this.weather!=='rain'&&now>=this.nextBird){
      for(let i=0;i<3;i++)this.bird(now+i*.15,1300+Math.random()*1100);
      this.nextBird=now+5+Math.random()*8;
    }
  }
  bird(t,hz){
    const c=this.ctx,o=c.createOscillator(),a=c.createGain();o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(hz*1.33,t+.075);o.frequency.exponentialRampToValueAtTime(hz*.89,t+.15);a.gain.setValueAtTime(.0001,t);a.gain.exponentialRampToValueAtTime(.023,t+.025);a.gain.exponentialRampToValueAtTime(.0001,t+.17);o.connect(a).connect(this.ambience);o.start(t);o.stop(t+.18);o.onended=()=>{o.disconnect();a.disconnect()};
  }
  consume(type){
    if(!this.enabled||this.ctx?.state!=="running")return;
    const c=this.ctx;
    for(let i=0;i<3;i++){
      const t=c.currentTime+i*(type==="eat"?.16:.235),g=c.createGain();
      let source;
      if(type==="eat"){
        source=c.createBufferSource();source.buffer=this.noise;
        const f=c.createBiquadFilter();f.type="bandpass";f.frequency.value=1150+i*450;source.connect(f).connect(g)
      }else{
        source=c.createOscillator();source.frequency.setValueAtTime(290-i*30,t);source.frequency.exponentialRampToValueAtTime(590,t+.095);source.connect(g)
      }
      g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(type==="eat"?.19:.06,t+.017);g.gain.exponentialRampToValueAtTime(.0001,t+.125);
      g.connect(this.fx);source.start(t);source.stop(t+.135)
    }
  }
  // Plays the layers of one action sound. Rate shifts the pitch.
  play(name,rate=1){
    const c=this.ctx,layers=sfx[name];
    if(!layers||!c||!this.enabled||c.state!=='running')return false;
    // The same sound twice in one moment only gets louder, so skip it.
    if(c.currentTime-(this.last[name]??-1)<.05)return true;
    this.last[name]=c.currentTime;
    for(const [kind,from,to,delay,length,level] of layers){
      const t=c.currentTime+delay,g=c.createGain(),end=t+length;
      let source,filter;
      if(kind==='noise'){
        source=c.createBufferSource();source.buffer=this.noise;
        filter=c.createBiquadFilter();filter.type='bandpass';filter.Q.value=.9;
        filter.frequency.setValueAtTime(from*rate,t);filter.frequency.exponentialRampToValueAtTime(to*rate,end);
        source.connect(filter).connect(g);
      }else{
        source=c.createOscillator();source.type=kind;
        source.frequency.setValueAtTime(from*rate,t);source.frequency.exponentialRampToValueAtTime(to*rate,end);
        source.connect(g);
      }
      // Filtered brown noise is quiet, so lift it to the level of the tones.
      const peak=level*(kind==='noise'?2.4:1);
      g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(peak,t+Math.min(.012,length/3));
      g.gain.exponentialRampToValueAtTime(.0001,end);
      g.connect(this.fx);
      if(kind==='noise')source.start(t,Math.random()*2,length+.02);else{source.start(t);source.stop(end+.02)}
      source.onended=()=>{source.disconnect();filter?.disconnect();g.disconnect()};
    }
    return true;
  }
  cry(name){this.play(voiceOf(name),pitchOf(name))}
  footstep(ground){
    if(!this.ctx||!this.enabled)return;
    const [hz,level,length]=steps[ground]??steps.soil;
    const c=this.ctx,t=c.currentTime,src=c.createBufferSource(),f=c.createBiquadFilter(),a=c.createGain();src.buffer=this.noise;f.type='bandpass';f.frequency.value=hz*(.85+Math.random()*.3);f.Q.value=.8;a.gain.setValueAtTime(level,t);a.gain.exponentialRampToValueAtTime(.0001,t+length);src.connect(f).connect(a).connect(this.fx);src.start(t,Math.random()*2,length+.01);src.onended=()=>{src.disconnect();f.disconnect();a.disconnect()};
  }
  frame(dt,{playing,stage,weather,moving,run,ground}){
    this.playing=playing;this.stage=stage;this.weather=weather;
    if(!playing||!moving){this.stepTime=0;return}
    this.stepTime+=dt;if(this.stepTime>(run?.26:.47)){this.stepTime=0;this.footstep(ground)}
  }
  cue(type,rate){
    if(sfx[type])return this.play(type,rate);
    if(!this.ctx||!this.enabled||this.ctx.state!=='running')return;
    const now=this.ctx.currentTime,notes=type==='summit'?[67,71,74,79,86]:type==='pickup'?[79,83,86]:type==='rest'?[67,71,76]:[74,79];
    notes.forEach((n,i)=>this.tone(n,now+i*.12,.75,.12,this.fx,'sine',.02));
  }
}
