import { soundEngine } from './audio';
import { getLevelById } from './levels';
import { PHYSICS, type HudSnapshot, type LevelConfig, type Obstacle } from './types';

export type EngineMode = 'DEMO' | 'PLAYING' | 'PAUSED' | 'VICTORY';

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  shape: 'spark' | 'shard' | 'ring';
  angle: number;
  vAngle: number;
}

interface TrailPoint {
  x: number;
  y: number;
  age: number;
}

interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onCrash: (percent: number, attempt: number) => void;
  onVictory: (levelId: number, attempts: number) => void;
}

const MAX_PARTICLES = 180;
const MAX_TRAIL = 28;

export class VoltPrismEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: EngineCallbacks;

  private rafId: number | null = null;
  private lastTime = 0;
  private accumulator = 0;
  private elapsedTime = 0;

  // Viewport
  private width = 1280;
  private height = 720;
  private dpr = 1;
  private tilePx = 56;

  // Game mode & level
  private mode: EngineMode = 'DEMO';
  private level: LevelConfig = getLevelById(1);
  private attempt = 1;

  // Player state (in tile coordinates: x forward, y up from floor 0)
  private px = 0;
  private py = 0;
  private vy = 0;
  private gravityDir: 1 | -1 = 1;
  private speedMult = 1.0;
  private grounded = true;
  private angle = 0; // radians
  private scaleX = 1;
  private scaleY = 1;

  // Input feel (edge + held + coyote + buffer)
  private jumpHeld = false;
  private jumpBufferTimer = 0;
  private orbBufferTimer = 0;
  private coyoteTimer = 0;

  // Crash / Hitstop / Juice
  private dead = false;
  private deathTimer = 0;
  private hitstopTimer = 0;
  private shakeMag = 0;
  private flashAlpha = 0;
  private flashColor = '#34d399';
  private beatPulse = 0;
  private beatTimer = 0;

  // Track triggered one-shot obstacles per run
  private triggeredIndices = new Set<number>();

  // Camera
  private camX = 0;
  private camY = 3.2;

  // Pooled particles & ribbon trail
  private particles: Particle[] = [];
  private trail: TrailPoint[] = [];

  // Throttle HUD React updates slightly
  private lastHudPercent = -1;
  private lastHudGrav: 1 | -1 = 1;
  private lastHudSpeed = 1;
  private lastHudAttempt = 0;

  // Custom triangle logo sprite for player
  private playerLogoImg: HTMLImageElement | null = null;
  private playerLogoReady = false;

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = context;
    this.callbacks = callbacks;

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 0,
        life: 0,
        maxLife: 1,
        color: '#34d399',
        shape: 'spark',
        angle: 0,
        vAngle: 0,
      });
    }

    if (typeof Image !== 'undefined') {
      const img = new Image();
      img.onload = () => {
        this.playerLogoReady = true;
      };
      img.src = '/assets/aistudio/logobannhubanfc_441b9701.png';
      this.playerLogoImg = img;
    }

    this.resize();
    this.startDemo();
  }

  public start(): void {
    if (this.rafId !== null) return;
    this.lastTime = performance.now();
    const loop = (now: number) => {
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);

      this.update(dt);
      this.render();

      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public resize(): void {
    const parent = this.canvas.parentElement;
    const rect = parent ? parent.getBoundingClientRect() : { width: window.innerWidth, height: window.innerHeight };
    this.width = Math.max(320, rect.width);
    this.height = Math.max(240, rect.height);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // Responsive tile scale so floor + ceiling + ahead visibility always feel great on desktop & mobile
    const verticalTile = this.height / 10.2;
    const horizontalTile = this.width / 15.5;
    this.tilePx = Math.max(28, Math.min(64, Math.min(verticalTile, horizontalTile * 1.18)));
  }

  public startDemo(levelId = 1): void {
    this.mode = 'DEMO';
    this.level = getLevelById(levelId);
    this.attempt = 1;
    this.resetRunState();
  }

  public previewLevel(levelId: number): void {
    if (this.mode !== 'DEMO') return;
    if (this.level.id === levelId) return;
    this.level = getLevelById(levelId);
    this.resetRunState();
  }

  public startLevel(levelId: number, resetAttempts = true): void {
    this.level = getLevelById(levelId);
    this.mode = 'PLAYING';
    if (resetAttempts) {
      this.attempt = 1;
    }
    this.resetRunState();
    this.pushHud(true);
  }

  public setMode(mode: EngineMode): void {
    this.mode = mode;
    if (mode !== 'PLAYING') {
      this.clearInputs();
    }
  }

  public restartNow(): void {
    if (this.mode !== 'PLAYING' && this.mode !== 'PAUSED' && this.mode !== 'VICTORY') return;
    this.mode = 'PLAYING';
    this.attempt += 1;
    this.resetRunState();
    this.pushHud(true);
  }

  public onJumpPress(): void {
    if (this.mode !== 'PLAYING') return;
    soundEngine.unlock();
    this.jumpHeld = true;
    this.jumpBufferTimer = PHYSICS.JUMP_BUFFER;
    this.orbBufferTimer = 0.14;
  }

  public onJumpRelease(): void {
    this.jumpHeld = false;
  }

  public clearInputs(): void {
    this.jumpHeld = false;
    this.jumpBufferTimer = 0;
    this.orbBufferTimer = 0;
  }

  private resetRunState(): void {
    this.px = -3.5;
    this.py = 0;
    this.vy = 0;
    this.gravityDir = 1;
    this.speedMult = 1.0;
    this.grounded = true;
    this.angle = 0;
    this.scaleX = 1;
    this.scaleY = 1;
    this.dead = false;
    this.deathTimer = 0;
    this.hitstopTimer = 0;
    this.shakeMag = 0;
    this.flashAlpha = 0;
    this.jumpBufferTimer = 0;
    this.orbBufferTimer = 0;
    this.coyoteTimer = PHYSICS.COYOTE_TIME;
    this.triggeredIndices.clear();
    this.trail = [];
    this.camX = this.px;
    this.camY = 3.2;
    this.beatTimer = 0;
    soundEngine.resetBeat();

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles[i].active = false;
    }
  }

  private update(dt: number): void {
    this.elapsedTime += dt;

    if (this.mode === 'PAUSED' || this.mode === 'VICTORY') {
      // Gently animate ambient particles & shake decay when paused/victory
      this.shakeMag = Math.max(0, this.shakeMag - dt * 36);
      this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2.6);
      this.updateParticles(dt * 0.45);
      return;
    }

    // Brief hitstop freeze frame on heavy collision
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.shakeMag = Math.max(0, this.shakeMag - dt * 16);
      return;
    }

    // Rhythm beat pulse synced to level BPM
    const beatInterval = 60 / this.level.bpm;
    this.beatTimer += dt;
    if (this.beatTimer >= beatInterval) {
      this.beatTimer -= beatInterval;
      this.beatPulse = 1;
      if (this.mode === 'PLAYING' && !this.dead) {
        soundEngine.playBeatPulse(this.level.id);
      }
    }
    this.beatPulse = Math.max(0, this.beatPulse - dt * 4.2);

    // Decay screen juice
    this.shakeMag = Math.max(0, this.shakeMag - dt * 38);
    this.flashAlpha = Math.max(0, this.flashAlpha - dt * 3.0);

    // Spring-back squash & stretch
    this.scaleX += (1 - this.scaleX) * Math.min(1, dt * 16);
    this.scaleY += (1 - this.scaleY) * Math.min(1, dt * 16);

    // Fixed-timestep physics accumulator for 100% deterministic trajectories
    this.accumulator += dt;
    while (this.accumulator >= PHYSICS.FIXED_STEP) {
      this.fixedStep(PHYSICS.FIXED_STEP);
      this.accumulator -= PHYSICS.FIXED_STEP;
    }

    this.updateParticles(dt);

    // Age ribbon trail
    for (let i = this.trail.length - 1; i >= 0; i--) {
      this.trail[i].age += dt;
      if (this.trail[i].age > 0.34) {
        this.trail.splice(i, 1);
      }
    }

    // Smooth camera tracking
    this.camX = this.px;
    const targetCamY = this.gravityDir === 1
      ? Math.max(2.9, Math.min(4.6, this.py + 2.5))
      : Math.max(2.9, Math.min(4.6, this.py - 1.2));
    this.camY += (targetCamY - this.camY) * Math.min(1, dt * 7);

    if (this.mode === 'PLAYING') {
      this.pushHud(false);
    }
  }

  private fixedStep(dt: number): void {
    if (this.dead) {
      this.deathTimer += dt;
      if (this.deathTimer >= PHYSICS.RESTART_DELAY) {
        if (this.mode === 'DEMO') {
          this.resetRunState();
        } else {
          this.attempt += 1;
          this.resetRunState();
          this.pushHud(true);
        }
      }
      return;
    }

    // Autopilot lookahead in Title Screen Demo Mode
    if (this.mode === 'DEMO') {
      this.runDemoAutopilot();
    }

    // Update input buffers
    if (this.jumpBufferTimer > 0) this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    if (this.orbBufferTimer > 0) this.orbBufferTimer = Math.max(0, this.orbBufferTimer - dt);

    if (this.grounded) {
      this.coyoteTimer = PHYSICS.COYOTE_TIME;
    } else if (this.coyoteTimer > 0) {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    // Execute buffered or held jump if grounded / within coyote window
    const wantsJump = this.jumpBufferTimer > 0 || (this.jumpHeld && this.grounded);
    if (wantsJump && (this.grounded || this.coyoteTimer > 0)) {
      this.performJump(PHYSICS.JUMP_VELOCITY, true);
    }

    const prevX = this.px;
    const prevY = this.py;

    // Horizontal motion
    const speed = this.level.baseSpeed * this.speedMult;
    this.px += speed * dt;

    // Vertical gravity integration
    this.vy -= PHYSICS.GRAVITY * this.gravityDir * dt;
    // Clamp terminal velocity so fast drops never tunnel
    const maxVy = 28;
    if (this.vy > maxVy) this.vy = maxVy;
    if (this.vy < -maxVy) this.vy = -maxVy;

    this.py += this.vy * dt;

    const wasGrounded = this.grounded;
    this.grounded = false;

    const size = PHYSICS.PLAYER_SIZE;

    // Floor & Ceiling collision
    if (this.py <= 0) {
      this.py = 0;
      if (this.gravityDir === 1) {
        if (!wasGrounded && this.vy < -4) {
          this.onLand();
        }
        this.vy = 0;
        this.grounded = true;
      } else {
        if (this.vy < 0) this.vy = 0;
      }
    }

    if (this.py + size >= PHYSICS.CEILING_Y) {
      this.py = PHYSICS.CEILING_Y - size;
      if (this.gravityDir === -1) {
        if (!wasGrounded && this.vy > 4) {
          this.onLand();
        }
        this.vy = 0;
        this.grounded = true;
      } else {
        if (this.vy > 0) this.vy = 0;
      }
    }

    // Obstacle interactions
    this.resolveObstacles(prevX, prevY);
    if (this.dead) return;

    // Smooth triangle logo rotation (completes 360° flip on flat jump and snaps upright on landing)
    if (!this.grounded) {
      const spinSpeed = 11.0 * this.gravityDir;
      this.angle += spinSpeed * dt;
    } else {
      const snapStep = Math.PI * 2;
      const targetAngle = Math.round(this.angle / snapStep) * snapStep;
      this.angle += (targetAngle - this.angle) * Math.min(1, dt * 26);
    }

    // Emit trail & ground sparks
    const cx = this.px + size * 0.5;
    const cy = this.py + size * 0.5;
    if (this.trail.length === 0 || Math.hypot(cx - this.trail[this.trail.length - 1].x, cy - this.trail[this.trail.length - 1].y) > 0.14) {
      this.trail.push({ x: cx, y: cy, age: 0 });
      if (this.trail.length > MAX_TRAIL) {
        this.trail.shift();
      }
    }

    // Sliding friction sparks along ground/ceiling
    if (this.grounded && Math.random() < 0.36) {
      const sparkY = this.gravityDir === 1 ? this.py + 0.04 : this.py + size - 0.04;
      this.spawnParticle(
        this.px + 0.1,
        sparkY,
        -speed * 0.35 - Math.random() * 2,
        (Math.random() * 2.4 + 0.6) * this.gravityDir,
        3 + Math.random() * 2.5,
        0.22 + Math.random() * 0.16,
        Math.random() < 0.5 ? '#34d399' : '#a7f3d0',
        'spark'
      );
    } else if (!this.grounded && Math.random() < 0.28) {
      this.spawnParticle(
        cx - 0.25,
        cy + (Math.random() - 0.5) * 0.35,
        -speed * 0.25,
        (Math.random() - 0.5) * 1.6,
        2.5 + Math.random() * 2.5,
        0.26 + Math.random() * 0.15,
        '#6ee7b7',
        'spark'
      );
    }

    // Check Level Finish
    if (this.px >= this.level.length) {
      if (this.mode === 'DEMO') {
        this.resetRunState();
      } else {
        this.onVictory();
      }
    }
  }

  private performJump(velocity: number, playAudio: boolean): void {
    this.vy = velocity * this.gravityDir;
    this.grounded = false;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.scaleX = 0.84;
    this.scaleY = 1.22;

    if (playAudio && this.mode === 'PLAYING') {
      soundEngine.playJump();
    }

    const burstY = this.gravityDir === 1 ? this.py + 0.05 : this.py + PHYSICS.PLAYER_SIZE - 0.05;
    for (let i = 0; i < 8; i++) {
      this.spawnParticle(
        this.px + PHYSICS.PLAYER_SIZE * 0.45 + (Math.random() - 0.5) * 0.3,
        burstY,
        (Math.random() - 0.7) * 4.5,
        (Math.random() * 3.5 + 0.5) * this.gravityDir,
        3 + Math.random() * 3,
        0.24 + Math.random() * 0.14,
        i % 2 === 0 ? '#6ee7b7' : '#10b981',
        'spark'
      );
    }
  }

  private onLand(): void {
    this.scaleX = 1.2;
    this.scaleY = 0.82;
    const burstY = this.gravityDir === 1 ? this.py + 0.03 : this.py + PHYSICS.PLAYER_SIZE - 0.03;
    for (let i = 0; i < 5; i++) {
      this.spawnParticle(
        this.px + PHYSICS.PLAYER_SIZE * 0.5,
        burstY,
        (Math.random() - 0.5) * 5,
        (Math.random() * 2.2) * this.gravityDir,
        2.5 + Math.random() * 2,
        0.18 + Math.random() * 0.1,
        '#a7f3d0',
        'spark'
      );
    }
  }

  private resolveObstacles(prevX: number, prevY: number): void {
    const size = PHYSICS.PLAYER_SIZE;
    const pLeft = this.px;
    const pRight = this.px + size;
    const pBottom = this.py;
    const pTop = this.py + size;

    const obstacles = this.level.obstacles;

    // Pass 1: Solid glass blocks (resolve landing first so spikes sitting on blocks behave cleanly)
    for (let i = 0; i < obstacles.length; i++) {
      const ob = obstacles[i];
      if (ob.type !== 'block') continue;

      const w = ob.w ?? 1;
      const h = ob.h ?? 1;
      if (ob.x > pRight + 0.5 || ob.x + w < pLeft - 0.5) continue;

      const bLeft = ob.x;
      const bRight = ob.x + w;
      const bBottom = ob.y;
      const bTop = ob.y + h;

      if (pRight > bLeft + 0.06 && pLeft < bRight - 0.06 && pTop > bBottom + 0.04 && pBottom < bTop - 0.04) {
        if (this.gravityDir === 1) {
          // Generous top-landing tolerance so grazing the top corner lands cleanly!
          const prevBottom = prevY;
          const stepUpTolerance = 0.34;
          if (this.vy <= 1.2 && prevBottom >= bTop - stepUpTolerance) {
            const wasAirborne = !this.grounded && this.vy < -4;
            this.py = bTop;
            this.vy = 0;
            this.grounded = true;
            if (wasAirborne) this.onLand();
            continue;
          }
          // Underside bump when jumping up beneath an overhead ceiling block
          const prevTop = prevY + size;
          if (this.vy > 0 && prevTop <= bBottom + 0.3) {
            this.py = bBottom - size;
            this.vy = 0;
            continue;
          }
        } else {
          // Inverted gravity: land on underside of block
          const prevTop = prevY + size;
          const stepTolerance = 0.34;
          if (this.vy >= -1.2 && prevTop <= bBottom + stepTolerance) {
            const wasAirborne = !this.grounded && this.vy > 4;
            this.py = bBottom - size;
            this.vy = 0;
            this.grounded = true;
            if (wasAirborne) this.onLand();
            continue;
          }
          const prevBottom = prevY;
          if (this.vy < 0 && prevBottom >= bTop - 0.3) {
            this.py = bTop;
            this.vy = 0;
            continue;
          }
        }

        // Front wall impact -> crash!
        if (prevX + size <= bLeft + 0.22 || pRight > bLeft + 0.08) {
          this.triggerCrash();
          return;
        }
      }
    }

    // Recompute bounds after block snapping
    const cLeft = this.px;
    const cRight = this.px + size;
    const cBottom = this.py;
    const cTop = this.py + size;
    const cx = this.px + size * 0.5;
    const cy = this.py + size * 0.5;

    // Pass 2: Interactive pads, orbs, portals & spikes
    for (let i = 0; i < obstacles.length; i++) {
      const ob = obstacles[i];
      if (ob.type === 'block') continue;

      const w = ob.w ?? 1;
      const h = ob.h ?? 1;
      if (ob.x > cRight + 1.2 || ob.x + w < cLeft - 1.2) continue;

      if (ob.type === 'jumpPad') {
        if (!this.triggeredIndices.has(i) && cRight > ob.x && cLeft < ob.x + w && cTop > ob.y && cBottom < ob.y + h + 0.25) {
          this.triggeredIndices.add(i);
          this.vy = PHYSICS.PAD_VELOCITY * this.gravityDir;
          this.grounded = false;
          this.coyoteTimer = 0;
          this.jumpBufferTimer = 0;
          this.scaleX = 0.78;
          this.scaleY = 1.28;
          this.shakeMag = Math.max(this.shakeMag, 4.5);
          if (this.mode === 'PLAYING') soundEngine.playJumpPad();
          this.spawnRing(ob.x + w * 0.5, ob.y + 0.2, '#5eead4', 1.7);
          for (let k = 0; k < 12; k++) {
            this.spawnParticle(
              ob.x + w * 0.5,
              ob.y + 0.15,
              (Math.random() - 0.5) * 6,
              (Math.random() * 7 + 2) * this.gravityDir,
              3.5 + Math.random() * 3,
              0.32 + Math.random() * 0.18,
              '#a7f3d0',
              'spark'
            );
          }
        }
        continue;
      }

      if (ob.type === 'jumpOrb') {
        if (this.triggeredIndices.has(i)) continue;
        const ox = ob.x + w * 0.5;
        const oy = ob.y + h * 0.5;
        const dist = Math.hypot(cx - ox, cy - oy);
        const canTrigger = this.orbBufferTimer > 0 || (this.mode === 'DEMO' && dist < 0.72);
        if (dist < 1.08 && canTrigger) {
          this.triggeredIndices.add(i);
          this.vy = PHYSICS.ORB_VELOCITY * this.gravityDir;
          this.grounded = false;
          this.coyoteTimer = 0;
          this.jumpBufferTimer = 0;
          this.orbBufferTimer = 0;
          this.scaleX = 0.82;
          this.scaleY = 1.24;
          this.shakeMag = Math.max(this.shakeMag, 4);
          if (this.mode === 'PLAYING') soundEngine.playOrb();
          this.spawnRing(ox, oy, '#6ee7b7', 1.9);
          for (let k = 0; k < 14; k++) {
            const a = (Math.PI * 2 * k) / 14;
            this.spawnParticle(
              ox,
              oy,
              Math.cos(a) * 6,
              Math.sin(a) * 6,
              3 + Math.random() * 2.5,
              0.28 + Math.random() * 0.14,
              '#5eead4',
              'spark'
            );
          }
        }
        continue;
      }

      if (ob.type === 'gravityPortal') {
        if (!this.triggeredIndices.has(i) && cRight > ob.x + 0.1 && cLeft < ob.x + w - 0.1 && cTop > ob.y && cBottom < ob.y + h) {
          this.triggeredIndices.add(i);
          const nextDir = ob.gravityDir ?? -1;
          if (this.gravityDir !== nextDir) {
            this.gravityDir = nextDir;
            this.vy = 3.5 * this.gravityDir;
            this.grounded = false;
            this.flashColor = nextDir === -1 ? '#fbbf24' : '#34d399';
            this.flashAlpha = 0.24;
            this.shakeMag = Math.max(this.shakeMag, 6);
            if (this.mode === 'PLAYING') soundEngine.playGravityFlip(nextDir === -1);
            this.spawnRing(cx, cy, this.flashColor, 2.5);
          }
        }
        continue;
      }

      if (ob.type === 'speedPortal') {
        if (!this.triggeredIndices.has(i) && cRight > ob.x + 0.1 && cLeft < ob.x + w - 0.1 && cTop > ob.y && cBottom < ob.y + h) {
          this.triggeredIndices.add(i);
          const nextMult = ob.speedMultiplier ?? 1.2;
          const faster = nextMult >= this.speedMult;
          this.speedMult = nextMult;
          this.flashColor = faster ? '#38bdf8' : '#34d399';
          this.flashAlpha = 0.2;
          this.shakeMag = Math.max(this.shakeMag, 5);
          if (this.mode === 'PLAYING') soundEngine.playSpeedChange(faster);
          this.spawnRing(cx, cy, this.flashColor, 2.3);
        }
        continue;
      }

      // Spikes: forgiving inset hitbox (classic Geometry Dash fairness!)
      if (ob.type === 'spike' || ob.type === 'miniSpike' || ob.type === 'ceilingSpike') {
        const insetX = 0.28;
        const insetBottom = ob.type === 'ceilingSpike' ? 0.24 : 0.08;
        const insetTop = ob.type === 'ceilingSpike' ? 0.08 : 0.26;

        const sLeft = ob.x + insetX;
        const sRight = ob.x + w - insetX;
        const sBottom = ob.y + insetBottom;
        const sTop = ob.y + h - insetTop;

        const pInset = 0.14;
        if (
          cRight - pInset > sLeft &&
          cLeft + pInset < sRight &&
          cTop - pInset > sBottom &&
          cBottom + pInset < sTop
        ) {
          this.triggerCrash();
          return;
        }
      }
    }
  }

  private triggerCrash(): void {
    this.dead = true;
    this.deathTimer = 0;
    this.hitstopTimer = PHYSICS.HITSTOP_DURATION;
    this.shakeMag = 14;
    this.flashColor = '#34d399';
    this.flashAlpha = 0.38;

    const cx = this.px + PHYSICS.PLAYER_SIZE * 0.5;
    const cy = this.py + PHYSICS.PLAYER_SIZE * 0.5;

    this.spawnRing(cx, cy, '#6ee7b7', 2.8);
    // Dramatic triangle crystal shatter burst
    for (let i = 0; i < 34; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 3 + Math.random() * 14;
      this.spawnParticle(
        cx + (Math.random() - 0.5) * 0.3,
        cy + (Math.random() - 0.5) * 0.3,
        Math.cos(a) * spd,
        Math.sin(a) * spd + 2,
        4 + Math.random() * 7,
        0.3 + Math.random() * 0.32,
        i % 3 === 0 ? '#ecfdf5' : i % 3 === 1 ? '#34d399' : '#059669',
        'shard'
      );
    }

    if (this.mode === 'PLAYING') {
      soundEngine.playCrash();
      const pct = this.getPercent();
      this.callbacks.onCrash(pct, this.attempt);
    }
  }

  private onVictory(): void {
    this.mode = 'VICTORY';
    this.flashColor = '#6ee7b7';
    this.flashAlpha = 0.36;
    this.shakeMag = 7;
    soundEngine.playVictory();

    const cx = this.px + PHYSICS.PLAYER_SIZE * 0.5;
    const cy = this.py + PHYSICS.PLAYER_SIZE * 0.5;
    this.spawnRing(cx, cy, '#a7f3d0', 3.4);
    for (let i = 0; i < 42; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 4 + Math.random() * 13;
      this.spawnParticle(
        cx,
        cy,
        Math.cos(a) * spd,
        Math.sin(a) * spd,
        3.5 + Math.random() * 5,
        0.45 + Math.random() * 0.45,
        i % 2 === 0 ? '#6ee7b7' : '#ecfdf5',
        'spark'
      );
    }

    this.pushHud(true, 100);
    this.callbacks.onVictory(this.level.id, this.attempt);
  }

  private runDemoAutopilot(): void {
    if (!this.grounded) return;
    const lookAhead = 1.65;
    for (let i = 0; i < this.level.obstacles.length; i++) {
      const ob = this.level.obstacles[i];
      const dist = ob.x - (this.px + PHYSICS.PLAYER_SIZE);
      if (dist > 0 && dist < lookAhead) {
        if ((ob.type === 'spike' || ob.type === 'miniSpike') && Math.abs(ob.y - this.py) < 0.7) {
          this.jumpBufferTimer = 0.08;
          return;
        }
        if (ob.type === 'block' && ob.y + (ob.h ?? 1) > this.py + 0.2 && ob.y <= this.py + 0.4) {
          this.jumpBufferTimer = 0.08;
          return;
        }
      }
    }
  }

  private getPercent(): number {
    if (this.px <= 0) return 0;
    return Math.max(0, Math.min(100, Math.floor((this.px / this.level.length) * 100)));
  }

  private pushHud(force: boolean, overridePercent?: number): void {
    const pct = overridePercent ?? this.getPercent();
    if (
      force ||
      pct !== this.lastHudPercent ||
      this.gravityDir !== this.lastHudGrav ||
      this.speedMult !== this.lastHudSpeed ||
      this.attempt !== this.lastHudAttempt
    ) {
      this.lastHudPercent = pct;
      this.lastHudGrav = this.gravityDir;
      this.lastHudSpeed = this.speedMult;
      this.lastHudAttempt = this.attempt;
      this.callbacks.onHudUpdate({
        percent: pct,
        attempt: this.attempt,
        gravityDir: this.gravityDir,
        speedMultiplier: this.speedMult,
      });
    }
  }

  private spawnParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    maxLife: number,
    color: string,
    shape: 'spark' | 'shard' | 'ring'
  ): void {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) {
        p.active = true;
        p.x = x;
        p.y = y;
        p.vx = vx;
        p.vy = vy;
        p.size = size;
        p.life = 0;
        p.maxLife = maxLife;
        p.color = color;
        p.shape = shape;
        p.angle = Math.random() * Math.PI * 2;
        p.vAngle = (Math.random() - 0.5) * 14;
        return;
      }
    }
  }

  private spawnRing(x: number, y: number, color: string, maxRadiusTiles: number): void {
    this.spawnParticle(x, y, 0, 0, maxRadiusTiles, 0.34, color, 'ring');
  }

  private updateParticles(dt: number): void {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        continue;
      }
      if (p.shape !== 'ring') {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy -= 18 * dt;
        p.angle += p.vAngle * dt;
      }
    }
  }

  // ============================================================================
  // COORDINATE TRANSFORMS (Tile World -> Screen Pixels)
  // ============================================================================
  private worldToScreenX(wx: number): number {
    const anchorX = this.width < 640 ? this.width * 0.22 : this.width * 0.26;
    return anchorX + (wx - this.camX) * this.tilePx;
  }

  private worldToScreenY(wy: number): number {
    const floorScreenY = this.height * 0.78 + (this.camY - 3.2) * this.tilePx * 0.35;
    return floorScreenY - wy * this.tilePx;
  }

  // ============================================================================
  // RENDERING PIPELINE (60fps HTML5 Canvas)
  // ============================================================================
  private render(): void {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    ctx.save();

    // Camera Shake offset
    if (this.shakeMag > 0.2) {
      const sx = (Math.random() - 0.5) * this.shakeMag;
      const sy = (Math.random() - 0.5) * this.shakeMag;
      ctx.translate(sx, sy);
    }

    // 1. Deep Emerald Night Sky Gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
    skyGrad.addColorStop(0, this.level.bgTopHex);
    skyGrad.addColorStop(0.68, this.level.bgBottomHex);
    skyGrad.addColorStop(1, '#020806');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(-20, -20, w + 40, h + 40);

    // Beat-reactive ambient emerald horizon glow
    const glowAlpha = 0.09 + this.beatPulse * 0.08;
    const floorY = this.worldToScreenY(0);
    const horizonGlow = ctx.createRadialGradient(
      w * 0.35,
      floorY,
      20,
      w * 0.35,
      floorY,
      Math.max(w, h) * 0.65
    );
    horizonGlow.addColorStop(0, `rgba(16, 185, 129, ${glowAlpha.toFixed(3)})`);
    horizonGlow.addColorStop(0.55, `rgba(16, 185, 129, ${(glowAlpha * 0.28).toFixed(3)})`);
    horizonGlow.addColorStop(1, 'rgba(4, 13, 10, 0)');
    ctx.fillStyle = horizonGlow;
    ctx.fillRect(0, 0, w, h);

    // 2. Parallax Prism Mountains & Subtle Energy Grid
    this.renderBackgroundParallax(ctx, floorY);

    // 3. Speed Lines when Turbo/Fast active
    if (this.speedMult > 1.08) {
      this.renderSpeedLines(ctx);
    }

    // 4. Floor & Ceiling Glass Energy Tracks
    this.renderFloorAndCeiling(ctx);

    // 5. Finish Prism Arch
    this.renderFinishGate(ctx);

    // 6. Obstacles (visible frustum culled)
    this.renderObstacles(ctx);

    // 7. Energy Ribbon Trail
    this.renderTrail(ctx);

    // 8. Sharp Triangle Hero (with Emerald Lightning Bolt)
    if (!this.dead) {
      this.renderPlayer(ctx);
    }

    // 9. Pooled Particles & Shockwaves
    this.renderParticles(ctx);

    // 10. Impact / Portal Flash Overlay
    if (this.flashAlpha > 0.01) {
      ctx.fillStyle = this.hexToRgba(this.flashColor, this.flashAlpha);
      ctx.fillRect(-20, -20, w + 40, h + 40);
    }

    ctx.restore();
  }

  private renderBackgroundParallax(ctx: CanvasRenderingContext2D, floorY: number): void {
    const w = this.width;
    const ceilY = this.worldToScreenY(PHYSICS.CEILING_Y);

    // Distant geometric prism silhouettes (0.14x parallax)
    const span = 260;
    const offsetFar = ((this.camX * this.tilePx * 0.14) % span + span) % span;
    ctx.fillStyle = 'rgba(9, 34, 25, 0.55)';
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.09)';
    ctx.lineWidth = 1;

    for (let x = -offsetFar - span; x < w + span; x += span) {
      const peakH = 110 + ((Math.round((x + offsetFar) / span) * 47) & 63);
      ctx.beginPath();
      ctx.moveTo(x, floorY);
      ctx.lineTo(x + span * 0.48, floorY - peakH);
      ctx.lineTo(x + span, floorY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Mid-layer translucent architectural grid lines (0.35x parallax)
    const gridSpacing = this.tilePx * 2;
    const offsetMid = ((this.camX * this.tilePx * 0.35) % gridSpacing + gridSpacing) % gridSpacing;
    ctx.strokeStyle = `rgba(52, 211, 153, ${(0.045 + this.beatPulse * 0.03).toFixed(3)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = -offsetMid; x < w; x += gridSpacing) {
      ctx.moveTo(x, Math.max(0, ceilY));
      ctx.lineTo(x, floorY);
    }
    for (let y = floorY - gridSpacing; y > ceilY; y -= gridSpacing) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();

    // Subtle floating geometric diamonds in mid-ground
    const dSpan = 340;
    const dOff = ((this.camX * this.tilePx * 0.25) % dSpan + dSpan) % dSpan;
    ctx.strokeStyle = 'rgba(110, 231, 183, 0.08)';
    for (let x = -dOff; x < w + dSpan; x += dSpan) {
      const cy = ceilY + (floorY - ceilY) * 0.38;
      const r = 16 + this.beatPulse * 4;
      ctx.beginPath();
      ctx.moveTo(x, cy - r);
      ctx.lineTo(x + r, cy);
      ctx.lineTo(x, cy + r);
      ctx.lineTo(x - r, cy);
      ctx.closePath();
      ctx.stroke();
    }
  }

  private renderSpeedLines(ctx: CanvasRenderingContext2D): void {
    const intensity = Math.min(1, (this.speedMult - 1.05) * 2.5);
    ctx.strokeStyle = `rgba(110, 231, 183, ${(0.12 * intensity).toFixed(3)})`;
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 8; i++) {
      const seed = (i * 197 + Math.floor(this.elapsedTime * 28) * 31) % 1000;
      const y = (seed / 1000) * this.height * 0.8;
      const x = ((1 - ((this.elapsedTime * 3.4 + i * 0.37) % 1)) * (this.width + 260)) - 130;
      const len = 70 + (i % 3) * 45;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + len, y);
      ctx.stroke();
    }
  }

  private renderFloorAndCeiling(ctx: CanvasRenderingContext2D): void {
    const w = this.width;
    const h = this.height;
    const floorY = this.worldToScreenY(0);
    const ceilY = this.worldToScreenY(PHYSICS.CEILING_Y);
    const tile = this.tilePx;
    const scrollPx = ((this.camX * tile) % tile + tile) % tile;

    // Floor deep glass deck
    const floorGrad = ctx.createLinearGradient(0, floorY, 0, h);
    floorGrad.addColorStop(0, '#072219');
    floorGrad.addColorStop(0.35, '#04140f');
    floorGrad.addColorStop(1, '#020806');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, floorY, w, h - floorY + 20);

    // Floor tile grid lines
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = -scrollPx; x < w + tile; x += tile) {
      ctx.moveTo(x, floorY);
      ctx.lineTo(x, h);
    }
    ctx.moveTo(0, floorY + tile);
    ctx.lineTo(w, floorY + tile);
    ctx.stroke();

    // Glowing emerald laser rail along floor
    ctx.save();
    ctx.shadowColor = this.level.accentHex;
    ctx.shadowBlur = 14 + this.beatPulse * 8;
    ctx.strokeStyle = '#6ee7b7';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, floorY);
    ctx.lineTo(w, floorY);
    ctx.stroke();
    ctx.restore();

    // Ceiling dark glass beam (clearly marks inverted gravity boundary)
    if (ceilY > -40) {
      const ceilGrad = ctx.createLinearGradient(0, 0, 0, ceilY);
      ceilGrad.addColorStop(0, '#020806');
      ceilGrad.addColorStop(1, '#061c15');
      ctx.fillStyle = ceilGrad;
      ctx.fillRect(0, -20, w, ceilY + 20);

      ctx.strokeStyle = this.gravityDir === -1 ? 'rgba(251, 191, 36, 0.65)' : 'rgba(52, 211, 153, 0.28)';
      ctx.lineWidth = this.gravityDir === -1 ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.moveTo(0, ceilY);
      ctx.lineTo(w, ceilY);
      ctx.stroke();
    }
  }

  private renderFinishGate(ctx: CanvasRenderingContext2D): void {
    const gx = this.worldToScreenX(this.level.length);
    if (gx < -100 || gx > this.width + 160) return;

    const floorY = this.worldToScreenY(0);
    const ceilY = this.worldToScreenY(PHYSICS.CEILING_Y);
    const gateW = this.tilePx * 1.1;

    const grad = ctx.createLinearGradient(gx - gateW, 0, gx + gateW, 0);
    grad.addColorStop(0, 'rgba(16, 185, 129, 0)');
    grad.addColorStop(0.5, 'rgba(110, 231, 183, 0.34)');
    grad.addColorStop(1, 'rgba(16, 185, 129, 0)');

    ctx.fillStyle = grad;
    ctx.fillRect(gx - gateW, ceilY, gateW * 2, floorY - ceilY);

    ctx.save();
    ctx.shadowColor = '#6ee7b7';
    ctx.shadowBlur = 18;
    ctx.strokeStyle = '#d1fae5';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(gx, ceilY);
    ctx.lineTo(gx, floorY);
    ctx.stroke();
    ctx.restore();
  }

  private renderObstacles(ctx: CanvasRenderingContext2D): void {
    const obstacles = this.level.obstacles;
    const minVisibleX = this.camX - 7;
    const maxVisibleX = this.camX + this.width / this.tilePx + 4;

    for (let i = 0; i < obstacles.length; i++) {
      const ob = obstacles[i];
      const w = ob.w ?? 1;
      if (ob.x + w < minVisibleX || ob.x > maxVisibleX) continue;

      switch (ob.type) {
        case 'block':
          this.drawBlock(ctx, ob);
          break;
        case 'spike':
        case 'miniSpike':
        case 'ceilingSpike':
          this.drawSpike(ctx, ob);
          break;
        case 'jumpPad':
          this.drawJumpPad(ctx, ob);
          break;
        case 'jumpOrb':
          this.drawJumpOrb(ctx, ob, this.triggeredIndices.has(i));
          break;
        case 'gravityPortal':
          this.drawGravityPortal(ctx, ob);
          break;
        case 'speedPortal':
          this.drawSpeedPortal(ctx, ob);
          break;
      }
    }
  }

  private drawBlock(ctx: CanvasRenderingContext2D, ob: Obstacle): void {
    const x = this.worldToScreenX(ob.x);
    const w = (ob.w ?? 1) * this.tilePx;
    const h = (ob.h ?? 1) * this.tilePx;
    const y = this.worldToScreenY(ob.y + (ob.h ?? 1));

    // Liquid Glass obsidian block body
    const grad = ctx.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, 'rgba(14, 52, 39, 0.92)');
    grad.addColorStop(0.5, 'rgba(6, 26, 19, 0.94)');
    grad.addColorStop(1, 'rgba(4, 16, 12, 0.96)');

    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);

    // Subtle internal glass refraction diagonal sheen
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();

    ctx.fillStyle = 'rgba(167, 243, 208, 0.08)';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w * 0.55, y);
    ctx.lineTo(x + w * 0.25, y + h);
    ctx.lineTo(x, y + h);
    ctx.closePath();
    ctx.fill();

    // Inner tile subdivisions for clean visual rhythm
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.12)';
    ctx.lineWidth = 1;
    const cols = Math.round(ob.w ?? 1);
    for (let c = 1; c < cols; c++) {
      const gx = x + c * this.tilePx;
      ctx.beginPath();
      ctx.moveTo(gx, y);
      ctx.lineTo(gx, y + h);
      ctx.stroke();
    }
    ctx.restore();

    // Crisp outer rim
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 0.75, y + 0.75, w - 1.5, h - 1.5);

    // Specular luminous landing surface highlight (top for normal gravity, bottom for inverted)
    ctx.fillStyle = '#6ee7b7';
    ctx.fillRect(x + 1, y, w - 2, 3);
    if (this.gravityDir === -1) {
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(x + 1, y + h - 3, w - 2, 3);
    }
  }

  private drawSpike(ctx: CanvasRenderingContext2D, ob: Obstacle): void {
    const x = this.worldToScreenX(ob.x);
    const w = (ob.w ?? 1) * this.tilePx;
    const h = (ob.h ?? 1) * this.tilePx;
    const baseY = this.worldToScreenY(ob.y);
    const topY = this.worldToScreenY(ob.y + (ob.h ?? 1));
    const isCeiling = ob.type === 'ceilingSpike';

    ctx.save();
    ctx.beginPath();
    if (isCeiling) {
      ctx.moveTo(x + 2, topY);
      ctx.lineTo(x + w - 2, topY);
      ctx.lineTo(x + w * 0.5, baseY);
    } else {
      ctx.moveTo(x + 2, baseY);
      ctx.lineTo(x + w - 2, baseY);
      ctx.lineTo(x + w * 0.5, topY);
    }
    ctx.closePath();

    const grad = ctx.createLinearGradient(x, isCeiling ? topY : topY, x, baseY);
    grad.addColorStop(0, isCeiling ? '#061a14' : '#0f3d2d');
    grad.addColorStop(1, isCeiling ? '#10b981' : '#051510');
    ctx.fillStyle = grad;
    ctx.fill();

    // Razor crystal edge
    ctx.strokeStyle = isCeiling ? '#fbbf24' : '#34d399';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Inner crystal facet line
    ctx.beginPath();
    ctx.moveTo(x + w * 0.5, isCeiling ? baseY : topY);
    ctx.lineTo(x + w * 0.5, isCeiling ? topY + h * 0.22 : baseY - h * 0.22);
    ctx.strokeStyle = 'rgba(209, 250, 229, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.restore();
  }

  private drawJumpPad(ctx: CanvasRenderingContext2D, ob: Obstacle): void {
    const x = this.worldToScreenX(ob.x);
    const w = (ob.w ?? 1.1) * this.tilePx;
    const baseY = this.worldToScreenY(ob.y);
    const h = Math.max(10, (ob.h ?? 0.32) * this.tilePx);
    const pulse = 0.75 + Math.sin(this.elapsedTime * 9) * 0.25;

    ctx.save();
    ctx.shadowColor = '#5eead4';
    ctx.shadowBlur = 16 * pulse;

    // Glowing luminous arc pad
    ctx.beginPath();
    ctx.moveTo(x + 2, baseY);
    ctx.quadraticCurveTo(x + w * 0.5, baseY - h * 1.45, x + w - 2, baseY);
    ctx.closePath();
    ctx.fillStyle = '#5eead4';
    ctx.fill();

    ctx.strokeStyle = '#ecfdf5';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Floating upward chevron telegraph
    const lift = ((this.elapsedTime * 24) % 14);
    ctx.strokeStyle = `rgba(167, 243, 208, ${(1 - lift / 14) * 0.85})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.32, baseY - h - 4 - lift);
    ctx.lineTo(x + w * 0.5, baseY - h - 10 - lift);
    ctx.lineTo(x + w * 0.68, baseY - h - 4 - lift);
    ctx.stroke();
    ctx.restore();
  }

  private drawJumpOrb(ctx: CanvasRenderingContext2D, ob: Obstacle, used: boolean): void {
    const cx = this.worldToScreenX(ob.x + (ob.w ?? 1.05) * 0.5);
    const cy = this.worldToScreenY(ob.y + (ob.h ?? 1.05) * 0.5);
    const r = this.tilePx * 0.44;
    const pulse = 1 + Math.sin(this.elapsedTime * 8) * 0.08;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalAlpha = used ? 0.3 : 1;

    // Outer dashed spinning ring
    ctx.save();
    ctx.rotate(this.elapsedTime * 3.2);
    ctx.shadowColor = '#5eead4';
    ctx.shadowBlur = used ? 0 : 18;
    ctx.strokeStyle = '#6ee7b7';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, r * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Inner bright prism core
    ctx.fillStyle = 'rgba(16, 185, 129, 0.32)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.68, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(-this.elapsedTime * 2);
    ctx.fillStyle = '#ecfdf5';
    const d = r * 0.36;
    ctx.beginPath();
    ctx.moveTo(0, -d);
    ctx.lineTo(d, 0);
    ctx.lineTo(0, d);
    ctx.lineTo(-d, 0);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  private drawGravityPortal(ctx: CanvasRenderingContext2D, ob: Obstacle): void {
    const x = this.worldToScreenX(ob.x + (ob.w ?? 1) * 0.5);
    const topY = this.worldToScreenY(ob.y + (ob.h ?? 6.9));
    const botY = this.worldToScreenY(ob.y);
    const height = botY - topY;
    const isInvert = (ob.gravityDir ?? -1) === -1;
    const color = isInvert ? '#fbbf24' : '#34d399';
    const rx = this.tilePx * 0.36;

    ctx.save();
    // Vertical energy field
    const grad = ctx.createLinearGradient(x - rx * 1.4, 0, x + rx * 1.4, 0);
    grad.addColorStop(0, this.hexToRgba(color, 0));
    grad.addColorStop(0.5, this.hexToRgba(color, 0.24));
    grad.addColorStop(1, this.hexToRgba(color, 0));
    ctx.fillStyle = grad;
    ctx.fillRect(x - rx * 1.4, topY, rx * 2.8, height);

    // Tall elliptical portal ring
    ctx.shadowColor = color;
    ctx.shadowBlur = 16;
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(x, topY + height * 0.5, rx, height * 0.48, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Directional arrows inside portal (non-hue-only affordance)
    const dir = isInvert ? -1 : 1;
    const animOffset = ((this.elapsedTime * 42) % 36) * dir;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.2;
    for (let k = -1; k <= 1; k++) {
      const ay = topY + height * 0.5 + k * 42 + animOffset;
      if (ay < topY + 24 || ay > botY - 24) continue;
      ctx.beginPath();
      ctx.moveTo(x - 8, ay - 6 * dir);
      ctx.lineTo(x, ay + 6 * dir);
      ctx.lineTo(x + 8, ay - 6 * dir);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawSpeedPortal(ctx: CanvasRenderingContext2D, ob: Obstacle): void {
    const x = this.worldToScreenX(ob.x + (ob.w ?? 1) * 0.5);
    const topY = this.worldToScreenY(ob.y + (ob.h ?? 6.9));
    const botY = this.worldToScreenY(ob.y);
    const height = botY - topY;
    const mult = ob.speedMultiplier ?? 1.2;
    const color = mult >= 1.22 ? '#fb7185' : mult > 1.02 ? '#38bdf8' : '#34d399';
    const rx = this.tilePx * 0.34;

    ctx.save();
    const grad = ctx.createLinearGradient(x - rx * 1.4, 0, x + rx * 1.4, 0);
    grad.addColorStop(0, this.hexToRgba(color, 0));
    grad.addColorStop(0.5, this.hexToRgba(color, 0.22));
    grad.addColorStop(1, this.hexToRgba(color, 0));
    ctx.fillStyle = grad;
    ctx.fillRect(x - rx * 1.4, topY, rx * 2.8, height);

    ctx.shadowColor = color;
    ctx.shadowBlur = 14;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.moveTo(x, topY);
    ctx.lineTo(x, botY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Forward chevron badges (1, 2, or 3 arrows)
    const count = mult >= 1.22 ? 3 : mult > 1.02 ? 2 : 1;
    const cy = topY + height * 0.5;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.6;
    for (let k = 0; k < count; k++) {
      const ox = x - (count - 1) * 6 + k * 12;
      ctx.beginPath();
      ctx.moveTo(ox - 5, cy - 11);
      ctx.lineTo(ox + 6, cy);
      ctx.lineTo(ox - 5, cy + 11);
      ctx.stroke();
    }
    ctx.restore();
  }

  private renderTrail(ctx: CanvasRenderingContext2D): void {
    if (this.trail.length < 2) return;

    ctx.save();
    for (let i = 1; i < this.trail.length; i++) {
      const prev = this.trail[i - 1];
      const curr = this.trail[i];
      const t = i / this.trail.length;
      const alpha = Math.max(0, (1 - curr.age / 0.34) * t * 0.55);

      ctx.strokeStyle = `rgba(52, 211, 153, ${alpha.toFixed(3)})`;
      ctx.lineWidth = Math.max(1.5, t * this.tilePx * 0.36);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(this.worldToScreenX(prev.x), this.worldToScreenY(prev.y));
      ctx.lineTo(this.worldToScreenX(curr.x), this.worldToScreenY(curr.y));
      ctx.stroke();
    }
    ctx.restore();
  }

  /**
   * VẼ NHÂN VẬT CHÍNH: LOGO TAM GIÁC FC TIA SÉT XANH NGỌC (CẠNH PHẲNG NẰM DƯỚI)
   */
  private renderPlayer(ctx: CanvasRenderingContext2D): void {
    const sizePx = PHYSICS.PLAYER_SIZE * this.tilePx;
    const cx = this.worldToScreenX(this.px + PHYSICS.PLAYER_SIZE * 0.5);
    const cy = this.worldToScreenY(this.py + PHYSICS.PLAYER_SIZE * 0.5);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(this.scaleX, this.scaleY * (this.gravityDir === -1 ? -1 : 1));
    ctx.rotate(this.angle);

    // Upright sharp triangle (△) with flat base resting flush on the floor rail
    const halfW = sizePx * 0.56;
    const topY = -sizePx * 0.52;
    const botY = sizePx * 0.49;

    const traceUprightPath = () => {
      ctx.beginPath();
      ctx.moveTo(0, topY);
      ctx.lineTo(halfW, botY);
      ctx.lineTo(-halfW, botY);
      ctx.closePath();
    };

    // 1. Emerald energy aura halo behind the triangle logo
    ctx.save();
    ctx.shadowColor = '#10b981';
    ctx.shadowBlur = 20 + this.beatPulse * 9;
    traceUprightPath();
    ctx.fillStyle = '#041610';
    ctx.fill();
    ctx.restore();

    if (this.playerLogoReady && this.playerLogoImg && this.playerLogoImg.naturalWidth > 0) {
      // 2. Clip strictly to upright triangle (flat edge at bottom) and fit logo edge-to-edge
      const iw = this.playerLogoImg.naturalWidth;
      const ih = this.playerLogoImg.naturalHeight;
      const sx = iw * 0.095;
      const sy = ih * 0.125;
      const sw = iw * 0.81;
      const sh = ih * 0.80;

      ctx.save();
      traceUprightPath();
      ctx.clip();
      // Rotate cropped downward shield 180° so its flat base aligns cleanly with the bottom edge
      ctx.rotate(Math.PI);
      ctx.drawImage(this.playerLogoImg, sx, sy, sw, sh, -halfW, -botY, halfW * 2, botY - topY);
      ctx.restore();
    } else {
      // Instant fallback triangle while logo image loads
      traceUprightPath();
      const bodyGrad = ctx.createLinearGradient(-halfW, topY, halfW, botY);
      bodyGrad.addColorStop(0, '#0d3d2c');
      bodyGrad.addColorStop(0.5, '#041610');
      bodyGrad.addColorStop(1, '#092c20');
      ctx.fillStyle = bodyGrad;
      ctx.fill();
    }

    // 3. Crisp specular emerald rim highlight around the upright triangle
    ctx.save();
    ctx.shadowColor = '#34d399';
    ctx.shadowBlur = 10;
    traceUprightPath();
    ctx.strokeStyle = '#6ee7b7';
    ctx.lineWidth = 2.2;
    ctx.lineJoin = 'miter';
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  private renderParticles(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;

      const t = p.life / p.maxLife;
      const alpha = Math.max(0, 1 - t);
      const sx = this.worldToScreenX(p.x);
      const sy = this.worldToScreenY(p.y);

      ctx.globalAlpha = alpha;

      if (p.shape === 'ring') {
        const radius = (0.25 + t * p.size) * this.tilePx;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1, (1 - t) * 4);
        ctx.beginPath();
        ctx.arc(sx, sy, radius, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.shape === 'shard') {
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(p.angle);
        ctx.fillStyle = p.color;
        const s = p.size * (1 - t * 0.45);
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.lineTo(s * 0.8, s * 0.7);
        ctx.lineTo(-s * 0.8, s * 0.7);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else {
        ctx.fillStyle = p.color;
        const s = p.size * (1 - t * 0.6);
        ctx.beginPath();
        ctx.arc(sx, sy, Math.max(0.8, s * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private hexToRgba(hex: string, alpha: number): string {
    const clean = hex.replace('#', '');
    const r = parseInt(clean.substring(0, 2), 16);
    const g = parseInt(clean.substring(2, 4), 16);
    const b = parseInt(clean.substring(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
  }
}
