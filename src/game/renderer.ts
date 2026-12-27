import { STAGE_BACKGROUNDS } from './assets';
import { getNewFighterSpec } from './fighterConfigs';
import { SKIN_BY_ID } from './skins';
import { STAGES } from './stages';
import type {
  ActiveDomain,
  CharacterId,
  DomainClashState,
  FighterState,
  GameSnapshot,
  KoBeam,
  Particle,
  Platform,
  Projectile,
  SlashEffect,
  StageDef,
  StageId,
  ToadTongueEffect,
} from './types';

interface CameraState {
  x: number;
  y: number;
  zoom: number;
}

interface TrailPoint {
  x: number;
  y: number;
  age: number;
}

const CHAR_TRAIL_COLOR: Partial<Record<CharacterId, string>> = {
  gojo: '#38bdf8',
  sukuna: '#ef4444',
  yuji: '#f43f5e',
  megumi: '#2dd4bf',
  nobara: '#f472b6',
  mahito: '#67e8f9',
  jogo: '#f97316',
  hanami: '#4ade80',
  dagon: '#38bdf8',
  todo: '#22d3ee',
  nanami: '#facc15',
  maki: '#34d399',
  yuta: '#e879f9',
  ryu: '#22d3ee',
  uro: '#60a5fa',
  kurourushi: '#f59e0b',
  dhruv: '#fde047',
  geto: '#a855f7',
  reggie: '#38bdf8',
  mai: '#a78bfa',
  inumaki: '#818cf8',
  kashimo: '#67e8f9',
  hakari: '#10b981',
  mechamaru: '#38bdf8',
  miwa: '#bae6fd',
};

// Canonical relative fighter height scales (feet stay strictly anchored at y = 0)
const CHARACTER_SCALES: Record<CharacterId, number> = {
  hanami: 1.22,
  mechamaru: 1.18,
  dagon: 1.17,
  todo: 1.14,
  nanami: 1.07,
  geto: 1.05,
  ryu: 1.04,
  hakari: 1.04,
  kurourushi: 1.04,
  gojo: 1.03,
  sukuna: 1.01,
  dhruv: 1.01,
  reggie: 0.99,
  kashimo: 0.97,
  yuji: 0.96,
  megumi: 0.96,
  yuta: 0.96,
  mahito: 0.95,
  maki: 0.94,
  uro: 0.93,
  nobara: 0.90,
  mai: 0.90,
  inumaki: 0.90,
  miwa: 0.89,
  jogo: 0.84,
};

export class GameRenderer {
  private bgImages: Partial<Record<StageId, HTMLImageElement>> = {};
  private cam: CameraState = { x: 0, y: -20, zoom: 1 };
  private time = 0;
  private fighterTrails = new Map<number, TrailPoint[]>();
  private projTrails = new Map<number, TrailPoint[]>();

  constructor() {
    if (typeof Image !== 'undefined') {
      (Object.keys(STAGE_BACKGROUNDS) as StageId[]).forEach((id) => {
        const src = STAGE_BACKGROUNDS[id];
        if (!src) return;
        const img = new Image();
        img.src = src;
        this.bgImages[id] = img;
      });
    }
  }

  resetCamera(stageId: StageId): void {
    this.fighterTrails.clear();
    this.projTrails.clear();
    this.cam = {
      x: 0,
      y: stageId === 'practice' ? 40 : 15,
      zoom: stageId === 'practice' ? 0.44 : 0.88,
    };
  }

  render(ctx: CanvasRenderingContext2D, width: number, height: number, snap: GameSnapshot, dt: number): void {
    this.time += dt;
    const stage = STAGES[snap.stageId];

    // Smooth dynamic Smash camera tracking both fighters
    this.updateCamera(width, height, snap, stage, dt);

    ctx.save();
    // 1. Background image (cover + parallax offset)
    this.drawBackground(ctx, width, height, snap.stageId);

    // Subtle dark scrim on standard arenas; keep Testing Grounds crisp bright white!
    if (snap.stageId !== 'testing') {
      const scrimGrad = ctx.createLinearGradient(0, 0, 0, height);
      scrimGrad.addColorStop(0, 'rgba(6, 9, 16, 0.25)');
      scrimGrad.addColorStop(0.75, 'rgba(6, 9, 16, 0.35)');
      scrimGrad.addColorStop(1, 'rgba(4, 6, 12, 0.72)');
      ctx.fillStyle = scrimGrad;
      ctx.fillRect(0, 0, width, height);
    }

    // Apply camera transform + screen shake
    const shakeX = snap.screenShake > 0 ? (Math.random() - 0.5) * snap.screenShake * 1.9 : 0;
    const shakeY = snap.screenShake > 0 ? (Math.random() - 0.5) * snap.screenShake * 1.9 : 0;

    ctx.translate(width / 2 + shakeX, height / 2 + shakeY);
    ctx.scale(this.cam.zoom, this.cam.zoom);
    ctx.translate(-this.cam.x, -this.cam.y);

    // 2. Stage pit warning ambiance on Practice map
    if (stage.isPractice) {
      this.drawPracticePitGuides(ctx, stage);
    }

    // 3. Stage platforms (+ temporary walkable Hanami root bridges/branches!)
    for (const p of stage.platforms) {
      this.drawPlatform(ctx, p);
    }
    for (const p of snap.tempPlatforms) {
      this.drawPlatform(ctx, p);
    }

    // Build ownerId -> active skin map so attacks, beams, slashes & domains adopt skin colors!
    const skinByOwner = new Map<number, (typeof SKIN_BY_ID)[string]>();
    for (const f of snap.fighters) {
      if (f.skinId && SKIN_BY_ID[f.skinId]) {
        skinByOwner.set(f.id, SKIN_BY_ID[f.skinId]);
      }
    }

    // 4. Afterimages, ribbon motion trails & back particles
    this.updateTrails(snap, dt);
    this.drawFighterTrails(ctx, snap);
    for (const p of snap.particles) {
      if (p.kind === 'afterimage' || p.kind === 'smoke') {
        this.drawParticle(ctx, p);
      }
    }

    // 5. Projectiles (Lapse: Blue ring drawn behind fighters for readability)
    for (const proj of snap.projectiles) {
      if (proj.kind === 'blue') this.drawBlueRangeRing(ctx, proj);
    }

    // 5b. Active Domain Expansion domes (interior atmosphere behind fighters)
    for (const dom of snap.domains) {
      this.drawDomainInterior(ctx, dom, skinByOwner.get(dom.ownerId));
    }
    if (snap.domainClash) {
      this.drawDomainClash(ctx, snap.domainClash);
    }

    // 6. Fighters
    for (const f of snap.fighters) {
      if (f.pose === 'ko') continue;
      this.drawFighter(ctx, f, snap);
    }

    // 6b. Megumi Toad (Gama) + elastic glossy pink tongue pull!
    for (const tongue of snap.toadTongues) {
      this.drawToadTongue(ctx, tongue);
    }

    // 6c. Domain spherical barrier rims in front so fighters visibly step in/out
    for (const dom of snap.domains) {
      this.drawDomainRim(ctx, dom, skinByOwner.get(dom.ownerId));
    }

    // 7. Continuous energy beams + projectile comet trails + foreground cores
    this.drawProjectileBeamsAndTrails(ctx, snap, skinByOwner);
    for (const proj of snap.projectiles) {
      this.drawProjectile(ctx, proj, skinByOwner.get(proj.ownerId));
    }

    // 8. Slash arcs (Sukuna slashes: pitch-black inside + luminous pure-white outline!)
    for (const s of snap.slashes) {
      this.drawSlash(ctx, s, s.ownerId !== undefined ? skinByOwner.get(s.ownerId) : undefined);
    }

    // 9. Foreground sparks / rings / lines
    for (const p of snap.particles) {
      if (p.kind !== 'afterimage' && p.kind !== 'smoke') {
        this.drawParticle(ctx, p);
      }
    }

    // 10. Floating damage popups
    for (const ft of snap.floatingTexts) {
      const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.5);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `800 ${Math.round(22 * ft.scale)}px "Barlow Condensed", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#090b10';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    // 11. KO blast beams
    for (const beam of snap.koBeams) {
      this.drawKoBeam(ctx, beam, stage);
    }

    ctx.restore();

    // 12. Screen-space anime radial impact lines during heavy zoom/hitstop (Rush slam / Hollow Pulse!)
    if (snap.hitstopTimer > 0.04 || (snap.zoomTarget && snap.zoomTarget.strength > 0.35)) {
      this.drawAnimeSpeedLines(ctx, width, height, Math.min(1, snap.hitstopTimer * 8 + (snap.zoomTarget?.strength ?? 0) * 0.5));
    }

    // 12b. Final Smash dramatic dim flash & ultimate callout banner
    if (snap.finalFlashTimer > 0) {
      const flashAlpha = Math.min(0.42, snap.finalFlashTimer * 0.55);
      ctx.save();
      ctx.fillStyle = `rgba(4, 6, 14, ${flashAlpha})`;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
    if (snap.finalBanner) {
      const b = snap.finalBanner;
      const progress = 1 - b.timer / b.maxTimer;
      const alpha = progress < 0.14 ? progress / 0.14 : progress > 0.78 ? (1 - progress) / 0.22 : 1;
      const slideX = progress < 0.14 ? (1 - progress / 0.14) * -90 : 0;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.translate(width / 2 + slideX, height * 0.2);

      // Bold slanted anime banner strip
      ctx.fillStyle = 'rgba(7, 10, 18, 0.88)';
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-260, -34);
      ctx.lineTo(280, -34);
      ctx.lineTo(255, 32);
      ctx.lineTo(-285, 32);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.font = '800 34px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 16;
      ctx.fillText(b.text, 0, 8);
      ctx.shadowBlur = 0;

      ctx.font = '600 13px "Inter", sans-serif';
      ctx.fillStyle = b.color;
      ctx.fillText(`${b.subtitle.toUpperCase()} · FINAL SMASH`, 0, -16);
      ctx.restore();
    }

    // 12c. Wave Mode dramatic entrance / clear banner
    if (snap.waveBanner) {
      const wb = snap.waveBanner;
      const progress = 1 - wb.timer / wb.maxTimer;
      const alpha = progress < 0.14 ? progress / 0.14 : progress > 0.78 ? (1 - progress) / 0.22 : 1;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.translate(width / 2, height * 0.24);
      ctx.fillStyle = 'rgba(7, 10, 18, 0.88)';
      ctx.strokeStyle = wb.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-240, -34, 480, 68, 12);
      ctx.fill();
      ctx.stroke();

      ctx.font = '800 32px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = wb.color;
      ctx.shadowBlur = 14;
      ctx.fillText(wb.text, 0, 6);
      ctx.shadowBlur = 0;

      ctx.font = '700 12px "Inter", sans-serif';
      ctx.fillStyle = wb.color;
      ctx.fillText(wb.subtitle.toUpperCase(), 0, 24);
      ctx.restore();
    }

    // 13. Off-screen fighter directional arrows
    this.drawOffscreenIndicators(ctx, width, height, snap);
  }

  private getHudMargins(height: number, snap: GameSnapshot): { top: number; bottom: number } {
    const playerCount = snap.fighters.filter(
      (f) => !f.isCurse && !f.isShadowClone && !f.isTransfiguredHuman && !f.isMahoraga
    ).length;
    const rawBottom = playerCount >= 5 ? 116 : 132;
    const bottom = Math.min(height * 0.24, rawBottom);
    const top = Math.min(height * 0.14, snap.domainClash ? 124 : 72);
    return { top, bottom };
  }

  private updateCamera(width: number, height: number, snap: GameSnapshot, stage: StageDef, dt: number): void {
    const active = snap.fighters.filter((f) => f.pose !== 'ko');
    if (active.length === 0) return;

    const { top: topMargin, bottom: bottomMargin } = this.getHudMargins(height, snap);
    const playableH = Math.max(260, height - topMargin - bottomMargin);

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    for (const f of active) {
      minX = Math.min(minX, f.x - 160);
      maxX = Math.max(maxX, f.x + 160);
      minY = Math.min(minY, f.y - 220);
      maxY = Math.max(maxY, f.y + 120);
    }

    let targetX = (minX + maxX) / 2;
    let targetY = (minY + maxY) / 2;

    if (snap.zoomTarget && snap.zoomTarget.strength > 0.05) {
      targetX += (snap.zoomTarget.x - targetX) * snap.zoomTarget.strength * 0.35;
      targetY += (snap.zoomTarget.y - targetY) * snap.zoomTarget.strength * 0.35;
    }

    const spanX = Math.max(760, maxX - minX + 260);
    const spanY = Math.max(430, maxY - minY + 180);

    const zoomX = width / spanX;
    const zoomY = playableH / spanY;
    const maxZoom = stage.isPractice ? 0.96 : 1.08;
    const minZoom = stage.isPractice ? 0.28 : 0.56;
    let targetZoom = Math.min(zoomX, zoomY);
    if (snap.zoomTarget && snap.zoomTarget.strength > 0.05) {
      targetZoom *= 1 + snap.zoomTarget.strength * 0.14;
    }
    targetZoom = Math.max(minZoom, Math.min(maxZoom, targetZoom));

    // Shift camera target downward in world space so the playable stage lifts cleanly ABOVE the bottom HUD cards!
    const verticalCenterOffsetPx = (bottomMargin - topMargin) * 0.5;
    targetY += verticalCenterOffsetPx / targetZoom;

    const smooth = Math.min(1, dt * 6.5);
    this.cam.x += (targetX - this.cam.x) * smooth;
    this.cam.y += (targetY - this.cam.y) * smooth;
    this.cam.zoom += (targetZoom - this.cam.zoom) * smooth;
  }

  private updateTrails(snap: GameSnapshot, dt: number): void {
    const activeFighterIds = new Set<number>();
    for (const f of snap.fighters) {
      if (f.pose === 'ko' || f.respawnTimer > 0) continue;
      activeFighterIds.add(f.id);
      const speed = Math.hypot(f.vx, f.vy);
      const showTrail =
        !f.isCurse &&
        (speed > 390 ||
          f.activeMove !== null ||
          f.dodgeTimer > 0 ||
          f.pose === 'tumble' ||
          f.pose === 'rush_dash' ||
          f.pose === 'rush_chase' ||
          f.pose === 'rush_slam' ||
          f.nueRideActive);

      let list = this.fighterTrails.get(f.id);
      if (!list) {
        list = [];
        this.fighterTrails.set(f.id, list);
      }
      for (let i = list.length - 1; i >= 0; i--) {
        list[i].age += dt;
        if (list[i].age > 0.24) list.splice(i, 1);
      }
      if (showTrail) {
        const last = list[list.length - 1];
        if (!last || Math.hypot(f.x - last.x, f.y - 38 - last.y) > 8) {
          list.push({ x: f.x, y: f.y - 38, age: 0 });
          if (list.length > 14) list.shift();
        }
      }
    }
    for (const id of Array.from(this.fighterTrails.keys())) {
      if (!activeFighterIds.has(id)) this.fighterTrails.delete(id);
    }

    const activeProjIds = new Set<number>();
    for (const p of snap.projectiles) {
      activeProjIds.add(p.id);
      let list = this.projTrails.get(p.id);
      if (!list) {
        list = [];
        this.projTrails.set(p.id, list);
      }
      for (let i = list.length - 1; i >= 0; i--) {
        list[i].age += dt;
        if (list[i].age > 0.26) list.splice(i, 1);
      }
      const last = list[list.length - 1];
      if (!last || Math.hypot(p.x - last.x, p.y - last.y) > 6) {
        list.push({ x: p.x, y: p.y, age: 0 });
        if (list.length > 16) list.shift();
      }
    }
    for (const id of Array.from(this.projTrails.keys())) {
      if (!activeProjIds.has(id)) this.projTrails.delete(id);
    }
  }

  private drawFighterTrails(ctx: CanvasRenderingContext2D, snap: GameSnapshot): void {
    for (const f of snap.fighters) {
      const pts = this.fighterTrails.get(f.id);
      if (!pts || pts.length < 2) continue;
      const baseColor =
        f.character === 'mahito' && f.activeMove === 'dspecial'
          ? '#a855f7'
          : f.dodgeTimer > 0
          ? '#67e8f9'
          : CHAR_TRAIL_COLOR[f.character] ?? '#38bdf8';

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1];
        const b = pts[i];
        if (Math.hypot(b.x - a.x, b.y - a.y) > 260) continue; // skip teleports/boogie woogie
        const frac = i / pts.length;
        const lifeFade = Math.max(0, 1 - b.age / 0.24);
        ctx.globalAlpha = frac * lifeFade * (f.dodgeTimer > 0 ? 0.58 : 0.36);
        ctx.strokeStyle = baseColor;
        ctx.lineWidth = (f.activeMove === 'final' ? 28 : 18) * frac;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();

        ctx.globalAlpha = frac * lifeFade * 0.25;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 6 * frac;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawProjectileBeamsAndTrails(
    ctx: CanvasRenderingContext2D,
    snap: GameSnapshot,
    skinByOwner: Map<number, (typeof SKIN_BY_ID)[string]>
  ): void {
    for (const p of snap.projectiles) {
      const ownerSkin = skinByOwner.get(p.ownerId);
      const baseColor =
        p.kind === 'love_beam'
          ? '#e879f9'
          : p.kind === 'granite_blast'
          ? '#22d3ee'
          : p.kind === 'mecha_beam'
          ? '#38bdf8'
          : p.kind === 'flower_beam'
          ? '#facc15'
          : p.kind === 'fire_arrow'
          ? '#f97316'
          : p.kind === 'hollow_200' || p.kind === 'purple'
          ? '#a855f7'
          : p.kind === 'red'
          ? '#ef4444'
          : p.kind === 'blue'
          ? '#38bdf8'
          : p.kind === 'lightning_bolt'
          ? '#22d3ee'
          : p.kind === 'uzumaki'
          ? '#9333ea'
          : p.kind === 'transfigure'
          ? '#67e8f9'
          : p.kind === 'ember' || p.kind === 'magma_meteor'
          ? '#f97316'
          : p.kind === 'water_wave' ||
            p.kind === 'shinigami_fish' ||
            p.kind === 'water_bubble' ||
            p.kind === 'water_suction' ||
            p.kind === 'water_slam'
          ? '#38bdf8'
          : p.kind === 'ratio_wave' || p.kind === 'receipt_burst'
          ? '#facc15'
          : p.kind === 'nail' || p.kind === 'hairpin'
          ? '#f472b6'
          : p.kind === 'root_spike' || p.kind === 'wood_ball'
          ? '#84cc16'
          : p.kind === 'sky_ripple'
          ? '#93c5fd'
          : p.kind === 'revolver_shot'
          ? '#c4b5fd'
          : p.kind === 'simple_slash'
          ? '#bae6fd'
          : p.kind === 'dismantle'
          ? '#ffffff'
          : '#cbd5e1';
      const color = ownerSkin?.attackColor ?? baseColor;

      // 1. Continuous glowing laser beam straight from firing origin to current head!
      const isBeam =
        p.kind === 'love_beam' ||
        p.kind === 'granite_blast' ||
        p.kind === 'mecha_beam' ||
        p.kind === 'flower_beam' ||
        p.kind === 'fire_arrow' ||
        p.kind === 'hollow_200' ||
        p.kind === 'purple' ||
        p.kind === 'red' ||
        p.kind === 'lightning_bolt' ||
        p.kind === 'uzumaki';

      if (isBeam && p.originX !== undefined && p.originY !== undefined) {
        const dx = p.x - p.originX;
        const dy = p.y - p.originY;
        const len = Math.hypot(dx, dy);
        if (len > 14) {
          const pulse = 1 + Math.sin(this.time * 38 + p.id) * 0.12;
          const beamW =
            p.kind === 'flower_beam'
              ? p.radius * (p.inDomain ? 1.85 : 1.55)
              : p.kind === 'love_beam'
              ? p.radius * 1.45
              : p.kind === 'hollow_200'
              ? p.radius * 1.2
              : p.kind === 'granite_blast' || p.kind === 'mecha_beam'
              ? p.radius * 1.15
              : p.kind === 'fire_arrow'
              ? p.radius * 0.95
              : p.radius * 0.72;
          ctx.save();
          ctx.lineCap = 'round';
          // Outer soft bloom shaft
          ctx.globalAlpha = p.kind === 'flower_beam' && p.inDomain ? 0.42 : 0.3;
          ctx.strokeStyle = color;
          ctx.lineWidth = beamW * 1.9 * pulse;
          ctx.beginPath();
          ctx.moveTo(p.originX, p.originY);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();

          // Vibrant plasma core
          if (p.kind === 'lightning_bolt') {
            ctx.globalAlpha = 0.92;
            ctx.strokeStyle = '#67e8f9';
            ctx.lineWidth = beamW * 0.9;
            ctx.beginPath();
            ctx.moveTo(p.originX, p.originY);
            const steps = Math.max(4, Math.min(12, Math.floor(len / 48)));
            for (let i = 1; i < steps; i++) {
              const t = i / steps;
              const jitter = Math.sin(this.time * 65 + i * 3.7 + p.id) * 18;
              const nx = -dy / len;
              const ny = dx / len;
              ctx.lineTo(p.originX + dx * t + nx * jitter, p.originY + dy * t + ny * jitter);
            }
            ctx.lineTo(p.x, p.y);
            ctx.stroke();
          } else {
            ctx.globalAlpha = p.kind === 'flower_beam' ? 0.84 : 0.72;
            ctx.strokeStyle = color;
            ctx.lineWidth = beamW * pulse;
            ctx.beginPath();
            ctx.moveTo(p.originX, p.originY);
            ctx.lineTo(p.x, p.y);
            ctx.stroke();
          }

          // Traveling solar energy rings along Hanami's thick beam!
          if (p.kind === 'flower_beam') {
            const ringCount = p.inDomain ? 8 : 5;
            ctx.strokeStyle = p.inDomain ? '#fef08a' : '#ffffff';
            ctx.lineWidth = p.inDomain ? 5 : 3.2;
            for (let r = 0; r < ringCount; r++) {
              const frac = ((this.time * 2.6 + r / ringCount) % 1);
              const rx = p.originX + dx * frac;
              const ry = p.originY + dy * frac;
              ctx.globalAlpha = (1 - frac * 0.45) * 0.78;
              ctx.beginPath();
              ctx.ellipse(rx, ry, 14, beamW * 0.72 * pulse, 0, 0, Math.PI * 2);
              ctx.stroke();
            }
          }

          // Blinding white inner laser filament
          ctx.globalAlpha = 0.94;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = Math.max(4, beamW * (p.kind === 'flower_beam' ? 0.42 : 0.34) * pulse);
          ctx.beginPath();
          ctx.moveTo(p.originX, p.originY);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();

          // Expanding muzzle flare ring at firing origin
          ctx.globalAlpha = Math.max(0.22, (p.life / p.maxLife) * 0.9);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = p.kind === 'flower_beam' ? 5 : 3;
          ctx.beginPath();
          ctx.arc(p.originX, p.originY, beamW * 0.68 * pulse, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      // 2. Smooth tapered comet ribbon trail behind EVERY projectile
      const pts = this.projTrails.get(p.id);
      if (
        pts &&
        pts.length >= 2 &&
        p.kind !== 'blue' &&
        p.kind !== 'rabbit' &&
        p.kind !== 'orbit_shikigami' &&
        p.kind !== 'fire_burst' &&
        p.kind !== 'lava_geyser' &&
        p.kind !== 'water_bubble' &&
        p.kind !== 'water_suction' &&
        p.kind !== 'water_slam'
      ) {
        ctx.save();
        ctx.lineCap = 'round';
        for (let i = 1; i < pts.length; i++) {
          const a = pts[i - 1];
          const b = pts[i];
          const frac = i / pts.length;
          const lifeFade = Math.max(0, 1 - b.age / 0.26);
          ctx.globalAlpha = frac * lifeFade * 0.55;
          ctx.strokeStyle = color;
          ctx.lineWidth = Math.max(2, p.radius * 0.92 * frac);
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();

          ctx.globalAlpha = frac * lifeFade * 0.42;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = Math.max(1, p.radius * 0.34 * frac);
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }

  private drawBackground(ctx: CanvasRenderingContext2D, width: number, height: number, stageId: StageId): void {
    if (stageId === 'testing') {
      // Crisp bright white blueprint template arena!
      const grad = ctx.createLinearGradient(0, 0, 0, height);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.75, '#f1f5f9');
      grad.addColorStop(1, '#e2e8f0');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Subtle architectural grid lines
      const grid = 48;
      const offX = ((-this.cam.x * 0.15) % grid + grid) % grid;
      const offY = ((-this.cam.y * 0.15) % grid + grid) % grid;
      ctx.save();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.34)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = offX - grid; x < width + grid; x += grid) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
      }
      for (let y = offY - grid; y < height + grid; y += grid) {
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
      }
      ctx.stroke();

      // Major grid lines every 4 cells
      ctx.strokeStyle = 'rgba(100, 116, 139, 0.28)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let x = offX - grid; x < width + grid; x += grid * 4) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
      }
      for (let y = offY - grid; y < height + grid; y += grid * 4) {
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
      }
      ctx.stroke();
      ctx.restore();
      return;
    }

    const img = this.bgImages[stageId];
    if (img && img.complete && img.naturalWidth > 0) {
      const parallaxX = Math.max(-45, Math.min(45, -this.cam.x * 0.035));
      const parallaxY = Math.max(-25, Math.min(25, -this.cam.y * 0.025));
      const pad = 100;
      const scale = Math.max((width + pad) / img.naturalWidth, (height + pad) / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      ctx.drawImage(img, (width - dw) / 2 + parallaxX, (height - dh) / 2 + parallaxY, dw, dh);
    } else {
      const grad = ctx.createLinearGradient(0, 0, 0, height);
      grad.addColorStop(0, '#0f172a');
      grad.addColorStop(1, '#05070c');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
    }
  }

  private drawPracticePitGuides(ctx: CanvasRenderingContext2D, stage: StageDef): void {
    const solids = stage.platforms.filter((p) => !p.passthrough).sort((a, b) => a.x - b.x);
    for (let i = 0; i < solids.length - 1; i++) {
      const leftEdge = solids[i].x + solids[i].w;
      const rightEdge = solids[i + 1].x;
      const gapW = rightEdge - leftEdge;
      const y = solids[i].y;

      const pitGrad = ctx.createLinearGradient(0, y, 0, y + 460);
      pitGrad.addColorStop(0, 'rgba(245, 158, 11, 0.14)');
      pitGrad.addColorStop(0.25, 'rgba(4, 6, 12, 0.55)');
      pitGrad.addColorStop(1, 'rgba(2, 3, 7, 0.92)');
      ctx.fillStyle = pitGrad;
      ctx.fillRect(leftEdge, y, gapW, 460);

      // Subtle dashed pit line at ground level so players clearly see every hole
      ctx.save();
      ctx.setLineDash([10, 8]);
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.42)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(leftEdge + 6, y + 2);
      ctx.lineTo(rightEdge - 6, y + 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawPlatform(ctx: CanvasRenderingContext2D, p: Platform): void {
    ctx.save();

    if (p.style === 'root') {
      // Hanami ORGANIC twisting wooden root bridge (5s) or rising gnarled tree-root canopy (1s)!
      const fade =
        p.life !== undefined && p.maxLife ? Math.max(0.25, Math.min(1, p.life / Math.min(0.6, p.maxLife))) : 1;
      ctx.globalAlpha = fade;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (p.isBranch) {
        const cx = p.x + p.w * 0.5;
        const bot = p.y + p.h;
        const top = p.y;
        const h = p.h;

        // 3 intertwined organic twisting roots surging all the way up to Hanami's perch!
        const strands: [number, number, number, string, number][] = [
          [-26, -18, 12, '#2d1f14', 18],
          [24, 16, -10, '#3a2719', 16],
          [0, -4, 8, '#543924', 22],
        ];
        for (const [bOff, mOff, tOff, col, lw] of strands) {
          ctx.strokeStyle = '#120d09';
          ctx.lineWidth = lw + 5;
          ctx.beginPath();
          ctx.moveTo(cx + bOff, bot);
          ctx.bezierCurveTo(
            cx + bOff * 1.4,
            bot - h * 0.34,
            cx + mOff * 2.1,
            top + h * 0.38,
            cx + tOff,
            top + 10
          );
          ctx.stroke();

          ctx.strokeStyle = col;
          ctx.lineWidth = lw;
          ctx.beginPath();
          ctx.moveTo(cx + bOff, bot);
          ctx.bezierCurveTo(
            cx + bOff * 1.4,
            bot - h * 0.34,
            cx + mOff * 2.1,
            top + h * 0.38,
            cx + tOff,
            top + 10
          );
          ctx.stroke();

          // Warm bark grain highlight line
          ctx.strokeStyle = '#7c5636';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(cx + bOff - 3, bot);
          ctx.bezierCurveTo(
            cx + bOff * 1.35 - 3,
            bot - h * 0.34,
            cx + mOff * 2.0 - 3,
            top + h * 0.38,
            cx + tOff - 3,
            top + 12
          );
          ctx.stroke();
        }

        // Flaring lower anchor claw roots digging outward at base
        for (const dir of [-1, 1]) {
          ctx.strokeStyle = '#120d09';
          ctx.lineWidth = 14;
          ctx.beginPath();
          ctx.moveTo(cx + dir * 10, bot - Math.min(60, h * 0.25));
          ctx.quadraticCurveTo(cx + dir * 42, bot - 16, cx + dir * 68, bot + 10);
          ctx.stroke();
          ctx.strokeStyle = '#3f2c1c';
          ctx.lineWidth = 9;
          ctx.stroke();
        }

        // Branching gnarled side rootlets off the trunk
        const sideCount = Math.max(2, Math.floor(h / 72));
        for (let i = 0; i < sideCount; i++) {
          const dir = i % 2 === 0 ? -1 : 1;
          const sy = top + 34 + i * ((h - 56) / Math.max(1, sideCount));
          ctx.strokeStyle = '#3b2819';
          ctx.lineWidth = 6.5;
          ctx.beginPath();
          ctx.moveTo(cx + dir * 8, sy);
          ctx.quadraticCurveTo(cx + dir * 28, sy - 8, cx + dir * 46, sy - 22 - (i % 2) * 8);
          ctx.stroke();
          // Tiny leaf bud at tip
          ctx.fillStyle = '#4ade80';
          ctx.beginPath();
          ctx.ellipse(cx + dir * 48, sy - 24 - (i % 2) * 8, 6, 3.2, dir * -0.5, 0, Math.PI * 2);
          ctx.fill();
        }

        // Sprawling organic curved canopy roots along the top walkable edge!
        for (const dir of [-1, 1]) {
          const endX = dir < 0 ? p.x + 2 : p.x + p.w - 2;
          ctx.strokeStyle = '#120d09';
          ctx.lineWidth = 21;
          ctx.beginPath();
          ctx.moveTo(cx - dir * 8, top + 16);
          ctx.bezierCurveTo(cx + dir * p.w * 0.18, top - 2, cx + dir * p.w * 0.36, top + 14, endX, top + 5);
          ctx.stroke();

          ctx.strokeStyle = '#5c3f26';
          ctx.lineWidth = 15;
          ctx.stroke();

          // Smaller curling fork rootlet near each edge
          ctx.strokeStyle = '#3f2a1a';
          ctx.lineWidth = 7;
          ctx.beginPath();
          ctx.moveTo(cx + dir * p.w * 0.28, top + 8);
          ctx.quadraticCurveTo(cx + dir * p.w * 0.42, top + 28, cx + dir * p.w * 0.47, top + 40);
          ctx.stroke();
        }
        // Subtle moss/leaf tufts lining the top walkable edge
        for (let lx = p.x + 14; lx < p.x + p.w - 10; lx += 22) {
          ctx.fillStyle = lx % 44 < 22 ? '#22c55e' : '#86efac';
          ctx.beginPath();
          ctx.ellipse(lx, top + 1 + Math.sin(lx * 0.2) * 2, 9, 4, (lx % 3 - 1) * 0.15, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Horizontal 5s organic braided wooden root bridge!
        const yMid = p.y + p.h * 0.5;
        const left = p.x;
        const right = p.x + p.w;
        const wavePts: [number, number, string][] = [
          [-5, 19, '#2b1d12'],
          [4, 15, '#46301f'],
          [-1, 13, '#634329'],
        ];
        for (const [yOff, lw, col] of wavePts) {
          ctx.strokeStyle = '#120d09';
          ctx.lineWidth = lw + 5;
          ctx.beginPath();
          ctx.moveTo(left, yMid + yOff + 4);
          ctx.bezierCurveTo(
            left + p.w * 0.28,
            yMid - yOff - 5,
            left + p.w * 0.62,
            yMid + yOff + 7,
            right,
            yMid - 1
          );
          ctx.stroke();

          ctx.strokeStyle = col;
          ctx.lineWidth = lw;
          ctx.stroke();
        }
        // Bark knots & striations
        ctx.strokeStyle = '#8b613c';
        ctx.lineWidth = 2;
        for (let kx = left + 22; kx < right - 20; kx += 42) {
          ctx.beginPath();
          ctx.ellipse(kx, yMid + Math.sin(kx * 0.1) * 3, 7, 3, 0.1, 0, Math.PI * 2);
          ctx.stroke();
        }
        // Tangled curling rootlets & hanging vines underneath
        for (let vx = left + 20; vx < right - 14; vx += 32) {
          const sway = Math.sin(this.time * 3.5 + vx * 0.08) * 6;
          ctx.strokeStyle = vx % 64 < 32 ? '#3f2a1a' : '#22c55e';
          ctx.lineWidth = vx % 64 < 32 ? 4.5 : 2.3;
          ctx.beginPath();
          ctx.moveTo(vx, p.y + p.h - 4);
          ctx.quadraticCurveTo(vx + sway, p.y + p.h + 15, vx + (vx % 2 === 0 ? 12 : -10), p.y + p.h + 28);
          ctx.stroke();
        }
        // Mossy leaves sprouting along top surface
        for (let lx = left + 12; lx < right - 8; lx += 24) {
          ctx.fillStyle = lx % 48 < 24 ? '#4ade80' : '#22c55e';
          ctx.beginPath();
          ctx.ellipse(lx, p.y + 3, 10, 4.2, Math.sin(lx) * 0.18, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
      return;
    }

    if (p.passthrough) {
      // Crisp floating pass-through deck
      const grad = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
      if (p.style === 'shrine') {
        grad.addColorStop(0, '#dc2626');
        grad.addColorStop(1, '#450a0a');
      } else if (p.style === 'wood') {
        grad.addColorStop(0, '#d97706');
        grad.addColorStop(1, '#451a03');
      } else if (p.style === 'subway') {
        grad.addColorStop(0, '#64748b');
        grad.addColorStop(1, '#1e293b');
      } else if (p.style === 'sand') {
        grad.addColorStop(0, '#2dd4bf');
        grad.addColorStop(1, '#0f766e');
      } else if (p.style === 'void') {
        grad.addColorStop(0, '#e0f2fe');
        grad.addColorStop(1, '#1e293b');
      } else if (p.style === 'template') {
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(1, '#cbd5e1');
      } else {
        grad.addColorStop(0, '#94a3b8');
        grad.addColorStop(1, '#1e293b');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(p.x, p.y, p.w, p.h);

      // Glowing crisp top walkable edge
      ctx.fillStyle = p.style === 'template' ? '#0f172a' : 'rgba(255,255,255,0.82)';
      ctx.fillRect(p.x, p.y, p.w, 3);
      ctx.strokeStyle = p.style === 'template' ? '#475569' : '#090b10';
      ctx.lineWidth = 2;
      ctx.strokeRect(p.x, p.y, p.w, p.h);
      ctx.restore();
      return;
    }

    // Solid main deck
    const grad = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
    if (p.style === 'shrine') {
      grad.addColorStop(0, '#3f3f46');
      grad.addColorStop(0.25, '#27272a');
      grad.addColorStop(1, '#09090b');
    } else if (p.style === 'wood') {
      grad.addColorStop(0, '#78350f');
      grad.addColorStop(0.22, '#451a03');
      grad.addColorStop(1, '#1c0f08');
    } else if (p.style === 'stone') {
      grad.addColorStop(0, '#64748b');
      grad.addColorStop(0.22, '#334155');
      grad.addColorStop(1, '#0f172a');
    } else if (p.style === 'subway') {
      grad.addColorStop(0, '#475569');
      grad.addColorStop(0.24, '#1f2937');
      grad.addColorStop(1, '#090d12');
    } else if (p.style === 'sand') {
      grad.addColorStop(0, '#e6cc9e');
      grad.addColorStop(0.24, '#a67f53');
      grad.addColorStop(1, '#3d2c1b');
    } else if (p.style === 'void') {
      grad.addColorStop(0, '#1e293b');
      grad.addColorStop(0.3, '#0b0f18');
      grad.addColorStop(1, '#020408');
    } else if (p.style === 'template') {
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.22, '#f1f5f9');
      grad.addColorStop(1, '#cbd5e1');
    } else {
      grad.addColorStop(0, '#475569');
      grad.addColorStop(0.22, '#1e293b');
      grad.addColorStop(1, '#090d16');
    }

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + p.w, p.y);
    ctx.lineTo(p.x + p.w - 14, p.y + p.h);
    ctx.lineTo(p.x + 14, p.y + p.h);
    ctx.closePath();
    ctx.fill();

    // Subtle stone/panel seam lines
    ctx.strokeStyle = p.style === 'template' ? 'rgba(51, 65, 85, 0.28)' : 'rgba(255,255,255,0.08)';
    ctx.lineWidth = p.style === 'template' ? 2 : 1.5;
    for (let sx = p.x + 64; sx < p.x + p.w - 20; sx += 72) {
      ctx.beginPath();
      ctx.moveTo(sx, p.y + 4);
      ctx.lineTo(sx - 6, p.y + p.h - 4);
      ctx.stroke();
    }

    // Top surface slab highlight
    ctx.fillStyle =
      p.style === 'shrine'
        ? '#ef4444'
        : p.style === 'wood'
        ? '#f59e0b'
        : p.style === 'subway'
        ? '#eab308'
        : p.style === 'sand'
        ? '#2dd4bf'
        : p.style === 'void'
        ? '#e0f2fe'
        : p.style === 'stone'
        ? '#cbd5e1'
        : '#38bdf8';
    ctx.fillRect(p.x, p.y, p.w, 6);

    // Bright corner edge caps so ledge recovery reads immediately
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(p.x, p.y, 12, 6);
    ctx.fillRect(p.x + p.w - 12, p.y, 12, 6);

    ctx.strokeStyle = '#090b10';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + p.w, p.y);
    ctx.lineTo(p.x + p.w - 14, p.y + p.h);
    ctx.lineTo(p.x + 14, p.y + p.h);
    ctx.closePath();
    ctx.stroke();

    ctx.restore();
  }

  private drawBlueRangeRing(ctx: CanvasRenderingContext2D, p: Projectile): void {
    const r = p.pullRadius ?? 210;
    const fade = Math.min(1, p.life / 0.4);
    ctx.save();
    ctx.globalAlpha = 0.42 * fade;
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, this.time * 2, this.time * 2 + Math.PI * 2);
    ctx.stroke();

    // Subtle inward pull tint
    const grad = ctx.createRadialGradient(p.x, p.y, 10, p.x, p.y, r);
    grad.addColorStop(0, 'rgba(56, 189, 248, 0.25)');
    grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawProjectile(
    ctx: CanvasRenderingContext2D,
    p: Projectile,
    ownerSkin?: (typeof SKIN_BY_ID)[string]
  ): void {
    ctx.save();
    if (ownerSkin?.attackFilter) {
      ctx.filter = ownerSkin.attackFilter;
    }
    ctx.translate(p.x, p.y);

    if (p.kind === 'blue') {
      // Swirling Lapse: Blue orb
      ctx.rotate(p.angle);
      const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, p.radius * 1.9);
      glow.addColorStop(0, '#e0f2fe');
      glow.addColorStop(0.35, '#0ea5e9');
      glow.addColorStop(0.75, 'rgba(2, 132, 199, 0.35)');
      glow.addColorStop(1, 'rgba(2, 132, 199, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 1.9, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * (0.75 + i * 0.22), i * 2.1, i * 2.1 + 1.8);
        ctx.stroke();
      }
      ctx.fillStyle = '#0c4a6e';
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 0.52, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 0.26, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'red') {
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, p.radius * 2.2);
      glow.addColorStop(0, '#ffffff');
      glow.addColorStop(0.28, '#f87171');
      glow.addColorStop(0.65, 'rgba(220, 38, 38, 0.45)');
      glow.addColorStop(1, 'rgba(220, 38, 38, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 2.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#dc2626';
      ctx.strokeStyle = '#fecaca';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (p.kind === 'purple' || p.kind === 'hollow_200') {
      const is200 = p.kind === 'hollow_200';
      ctx.rotate(p.angle);
      const glow = ctx.createRadialGradient(0, 0, 6, 0, 0, p.radius * (is200 ? 2.5 : 2.3));
      glow.addColorStop(0, '#ffffff');
      glow.addColorStop(0.28, is200 ? '#f0abfc' : '#e879f9');
      glow.addColorStop(0.62, is200 ? 'rgba(147, 51, 234, 0.78)' : 'rgba(126, 34, 206, 0.65)');
      glow.addColorStop(1, 'rgba(88, 28, 135, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * (is200 ? 2.5 : 2.3), 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = is200 ? '#ffffff' : '#fae8ff';
      ctx.lineWidth = is200 ? 5.5 : 3.5;
      const rings = is200 ? 6 : 4;
      for (let i = 0; i < rings; i++) {
        ctx.beginPath();
        ctx.ellipse(0, 0, p.radius * 1.18, p.radius * 0.45, (i * Math.PI) / rings, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = is200 ? '#1e0538' : '#3b0764';
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 0.58, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 0.25, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'dismantle') {
      // Sukuna Dismantle: SHARP CRESCENT — SOLID PITCH-BLACK INSIDE, PURE-WHITE OUTER OUTLINE!
      ctx.rotate(p.angle);
      ctx.shadowColor = '#ffffff';
      ctx.shadowBlur = 12;
      this.drawCrescentPath(ctx, p.radius * 1.15, p.radius * 0.42);
      ctx.fillStyle = '#060608';
      ctx.fill();
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      ctx.shadowBlur = 0;
    } else if (p.kind === 'dog') {
      // Anime/Manga-accurate Divine Dog: Totality — muscular pitch-black shadow wolf
      const dir = p.vx >= 0 ? 1 : -1;
      const runBob = Math.sin(this.time * 26) * 2.5;
      ctx.scale(dir, 1);

      // Trailing dark shadow ink wisps
      ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.ellipse(-34 - i * 12, 4 + Math.sin(this.time * 22 + i) * 4, 14 - i * 3, 6 - i, -0.1, 0, Math.PI * 2);
        ctx.fill();
      }

      // Bushy spiked shadow tail
      ctx.fillStyle = '#090b10';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-26, 2 + runBob);
      ctx.quadraticCurveTo(-48, -10 + runBob, -54, -2 + runBob);
      ctx.lineTo(-44, 6 + runBob);
      ctx.lineTo(-50, 12 + runBob);
      ctx.quadraticCurveTo(-36, 15 + runBob, -24, 10 + runBob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Rear lunging leg
      ctx.fillStyle = '#05070a';
      ctx.beginPath();
      ctx.moveTo(-18, 8);
      ctx.lineTo(-32, 22 - runBob);
      ctx.lineTo(-22, 26 - runBob);
      ctx.lineTo(-8, 12);
      ctx.closePath();
      ctx.fill();

      // Muscular wolf body + towering jagged mane/fur spikes
      ctx.fillStyle = '#090b10';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-28, 6);
      ctx.lineTo(-18, -12);
      // Towering back/shoulder fur spikes
      ctx.lineTo(-10, -24);
      ctx.lineTo(-4, -15);
      ctx.lineTo(3, -30);
      ctx.lineTo(10, -19);
      ctx.lineTo(18, -28); // Sharp pointed wolf ear
      ctx.lineTo(25, -16);
      // Forehead & elongated snout
      ctx.lineTo(32, -13);
      ctx.lineTo(48, -4);
      ctx.lineTo(45, 2);
      ctx.lineTo(32, 2);
      // Lower jaw snarling open
      ctx.lineTo(44, 10);
      ctx.lineTo(26, 14);
      ctx.lineTo(18, 18);
      // Chest & underbelly
      ctx.lineTo(2, 17);
      ctx.lineTo(-16, 15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Foreleg slashing forward with white claws
      ctx.fillStyle = '#07090e';
      ctx.beginPath();
      ctx.moveTo(10, 10);
      ctx.lineTo(30, 22 + runBob);
      ctx.lineTo(24, 28 + runBob);
      ctx.lineTo(4, 16);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(30, 22 + runBob);
      ctx.lineTo(36, 25 + runBob);
      ctx.lineTo(28, 28 + runBob);
      ctx.closePath();
      ctx.fill();

      // White triangular forehead / brow marking (iconic Divine Dog mark)
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(19, -15);
      ctx.lineTo(27, -14);
      ctx.lineTo(24, -7);
      ctx.closePath();
      ctx.fill();

      // Snarling white upper & lower fangs
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(38, 1);
      ctx.lineTo(41, 6);
      ctx.lineTo(43, 1);
      ctx.moveTo(33, 1);
      ctx.lineTo(35, 5);
      ctx.lineTo(37, 1);
      ctx.moveTo(36, 11);
      ctx.lineTo(39, 6);
      ctx.lineTo(41, 10);
      ctx.fill();

      // Luminous golden-amber wolf eye
      ctx.save();
      ctx.shadowColor = '#fbbf24';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(24, -8);
      ctx.lineTo(32, -9);
      ctx.lineTo(29, -4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (p.kind === 'nue') {
      // Anime/Manga-accurate Nue — large russet-winged owl shikigami with white skull mask & gold lightning
      const dir = p.vx >= 0 ? 1 : -1;
      const flap = Math.sin(this.time * 24) * 16;
      ctx.scale(dir, 1);

      // Far wing (dark rust-brown)
      ctx.fillStyle = '#4a1c13';
      ctx.strokeStyle = '#1f0c08';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-4, -8);
      ctx.quadraticCurveTo(-24, -44 + flap * 0.85, -48, -32 + flap);
      ctx.lineTo(-40, -18 + flap * 0.8);
      ctx.lineTo(-46, -12 + flap * 0.7);
      ctx.lineTo(-32, -2 + flap * 0.45);
      ctx.lineTo(-10, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Tail feathers fanning back
      ctx.fillStyle = '#1e2028';
      ctx.beginPath();
      ctx.moveTo(-14, 4);
      ctx.lineTo(-40, 12);
      ctx.lineTo(-34, 18);
      ctx.lineTo(-42, 24);
      ctx.lineTo(-12, 16);
      ctx.closePath();
      ctx.fill();

      // Muscular charcoal-black body
      ctx.fillStyle = '#14171f';
      ctx.strokeStyle = '#090b10';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(-2, 0, 21, 15, -0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Hooked golden talons clutching downward
      ctx.strokeStyle = '#eab308';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(2, 13);
      ctx.lineTo(8, 22);
      ctx.lineTo(14, 24);
      ctx.moveTo(8, 22);
      ctx.lineTo(11, 27);
      ctx.moveTo(-4, 13);
      ctx.lineTo(1, 23);
      ctx.lineTo(6, 26);
      ctx.stroke();

      // Near russet feathered wing fanning wide
      ctx.fillStyle = '#7c2d12';
      ctx.strokeStyle = '#2a0f08';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.quadraticCurveTo(-18, -34 - flap * 0.75, -42, -22 - flap);
      ctx.lineTo(-32, -8 - flap * 0.75);
      ctx.lineTo(-38, -2 - flap * 0.55);
      ctx.lineTo(-24, 6 - flap * 0.35);
      ctx.lineTo(-4, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Stark cream-white skull-like bone mask face (iconic Nue face)
      ctx.fillStyle = '#f1ede4';
      ctx.strokeStyle = '#1e1b18';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(8, -14);
      ctx.quadraticCurveTo(28, -16, 30, -2);
      ctx.lineTo(35, 3); // Hooked beak ridge
      ctx.lineTo(26, 6);
      ctx.quadraticCurveTo(21, 13, 12, 9);
      ctx.quadraticCurveTo(5, 2, 8, -14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Curved dark eye hollow on bone mask
      ctx.fillStyle = '#14171f';
      ctx.beginPath();
      ctx.moveTo(15, -6);
      ctx.lineTo(25, -4);
      ctx.lineTo(21, 2);
      ctx.closePath();
      ctx.fill();

      // Faint gold glint inside dark socket
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(21, -2.5, 1.8, 0, Math.PI * 2);
      ctx.fill();

      // Curling dark feather horns/crest
      ctx.fillStyle = '#14171f';
      ctx.beginPath();
      ctx.moveTo(12, -13);
      ctx.quadraticCurveTo(6, -28, -2, -24);
      ctx.quadraticCurveTo(6, -20, 8, -10);
      ctx.closePath();
      ctx.fill();

      // Crackling gold-amber lightning bolts around wings
      ctx.save();
      ctx.strokeStyle = '#facc15';
      ctx.shadowColor = '#fef08a';
      ctx.shadowBlur = 10;
      ctx.lineWidth = 2.4;
      const jit = Math.sin(this.time * 45 + p.id) * 5;
      ctx.beginPath();
      ctx.moveTo(-36, -18 - flap * 0.6);
      ctx.lineTo(-22, -26 - flap * 0.4 + jit);
      ctx.lineTo(-14, -14 - flap * 0.3 - jit);
      ctx.lineTo(4, -22 + jit * 0.5);
      ctx.moveTo(-26, 12);
      ctx.lineTo(-10, 22 - jit);
      ctx.lineTo(4, 14 + jit);
      ctx.stroke();
      ctx.restore();
    } else if (p.kind === 'rabbit') {
      // Anime/Manga-accurate Rabbit Escape — snow-white shikigami bunnies with long upright ears & ruby eyes
      const dir = p.vx >= 0 ? 1 : -1;
      const hop = Math.sin(p.hopPhase ?? this.time * 16);
      const squashX = 1 - hop * 0.1;
      const squashY = 1 + hop * 0.12;
      ctx.scale(dir * squashX, squashY);

      // Fluffy cotton tail
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(-13, 3, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Long upright pointed back ear
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.ellipse(-2, -17, 4, 12, -0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Rounded pure-white body
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(0, 3, 12, 9.5, -0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Head
      ctx.beginPath();
      ctx.ellipse(8, -4, 8.5, 7.5, 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Long upright front ear with pale pink inner tint
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(4, -18, 4.2, 12.5, -0.06, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fbcfe8';
      ctx.beginPath();
      ctx.ellipse(4.5, -17.5, 1.9, 8.2, -0.06, 0, Math.PI * 2);
      ctx.fill();

      // Tiny bright ruby-red eye
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(11.5, -5.5, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(12.2, -6.2, 0.8, 0, Math.PI * 2);
      ctx.fill();

      // Nose dot
      ctx.fillStyle = '#f472b6';
      ctx.beginPath();
      ctx.arc(16, -2.5, 1.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'wave') {
      // Dark-water wave fallback
      const dir = p.vx >= 0 ? 1 : -1;
      const t = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = Math.min(1, t * 1.4);
      ctx.scale(dir, 1);
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#2dd4bf';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-32, 26);
      ctx.quadraticCurveTo(-18, -36, 16, -28);
      ctx.quadraticCurveTo(38, -10, 26, 26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (p.kind === 'nail') {
      // Cursed steel nail streaked with rose-pink energy
      ctx.rotate(p.angle);
      ctx.fillStyle = 'rgba(244, 114, 182, 0.35)';
      ctx.beginPath();
      ctx.ellipse(-8, 0, 22, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#be185d';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(-10, -2.8);
      ctx.lineTo(-10, 2.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Flat nail head
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-13, -6, 3.8, 12);
      ctx.strokeRect(-13, -6, 3.8, 12);

      // Glowing pink tip glint
      ctx.fillStyle = '#fdf2f8';
      ctx.beginPath();
      ctx.arc(13, 0, 2.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'hairpin') {
      // Larger explosive Hairpin cursed nail with orbiting rose energy ring
      ctx.rotate(p.angle);
      const pulse = 1 + Math.sin(this.time * 28) * 0.14;
      ctx.fillStyle = 'rgba(244, 114, 182, 0.32)';
      ctx.beginPath();
      ctx.arc(0, 0, 24 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#f472b6';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, 12, 20, Math.sin(this.time * 16) * 0.25, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#db2777';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(22, 0);
      ctx.lineTo(-14, -4.5);
      ctx.lineTo(-14, 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fce7f3';
      ctx.fillRect(-19, -9, 5, 18);
      ctx.strokeRect(-19, -9, 5, 18);
    } else if (p.kind === 'curse_orb') {
      // Dark violet-crimson cursed energy orb fired by Spitter & Special-Grade Bosses
      const pulse = 1 + Math.sin(this.time * 20) * 0.14;
      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, p.radius * 1.45 * pulse);
      g.addColorStop(0, '#fdf4ff');
      g.addColorStop(0.35, '#a855f7');
      g.addColorStop(0.75, '#581c87');
      g.addColorStop(1, 'rgba(24, 10, 44, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 1.45 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#e879f9';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 0.72, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.kind === 'ce_rock') {
      // Yuji's cursed-energy-infused thrown rock boulder
      const r = p.radius;
      ctx.rotate(this.time * 11 * (p.vx >= 0 ? 1 : -1));
      ctx.fillStyle = 'rgba(34, 211, 238, 0.35)';
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.45, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#57534e';
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-r * 0.9, -r * 0.3);
      ctx.lineTo(-r * 0.3, -r * 0.95);
      ctx.lineTo(r * 0.65, -r * 0.7);
      ctx.lineTo(r * 0.98, r * 0.15);
      ctx.lineTo(r * 0.4, r * 0.9);
      ctx.lineTo(-r * 0.6, r * 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Cracks glowing with cursed energy
      ctx.strokeStyle = '#a5f3fc';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-r * 0.4, -r * 0.45);
      ctx.lineTo(r * 0.1, 0);
      ctx.lineTo(r * 0.55, r * 0.35);
      ctx.moveTo(r * 0.1, 0);
      ctx.lineTo(-r * 0.25, r * 0.55);
      ctx.stroke();
    } else if (p.kind === 'transfigure') {
      // Mahito's glowing stitched Soul Bullet fired from his hands!
      const ang = Math.atan2(p.vy, p.vx);
      ctx.rotate(ang);
      const r = p.radius;
      const halo = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 1.9);
      halo.addColorStop(0, 'rgba(224, 242, 254, 0.95)');
      halo.addColorStop(0.45, 'rgba(56, 189, 248, 0.6)');
      halo.addColorStop(1, 'rgba(8, 145, 178, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.ellipse(-r * 0.25, 0, r * 2.1, r * 1.15, 0, 0, Math.PI * 2);
      ctx.fill();

      // Sleek elongated bullet casing with rounded nose
      ctx.fillStyle = '#e0f2fe';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-r * 1.15, -r * 0.44);
      ctx.lineTo(r * 0.25, -r * 0.44);
      ctx.quadraticCurveTo(r * 1.38, 0, r * 0.25, r * 0.44);
      ctx.lineTo(-r * 1.15, r * 0.44);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Bright cyan core & signature stitch mark across the bullet
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.ellipse(r * 0.15, 0, r * 0.55, r * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-r * 0.55, -r * 0.35);
      ctx.lineTo(-r * 0.35, r * 0.35);
      ctx.moveTo(-r * 0.72, -r * 0.12);
      ctx.lineTo(-r * 0.18, r * 0.12);
      ctx.stroke();
    } else if (p.kind === 'ember') {
      // Jogo's homing Ember Insect (buzzing molten flame beetle with wings!)
      const ang = Math.atan2(p.vy, p.vx);
      ctx.rotate(ang);
      const wingFlap = Math.sin(this.time * 48 + (p.hopPhase ?? 0)) * 0.55;
      const r = p.radius;
      // Glowing halo
      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 1.9);
      g.addColorStop(0, 'rgba(254, 249, 195, 0.9)');
      g.addColorStop(0.45, 'rgba(249, 115, 22, 0.65)');
      g.addColorStop(1, 'rgba(185, 28, 28, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.9, 0, Math.PI * 2);
      ctx.fill();
      // Buzzing flame wings
      ctx.fillStyle = 'rgba(254, 240, 138, 0.85)';
      ctx.strokeStyle = '#ea580c';
      ctx.lineWidth = 1.6;
      ctx.save();
      ctx.rotate(-0.6 + wingFlap);
      ctx.beginPath();
      ctx.ellipse(-r * 0.25, -r * 0.95, r * 0.55, r * 0.95, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      ctx.save();
      ctx.rotate(0.6 - wingFlap);
      ctx.beginPath();
      ctx.ellipse(-r * 0.25, r * 0.95, r * 0.55, r * 0.95, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      // Segmented dark-crimson insect thorax & blazing abdomen
      ctx.fillStyle = '#451a03';
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.05, r * 0.56, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Glowing eye & stinger glow
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(r * 0.68, -r * 0.16, r * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(-r * 0.55, 0, r * 0.35, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'fire_burst') {
      // Jogo's 1-second roaring flamethrower burst directly in front of him!
      const dir = p.vx >= 0 ? 1 : -1;
      ctx.scale(dir, 1);
      const lifeRatio = Math.max(0.15, p.life / p.maxLife);
      const flick = Math.sin(this.time * 42) * 14;
      const g = ctx.createRadialGradient(-24, 0, 8, 22, 0, p.radius * 1.35);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.28, '#fef08a');
      g.addColorStop(0.62, '#f97316');
      g.addColorStop(1, 'rgba(185, 28, 28, 0)');
      ctx.fillStyle = g;
      ctx.globalAlpha = Math.min(1, lifeRatio * 1.35);
      ctx.beginPath();
      ctx.moveTo(-64, -18);
      ctx.quadraticCurveTo(0, -64 + flick * 0.4, 86 + flick, -32);
      ctx.lineTo(106 + flick * 0.6, 0);
      ctx.lineTo(86 - flick * 0.5, 34);
      ctx.quadraticCurveTo(0, 62 - flick * 0.4, -64, 18);
      ctx.closePath();
      ctx.fill();
      // White-hot inner flame jet
      ctx.fillStyle = 'rgba(255, 251, 235, 0.85)';
      ctx.beginPath();
      ctx.moveTo(-58, -9);
      ctx.lineTo(64 + flick * 0.4, 0);
      ctx.lineTo(-58, 9);
      ctx.closePath();
      ctx.fill();
    } else if (p.kind === 'lava_geyser') {
      // Jogo's 2-second erupting vertical Lava Geyser column!
      const lifeRatio = Math.max(0.12, p.life / p.maxLife);
      const w = p.radius * (0.9 + Math.sin(this.time * 26) * 0.14);
      const h = 235 * Math.min(1, (1 - p.life / p.maxLife) * 6 + 0.45) * Math.min(1, lifeRatio * 2.4);
      // Outer magma glow
      const colGrad = ctx.createLinearGradient(0, 0, 0, -h);
      colGrad.addColorStop(0, '#fef08a');
      colGrad.addColorStop(0.32, '#f97316');
      colGrad.addColorStop(0.75, '#dc2626');
      colGrad.addColorStop(1, 'rgba(127, 29, 29, 0)');
      ctx.fillStyle = colGrad;
      ctx.beginPath();
      ctx.moveTo(-w * 0.9, 6);
      ctx.quadraticCurveTo(-w * 0.65, -h * 0.55, -w * 1.15, -h);
      ctx.lineTo(w * 1.15, -h);
      ctx.quadraticCurveTo(w * 0.65, -h * 0.55, w * 0.9, 6);
      ctx.closePath();
      ctx.fill();
      // Bright yellow-white pressurized core stream
      ctx.fillStyle = 'rgba(254, 249, 195, 0.88)';
      ctx.beginPath();
      ctx.moveTo(-w * 0.34, 4);
      ctx.lineTo(-w * 0.18, -h * 0.88);
      ctx.lineTo(w * 0.18, -h * 0.88);
      ctx.lineTo(w * 0.34, 4);
      ctx.closePath();
      ctx.fill();
      // Cracked volcanic vent base ring
      ctx.fillStyle = '#292524';
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 4, w * 0.95, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (p.kind === 'transfigured_human') {
      // Mahito's summoned Transfigured Human mutant minion rushing opponents!
      const dir = p.vx >= 0 ? 1 : -1;
      ctx.scale(dir, 1);
      const bob = Math.sin(this.time * 18 + (p.hopPhase ?? 0)) * 5;
      ctx.translate(0, bob);
      // Eerie cyan soul mist
      const halo = ctx.createRadialGradient(0, -10, 4, 0, -10, 38);
      halo.addColorStop(0, 'rgba(103, 232, 249, 0.45)');
      halo.addColorStop(1, 'rgba(8, 145, 178, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, -10, 38, 0, Math.PI * 2);
      ctx.fill();
      // Hunched distorted pale stitched body
      ctx.fillStyle = '#cbd5e1';
      ctx.strokeStyle = '#090b10';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-18, 22);
      ctx.quadraticCurveTo(-24, -14, -4, -26);
      ctx.quadraticCurveTo(18, -32, 22, -6);
      ctx.lineTo(14, 22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Outstretched clawed transfigured arm
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.roundRect(8, -14, 26, 9, 4);
      ctx.fill();
      ctx.stroke();
      // Signature stitch scars & wide panicked glowing eye
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-10, -14);
      ctx.lineTo(10, 6);
      ctx.moveTo(-2, -16);
      ctx.lineTo(-4, -2);
      ctx.stroke();
      ctx.fillStyle = '#67e8f9';
      ctx.beginPath();
      ctx.arc(10, -14, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#090b10';
      ctx.beginPath();
      ctx.arc(11.5, -14, 1.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'magma_meteor') {
      // Jogo's colossal Maximum: Meteor blazing volcanic boulder
      const r = p.radius;
      const tailAng = Math.atan2(-p.vy, -p.vx);
      ctx.save();
      ctx.rotate(tailAng);
      const fg = ctx.createLinearGradient(0, 0, r * 3.1, 0);
      fg.addColorStop(0, 'rgba(254, 240, 138, 0.92)');
      fg.addColorStop(0.45, 'rgba(249, 115, 22, 0.75)');
      fg.addColorStop(1, 'rgba(220, 38, 38, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.95);
      ctx.lineTo(r * 3.1, 0);
      ctx.lineTo(0, r * 0.95);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = '#292524';
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Molten veins
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-r * 0.55, -r * 0.35);
      ctx.lineTo(0, -r * 0.05);
      ctx.lineTo(r * 0.5, -r * 0.4);
      ctx.moveTo(0, -r * 0.05);
      ctx.lineTo(-r * 0.15, r * 0.55);
      ctx.moveTo(r * 0.25, r * 0.15);
      ctx.lineTo(r * 0.65, r * 0.45);
      ctx.stroke();
    } else if (p.kind === 'wood_ball') {
      // Hanami's tumbling cursed wooden ball projectile
      ctx.rotate(p.angle);
      const r = p.radius;
      const g = ctx.createRadialGradient(-r * 0.25, -r * 0.25, 2, 0, 0, r);
      g.addColorStop(0, '#855834');
      g.addColorStop(0.65, '#4b321e');
      g.addColorStop(1, '#1f160f');
      ctx.fillStyle = g;
      ctx.strokeStyle = '#84cc16';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#a3e635';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.62, 0.2, 2.4);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.42, 3.2, 5.5);
      ctx.stroke();
    } else if (p.kind === 'root_spike') {
      // Hanami's gnarled cursed root thorn lance
      const ang = Math.atan2(p.vy, p.vx);
      ctx.rotate(ang);
      ctx.fillStyle = '#3f2e21';
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(p.radius * 1.9, 0);
      ctx.lineTo(-p.radius * 0.8, -p.radius * 0.72);
      ctx.lineTo(-p.radius * 1.25, -p.radius * 0.2);
      ctx.lineTo(-p.radius * 1.25, p.radius * 0.2);
      ctx.lineTo(-p.radius * 0.8, p.radius * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#86efac';
      ctx.beginPath();
      ctx.arc(-p.radius * 0.1, 0, p.radius * 0.28, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'flower_beam') {
      // Thick golden-yellow muzzle flare/tip flare (main continuous laser beam rendered in drawProjectileBeamsAndTrails!)
      const pulse = 1 + Math.sin(this.time * 34) * 0.16;
      const mult = p.inDomain ? 1.9 : 1.55;
      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, p.radius * mult * pulse);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.35, '#fef08a');
      g.addColorStop(0.75, '#facc15');
      g.addColorStop(1, 'rgba(234, 179, 8, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * mult * pulse, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'water_bubble') {
      // Glossy translucent aquamarine trapping bubble!
      const r = p.radius * (1 + Math.sin(this.time * 10 + p.id) * 0.04);
      const g = ctx.createRadialGradient(-r * 0.3, -r * 0.32, r * 0.08, 0, 0, r);
      g.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
      g.addColorStop(0.45, 'rgba(56, 189, 248, 0.25)');
      g.addColorStop(0.85, 'rgba(14, 165, 233, 0.45)');
      g.addColorStop(1, 'rgba(186, 230, 253, 0.85)');
      ctx.fillStyle = g;
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.78, -Math.PI * 0.82, -Math.PI * 0.42);
      ctx.stroke();
    } else if (p.kind === 'water_suction') {
      // Swirling inward suction hydro-vortex drawn from originX/Y out to p.x/y!
      if (p.originX !== undefined && p.originY !== undefined) {
        ctx.restore();
        ctx.save();
        const ox = p.originX;
        const oy = p.originY;
        const dir = p.vx >= 0 ? 1 : -1;
        for (let i = 0; i < 4; i++) {
          const frac = ((this.time * 2.4 + i * 0.25) % 1);
          const distR = (1 - frac) * 320;
          const xRing = ox + dir * distR;
          ctx.globalAlpha = Math.sin(frac * Math.PI) * 0.75;
          ctx.strokeStyle = i % 2 === 0 ? '#38bdf8' : '#e0f2fe';
          ctx.lineWidth = 3 + frac * 3;
          ctx.beginPath();
          ctx.ellipse(xRing, oy, 18 + (1 - frac) * 14, 34 + (1 - frac) * 52, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        // Flowing inward water cone outline
        const cg = ctx.createLinearGradient(ox, oy, ox + dir * 340, oy);
        cg.addColorStop(0, 'rgba(56, 189, 248, 0.48)');
        cg.addColorStop(1, 'rgba(14, 165, 233, 0)');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.moveTo(ox, oy - 24);
        ctx.lineTo(ox + dir * 350, oy - 105);
        ctx.lineTo(ox + dir * 350, oy + 105);
        ctx.lineTo(ox, oy + 24);
        ctx.closePath();
        ctx.fill();
      }
    } else if (p.kind === 'water_slam') {
      // Towering crashing waterfall deluge slamming straight down from above Dagon!
      const r = p.radius;
      const g = ctx.createLinearGradient(-r, -160, r, 40);
      g.addColorStop(0, 'rgba(224, 242, 254, 0.92)');
      g.addColorStop(0.5, '#0ea5e9');
      g.addColorStop(1, '#0369a1');
      ctx.fillStyle = g;
      ctx.strokeStyle = '#f0f9ff';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-r * 0.85, -180);
      ctx.lineTo(r * 0.85, -180);
      ctx.quadraticCurveTo(r * 1.15, 0, r * 0.72, r * 0.7);
      ctx.quadraticCurveTo(0, r * 1.25, -r * 0.72, r * 0.7);
      ctx.quadraticCurveTo(-r * 1.15, 0, -r * 0.85, -180);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Foaming streaks
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 4;
      for (const sx of [-r * 0.4, 0, r * 0.4]) {
        ctx.beginPath();
        ctx.moveTo(sx, -155);
        ctx.lineTo(sx, r * 0.65);
        ctx.stroke();
      }
    } else if (p.kind === 'water_wave') {
      // Dagon's surging turquoise tidal wave crest
      const dir = p.vx >= 0 ? 1 : -1;
      ctx.scale(dir, 1);
      const r = p.radius;
      const g = ctx.createLinearGradient(-r, -r, r, r);
      g.addColorStop(0, '#e0f2fe');
      g.addColorStop(0.35, '#38bdf8');
      g.addColorStop(1, '#0369a1');
      ctx.fillStyle = g;
      ctx.strokeStyle = '#f0f9ff';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-r * 1.2, r * 0.85);
      ctx.quadraticCurveTo(-r * 0.9, -r * 0.9, r * 0.35, -r * 1.05);
      ctx.quadraticCurveTo(r * 1.25, -r * 0.95, r * 0.9, -r * 0.15);
      ctx.quadraticCurveTo(r * 1.35, r * 0.3, r * 0.9, r * 0.85);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (p.kind === 'shinigami_fish') {
      // Dagon's Death Swarm: 5 RANDOMIZED fish looks & sizes (piranha, shark, eel, lanternfish, HUGE leviathan!)
      const dir = p.vx >= 0 ? 1 : -1;
      const ang = Math.atan2(p.vy, Math.abs(p.vx));
      const variant = p.fishVariant ?? (p.id % 5);
      const bodyCol = p.fishColor ?? '#dc2626';
      const finCol = variant === 4 ? '#0c4a6e' : variant === 1 ? '#38bdf8' : '#0ea5e9';
      ctx.scale(dir, 1);
      ctx.rotate(ang);
      const r = p.radius;

      // Tail fin
      ctx.fillStyle = finCol;
      ctx.strokeStyle = '#082f49';
      ctx.lineWidth = Math.max(1.8, r * 0.08);
      if (variant === 2) {
        // Long sinuous moray eel body
        const wave = Math.sin(this.time * 18 + p.id) * r * 0.25;
        ctx.fillStyle = bodyCol;
        ctx.beginPath();
        ctx.moveTo(r * 1.15, 0);
        ctx.quadraticCurveTo(0, -r * 0.45 + wave, -r * 1.85, -r * 0.14 - wave);
        ctx.quadraticCurveTo(0, r * 0.45 + wave, r * 1.15, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        // Tail
        ctx.beginPath();
        ctx.moveTo(-r * 0.55, 0);
        ctx.lineTo(-r * 1.48, -r * (variant === 1 ? 0.85 : 0.65));
        ctx.lineTo(-r * 1.16, 0);
        ctx.lineTo(-r * 1.48, r * (variant === 1 ? 0.85 : 0.65));
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Dorsal fin for shark (1), spiky lanternfish (3), and colossal leviathan (4)
        if (variant === 1 || variant === 3 || variant === 4) {
          ctx.beginPath();
          ctx.moveTo(-r * 0.25, -r * 0.42);
          ctx.lineTo(-r * 0.05, -r * (variant === 1 ? 1.15 : 0.92));
          ctx.lineTo(r * 0.35, -r * 0.42);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }

        // Main body
        ctx.fillStyle = bodyCol;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * (variant === 1 ? 1.2 : 1.05), r * (variant === 4 ? 0.78 : variant === 1 ? 0.52 : 0.66), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Glowing belly stripe on giant leviathan
        if (variant === 4) {
          ctx.fillStyle = 'rgba(224, 242, 254, 0.55)';
          ctx.beginPath();
          ctx.ellipse(0, r * 0.32, r * 0.76, r * 0.22, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        // Lantern stalk lure for variant 3
        if (variant === 3) {
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = Math.max(2, r * 0.08);
          ctx.beginPath();
          ctx.moveTo(r * 0.5, -r * 0.45);
          ctx.quadraticCurveTo(r * 0.95, -r * 1.0, r * 1.28, -r * 0.55);
          ctx.stroke();
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(r * 1.28, -r * 0.55, r * 0.16, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Eye + sharp white fangs
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(r * 0.48, -r * 0.16, r * 0.17, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#090b10';
      ctx.beginPath();
      ctx.arc(r * 0.53, -r * 0.16, r * 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(r * 0.95, r * 0.08);
      ctx.lineTo(r * 0.65, r * 0.4);
      ctx.lineTo(r * 0.5, r * 0.12);
      ctx.closePath();
      ctx.fill();
    } else if (p.kind === 'ratio_wave') {
      // Nanami's razor-sharp 7:3 Ratio golden blade wave
      const dir = p.vx >= 0 ? 1 : -1;
      ctx.scale(dir, 1);
      const r = p.radius;
      // Outer golden halo
      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 1.45);
      g.addColorStop(0, 'rgba(254, 249, 195, 0.95)');
      g.addColorStop(0.55, 'rgba(250, 204, 21, 0.65)');
      g.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.45, 0, Math.PI * 2);
      ctx.fill();
      // Sharp vertical 7:3 fracture line & crescent
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#0c0a09';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-r * 0.45, -r * 1.25);
      ctx.quadraticCurveTo(r * 1.2, 0, -r * 0.45, r * 1.25);
      ctx.quadraticCurveTo(r * 0.25, 0, -r * 0.45, -r * 1.25);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Crisp 7:3 white core highlight + ratio tick
      ctx.strokeStyle = '#fef9c3';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-r * 0.9, -r * 0.4);
      ctx.lineTo(r * 0.9, -r * 0.4);
      ctx.stroke();
    } else if (p.kind === 'cloud_wave') {
      // Maki's spinning Playful Cloud crimson-emerald wave
      const r = p.radius;
      ctx.rotate(this.time * 18 * (p.vx >= 0 ? 1 : -1));
      ctx.fillStyle = '#ef4444';
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 3;
      for (let i = 0; i < 2; i++) {
        ctx.save();
        ctx.rotate(i * Math.PI);
        ctx.beginPath();
        ctx.arc(0, 0, r, -Math.PI * 0.42, Math.PI * 0.42);
        ctx.arc(0, 0, r * 0.42, Math.PI * 0.42, -Math.PI * 0.42, true);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = '#ecfdf5';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'rika_strike') {
      // Yuta's Queen of Curses Rika lunging head & claws
      const dir = p.vx >= 0 ? 1 : -1;
      ctx.scale(dir, 1);
      const r = p.radius;
      const g = ctx.createRadialGradient(-r * 0.1, 0, r * 0.2, 0, 0, r * 1.45);
      g.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      g.addColorStop(0.45, 'rgba(232, 121, 249, 0.72)');
      g.addColorStop(1, 'rgba(88, 28, 135, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.45, 0, Math.PI * 2);
      ctx.fill();
      // Trailing spectral mist ribbons
      ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
      ctx.strokeStyle = '#6b21a8';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-r * 1.5, -r * 0.5);
      ctx.quadraticCurveTo(-r * 0.4, -r * 1.15, r * 0.85, -r * 0.45);
      ctx.lineTo(r * 1.2, 0);
      ctx.lineTo(r * 0.8, r * 0.55);
      ctx.quadraticCurveTo(-r * 0.5, r * 1.1, -r * 1.5, r * 0.45);
      ctx.quadraticCurveTo(-r * 0.85, 0, -r * 1.5, -r * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Jagged Rika mouth & teeth
      ctx.fillStyle = '#2e1065';
      ctx.beginPath();
      ctx.ellipse(r * 0.4, r * 0.16, r * 0.48, r * 0.28, 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(r * 0.4 + i * r * 0.14 - 3, -r * 0.06);
        ctx.lineTo(r * 0.4 + i * r * 0.14, r * 0.15);
        ctx.lineTo(r * 0.4 + i * r * 0.14 + 3, -r * 0.06);
        ctx.closePath();
        ctx.fill();
      }
      // Glowing cyan-magenta Rika eye
      ctx.fillStyle = '#f0abfc';
      ctx.beginPath();
      ctx.arc(r * 0.42, -r * 0.28, r * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.arc(r * 0.47, -r * 0.28, r * 0.09, 0, Math.PI * 2);
      ctx.fill();
      // Slashing spectral claw arcs ahead
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(r * 0.6, -r * 0.9);
      ctx.quadraticCurveTo(r * 1.45, -r * 0.3, r * 0.95, r * 0.75);
      ctx.stroke();
    } else if (p.kind === 'love_beam') {
      // Yuta & Rika: Colossal Pure Love Beam sphere/blast
      const dir = p.vx >= 0 ? 1 : -1;
      ctx.scale(dir, 1);
      const r = p.radius;
      const pulse = 1 + Math.sin(this.time * 42) * 0.07;
      // Trailing laser beam wake
      const beamGrad = ctx.createLinearGradient(-r * 3.4, 0, r * 0.6, 0);
      beamGrad.addColorStop(0, 'rgba(232, 121, 249, 0)');
      beamGrad.addColorStop(0.5, 'rgba(232, 121, 249, 0.75)');
      beamGrad.addColorStop(1, 'rgba(255, 255, 255, 0.95)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(-r * 3.4, -r * 0.55);
      ctx.lineTo(r * 0.2, -r * 0.95 * pulse);
      ctx.lineTo(r * 0.2, r * 0.95 * pulse);
      ctx.lineTo(-r * 3.4, r * 0.55);
      ctx.closePath();
      ctx.fill();
      // Outer magenta-violet sphere halo
      const halo = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.38 * pulse);
      halo.addColorStop(0, '#ffffff');
      halo.addColorStop(0.45, '#f0abfc');
      halo.addColorStop(0.75, '#c026d3');
      halo.addColorStop(1, 'rgba(134, 25, 143, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.38 * pulse, 0, Math.PI * 2);
      ctx.fill();
      // Roaring white energy core
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.56 * pulse, 0, Math.PI * 2);
      ctx.fill();
      // Spinning ring arc
      ctx.strokeStyle = '#fae8ff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.08, r * 0.42, this.time * 9, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.kind === 'fire_arrow') {
      // Sukuna Fuga: Blazing divine furnace arrow!
      const dir = p.vx >= 0 ? 1 : -1;
      ctx.scale(dir, 1);
      const r = p.radius;
      const pulse = 1 + Math.sin(this.time * 40) * 0.1;
      const trail = ctx.createLinearGradient(-r * 3.8, 0, r * 0.9, 0);
      trail.addColorStop(0, 'rgba(239, 68, 68, 0)');
      trail.addColorStop(0.5, 'rgba(249, 115, 22, 0.78)');
      trail.addColorStop(1, 'rgba(254, 240, 138, 0.98)');
      ctx.fillStyle = trail;
      ctx.beginPath();
      ctx.moveTo(-r * 3.8, -r * 0.35);
      ctx.lineTo(r * 0.6, -r * 0.85 * pulse);
      ctx.lineTo(r * 1.3, 0);
      ctx.lineTo(r * 0.6, r * 0.85 * pulse);
      ctx.lineTo(-r * 3.8, r * 0.35);
      ctx.closePath();
      ctx.fill();
      // Outer furnace glow halo
      const halo = ctx.createRadialGradient(0, 0, r * 0.18, 0, 0, r * 1.45 * pulse);
      halo.addColorStop(0, '#ffffff');
      halo.addColorStop(0.38, '#fef08a');
      halo.addColorStop(0.7, '#f97316');
      halo.addColorStop(1, 'rgba(220, 38, 38, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.45 * pulse, 0, Math.PI * 2);
      ctx.fill();
      // Sharp white-gold arrow shaft & head
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 1.8, 0);
      ctx.lineTo(r * 1.1, 0);
      ctx.stroke();
      ctx.fillStyle = '#fffbeb';
      ctx.beginPath();
      ctx.moveTo(r * 1.45, 0);
      ctx.lineTo(r * 0.35, -r * 0.55);
      ctx.lineTo(r * 0.6, 0);
      ctx.lineTo(r * 0.35, r * 0.55);
      ctx.closePath();
      ctx.fill();
    } else if (
      p.kind === 'granite_blast' ||
      p.kind === 'mecha_beam' ||
      p.kind === 'uzumaki' ||
      p.kind === 'lightning_bolt'
    ) {
      const dir = p.vx >= 0 ? 1 : -1;
      ctx.scale(dir, 1);
      const r = p.radius;
      const col =
        p.kind === 'granite_blast'
          ? '#22d3ee'
          : p.kind === 'mecha_beam'
          ? '#38bdf8'
          : p.kind === 'uzumaki'
          ? '#a855f7'
          : '#67e8f9';
      const trail = ctx.createLinearGradient(-r * 2.8, 0, r * 0.5, 0);
      trail.addColorStop(0, 'rgba(0,0,0,0)');
      trail.addColorStop(1, col);
      ctx.fillStyle = trail;
      ctx.beginPath();
      ctx.moveTo(-r * 2.8, -r * 0.4);
      ctx.lineTo(r * 0.3, -r * 0.78);
      ctx.lineTo(r * 0.3, r * 0.78);
      ctx.lineTo(-r * 2.8, r * 0.4);
      ctx.closePath();
      ctx.fill();
      if (p.kind === 'uzumaki') {
        ctx.fillStyle = '#09090b';
        ctx.strokeStyle = '#e9d5ff';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.52, this.time * 12, this.time * 12 + Math.PI * 1.45);
        ctx.stroke();
      } else if (p.kind === 'lightning_bolt') {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 5;
        ctx.shadowColor = '#38bdf8';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.moveTo(-r * 1.4, -r * 0.25);
        ctx.lineTo(-r * 0.5, r * 0.3);
        ctx.lineTo(r * 0.2, -r * 0.35);
        ctx.lineTo(r * 1.2, 0);
        ctx.stroke();
        ctx.shadowBlur = 0;
      } else {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.95, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(r * 0.12, 0, r * 0.48, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (p.kind === 'sky_ripple') {
      const r = p.radius;
      ctx.strokeStyle = '#93c5fd';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.6, r * 1.1, Math.sin(this.time * 14) * 0.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.34, r * 0.72, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.kind === 'roach_swarm') {
      const r = p.radius;
      for (let i = 0; i < 4; i++) {
        const ox = Math.cos(this.time * 16 + i * 1.7) * r * 0.6;
        const oy = Math.sin(this.time * 20 + i * 2.1) * r * 0.5;
        ctx.fillStyle = i % 2 === 0 ? '#451a03' : '#78350f';
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(ox, oy, 8, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    } else if (p.kind === 'orbit_shikigami') {
      const r = p.radius;
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.95, this.time * 8, this.time * 8 + Math.PI * 1.6);
      ctx.stroke();
      ctx.fillStyle = '#fef3c7';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(r * 0.75, 0);
      ctx.lineTo(-r * 0.5, -r * 0.45);
      ctx.lineTo(-r * 0.2, 0);
      ctx.lineTo(-r * 0.5, r * 0.45);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (p.kind === 'receipt_burst') {
      ctx.rotate(this.time * 12);
      ctx.fillStyle = '#eff6ff';
      ctx.strokeStyle = '#2563eb';
      ctx.lineWidth = 2;
      ctx.fillRect(-10, -14, 20, 28);
      ctx.strokeRect(-10, -14, 20, 28);
      ctx.fillStyle = '#3b82f6';
      ctx.fillRect(-6, -8, 12, 3);
      ctx.fillRect(-6, -2, 12, 3);
      ctx.fillRect(-6, 4, 8, 3);
    } else if (p.kind === 'revolver_shot') {
      const dir = p.vx >= 0 ? 1 : -1;
      ctx.scale(dir, 1);
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = '#c084fc';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.ellipse(0, 0, 18, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    } else if (p.kind === 'sonic_word') {
      const dir = p.vx >= 0 ? 1 : -1;
      ctx.scale(dir, 1);
      ctx.strokeStyle = '#818cf8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(-8, 0, p.radius * 0.9, -0.9, 0.9);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(-18, 0, p.radius * 1.15, -0.7, 0.7);
      ctx.stroke();
    } else if (p.kind === 'jackpot_door') {
      const r = p.radius;
      ctx.fillStyle = '#064e3b';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.fillRect(-r * 0.7, -r * 0.95, r * 0.65, r * 1.9);
      ctx.strokeRect(-r * 0.7, -r * 0.95, r * 0.65, r * 1.9);
      ctx.fillRect(r * 0.05, -r * 0.95, r * 0.65, r * 1.9);
      ctx.strokeRect(r * 0.05, -r * 0.95, r * 0.65, r * 1.9);
    } else if (p.kind === 'simple_slash') {
      const dir = p.vx >= 0 ? 1 : -1;
      ctx.scale(dir, 1);
      ctx.fillStyle = '#e0f2fe';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      this.drawCrescentPath(ctx, p.radius * 1.15, 11);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawCrescentPath(ctx: CanvasRenderingContext2D, r: number, thickness: number): void {
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.quadraticCurveTo(r * 0.85, 0, 0, r);
    ctx.quadraticCurveTo(r * 0.85 - thickness, 0, 0, -r);
    ctx.closePath();
  }

  private drawSlash(
    ctx: CanvasRenderingContext2D,
    s: SlashEffect,
    ownerSkin?: (typeof SKIN_BY_ID)[string]
  ): void {
    const t = Math.max(0, s.life / s.maxLife);
    ctx.save();
    if (ownerSkin?.attackFilter && s.style !== 'yuji_flash') {
      ctx.filter = ownerSkin.attackFilter;
    }
    ctx.translate(s.x, s.y);
    ctx.rotate(s.angle);
    ctx.globalAlpha = Math.min(1, t * 1.4);

    if (s.style === 'sukuna') {
      // EXPLICIT USER REQUIREMENT: Sukuna's slashes are BLACK inside with a WHITE outline on the outside!
      const drawBlade = (rotOffset: number, radiusScale = 1) => {
        ctx.save();
        ctx.rotate(rotOffset);
        const r = s.radius * radiusScale;
        const w = s.width * (0.55 + t * 0.65);

        ctx.beginPath();
        const start = -s.arc / 2;
        const end = s.arc / 2;
        ctx.arc(0, 0, r, start, end);
        ctx.arc(-w * 0.4, 0, Math.max(4, r - w), end, start, true);
        ctx.closePath();

        // Crisp luminous white outer outline + pitch-black solid interior!
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 7;
        ctx.stroke();

        ctx.fillStyle = '#050507';
        ctx.fill();
        ctx.restore();
      };

      drawBlade(0, 1);
      if (s.cross) {
        drawBlade(Math.PI / 2, 0.92);
      }
    } else if (s.style === 'yuji_flash') {
      // BLACK FLASH: jagged branching lightning bolts — pitch-black INSIDE with radiant crimson-red OUTLINE!
      const bolts = s.cross ? 7 : 5;
      const r = s.radius * (1.05 + (1 - t) * 0.35);
      const drawJaggedBolt = (ang: number, len: number, width: number) => {
        const pts: [number, number][] = [[0, 0]];
        const segs = 5;
        const nx = -Math.sin(ang);
        const ny = Math.cos(ang);
        for (let i = 1; i < segs; i++) {
          const frac = i / segs;
          const jitter = ((i % 2 === 0 ? 1 : -1) * (10 + Math.sin(this.time * 90 + i * 2.3 + ang * 5) * 14)) * (1 - frac * 0.35);
          pts.push([Math.cos(ang) * len * frac + nx * jitter, Math.sin(ang) * len * frac + ny * jitter]);
        }
        pts.push([Math.cos(ang) * len, Math.sin(ang) * len]);

        // Outer glowing crimson aura stroke
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.shadowColor = '#ef4444';
        ctx.shadowBlur = 18;
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = width + 9;
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.stroke();

        // Sharp pure-black interior lightning core!
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#050507';
        ctx.lineWidth = Math.max(3, width);
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.stroke();
        ctx.restore();
      };

      // Central black starburst core with red outline
      ctx.save();
      ctx.shadowColor = '#ef4444';
      ctx.shadowBlur = 22;
      ctx.fillStyle = '#050507';
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(12, r * 0.22 * t), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      for (let i = 0; i < bolts; i++) {
        const ang = (i / bolts) * Math.PI * 2 + s.angle * 0.25;
        drawJaggedBolt(ang, r * (i % 2 === 0 ? 1.18 : 0.88), s.width * 0.36);
      }
    } else {
      // Gojo / Yuji Divergent / Megumi Shadow / Nue energy arcs
      const col =
        s.style === 'gojo_blue'
          ? '#38bdf8'
          : s.style === 'gojo_red'
          ? '#ef4444'
          : s.style === 'gojo_purple'
          ? '#c084fc'
          : s.style === 'yuji_divergent'
          ? '#22d3ee'
          : s.style === 'megumi_nue'
          ? '#facc15'
          : s.style === 'megumi_shadow'
          ? '#0f172a'
          : s.style === 'nobara_rose'
          ? '#f472b6'
          : s.style === 'mahito_soul'
          ? '#67e8f9'
          : s.style === 'jogo_fire'
          ? '#f97316'
          : s.style === 'hanami_root'
          ? '#4ade80'
          : s.style === 'dagon_water'
          ? '#38bdf8'
          : s.style === 'todo_clap'
          ? '#22d3ee'
          : s.style === 'nanami_ratio'
          ? '#facc15'
          : s.style === 'maki_steel'
          ? '#34d399'
          : s.style === 'yuta_love'
          ? '#e879f9'
          : s.style === 'fire_gold'
          ? '#f97316'
          : s.style === 'cyan_blast'
          ? '#22d3ee'
          : s.style === 'sky_teal'
          ? '#93c5fd'
          : s.style === 'roach_amber'
          ? '#f59e0b'
          : s.style === 'spirit_violet'
          ? '#a855f7'
          : s.style === 'paper_gold'
          ? '#fde68a'
          : s.style === 'volt_cyan'
          ? '#38bdf8'
          : s.style === 'jackpot_emerald'
          ? '#10b981'
          : s.style === 'mecha_blue'
          ? '#38bdf8'
          : s.style === 'miwa_ice'
          ? '#7dd3fc'
          : '#f8fafc';
      const strokeCol =
        s.style === 'megumi_shadow'
          ? '#2dd4bf'
          : s.style === 'nobara_rose'
          ? '#fdf2f8'
          : s.style === 'mahito_soul'
          ? '#0f172a'
          : s.style === 'jogo_fire'
          ? '#fef08a'
          : s.style === 'hanami_root'
          ? '#14532d'
          : s.style === 'dagon_water'
          ? '#e0f2fe'
          : s.style === 'todo_clap'
          ? '#ffffff'
          : s.style === 'nanami_ratio'
          ? '#0c0a09'
          : s.style === 'maki_steel'
          ? '#ecfdf5'
          : s.style === 'yuta_love'
          ? '#ffffff'
          : s.style === 'fire_gold'
          ? '#fef08a'
          : s.style === 'jackpot_emerald'
          ? '#facc15'
          : s.style === 'roach_amber'
          ? '#451a03'
          : '#ffffff';
      const start = -s.arc / 2;
      const end = s.arc / 2;
      const r = s.radius;
      const w = s.width * (0.4 + t * 0.7);

      ctx.beginPath();
      ctx.arc(0, 0, r, start, end);
      ctx.arc(0, 0, Math.max(4, r - w), end, start, true);
      ctx.closePath();
      ctx.fillStyle = col;
      ctx.fill();
      ctx.lineWidth = s.style === 'megumi_shadow' ? 4 : 2.5;
      ctx.strokeStyle = strokeCol;
      ctx.stroke();
      if (s.cross) {
        ctx.save();
        ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.92, start, end);
        ctx.arc(0, 0, Math.max(4, r * 0.92 - w), end, start, true);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    ctx.restore();
  }

  private drawParticle(ctx: CanvasRenderingContext2D, p: Particle): void {
    const t = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = p.alpha * t;

    if (p.kind === 'afterimage' && p.character && p.facing) {
      this.drawSilhouetteAfterimage(ctx, p.x, p.y, p.character, p.facing, p.color);
    } else if (p.kind === 'ring') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(1.5, 5 * t);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.kind === 'line') {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle ?? 0);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size * 2.5, -p.size * 0.35, p.size * 5, p.size * 0.7);
    } else if (p.kind === 'smoke') {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1.2 - t * 0.4), 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawSilhouetteAfterimage(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    character: CharacterId,
    facing: 1 | -1,
    color: string
  ): void {
    ctx.translate(x, y);
    ctx.scale(facing, 1);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(-13, -58, 26, 36, 6);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -68, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-10, -24, 8, 24);
    ctx.fillRect(3, -24, 8, 24);
    if (character === 'gojo') {
      // Zero cape on Gojo afterimage too!
    }
  }

  private drawKoBeam(ctx: CanvasRenderingContext2D, beam: KoBeam, stage: StageDef): void {
    const t = Math.max(0, beam.life / beam.maxLife);
    ctx.save();
    ctx.globalAlpha = t;
    const width = 95 * t + 18;
    const b = stage.blastBounds;

    let grad: CanvasGradient;
    if (beam.side === 'left' || beam.side === 'right') {
      const startX = beam.side === 'left' ? b.left : b.right;
      const endX = beam.side === 'left' ? b.left + 640 : b.right - 640;
      grad = ctx.createLinearGradient(startX, beam.y, endX, beam.y);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.28, beam.color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(startX, beam.y - width * 1.15);
      ctx.lineTo(endX, beam.y - width * 0.2);
      ctx.lineTo(endX, beam.y + width * 0.2);
      ctx.lineTo(startX, beam.y + width * 1.15);
      ctx.closePath();
      ctx.fill();
    } else {
      const startY = beam.side === 'top' ? b.top : b.bottom;
      const endY = beam.side === 'top' ? b.top + 560 : b.bottom - 560;
      grad = ctx.createLinearGradient(beam.x, startY, beam.x, endY);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.28, beam.color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(beam.x - width * 1.15, startY);
      ctx.lineTo(beam.x - width * 0.2, endY);
      ctx.lineTo(beam.x + width * 0.2, endY);
      ctx.lineTo(beam.x + width * 1.15, startY);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  private drawAnimeSpeedLines(ctx: CanvasRenderingContext2D, w: number, h: number, intensity: number): void {
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.globalAlpha = Math.min(0.45, intensity * 0.4);
    ctx.strokeStyle = '#ffffff';
    const maxR = Math.hypot(w, h) * 0.56;
    const rays = 26;
    for (let i = 0; i < rays; i++) {
      const ang = (i / rays) * Math.PI * 2 + Math.sin(this.time * 40 + i) * 0.04;
      const inner = maxR * (0.48 + ((i * 37) % 10) * 0.025);
      ctx.lineWidth = (i % 3 === 0 ? 4 : 2) * intensity;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * inner, Math.sin(ang) * inner);
      ctx.lineTo(Math.cos(ang) * maxR, Math.sin(ang) * maxR);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawOffscreenIndicators(ctx: CanvasRenderingContext2D, w: number, h: number, snap: GameSnapshot): void {
    for (const f of snap.fighters) {
      if (f.pose === 'ko') continue;
      const sx = (f.x - this.cam.x) * this.cam.zoom + w / 2;
      const sy = (f.y - 40 - this.cam.y) * this.cam.zoom + h / 2;
      const margin = 44;
      if (sx >= 0 && sx <= w && sy >= 0 && sy <= h) continue;

      const ix = Math.max(margin, Math.min(w - margin, sx));
      const { top: topMargin, bottom: bottomMargin } = this.getHudMargins(h, snap);
      const iy = Math.max(topMargin + 10, Math.min(h - bottomMargin - 24, sy));
      const col = f.id === 0 ? '#38bdf8' : '#ef4444';

      ctx.save();
      ctx.translate(ix, iy);
      ctx.fillStyle = 'rgba(9, 11, 16, 0.85)';
      ctx.strokeStyle = col;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.font = '800 13px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(f.isDummy ? 'DUM' : `P${f.id + 1}`, 0, 1);
      ctx.restore();
    }
  }

  private drawFighter(ctx: CanvasRenderingContext2D, f: FighterState, snap: GameSnapshot): void {
    // Respawn platform
    if (f.respawnTimer > 0) {
      ctx.save();
      ctx.fillStyle = f.id === 0 ? 'rgba(56, 189, 248, 0.45)' : 'rgba(239, 68, 68, 0.45)';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(f.x, f.y + 4, 38, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Contact ground shadow when grounded or near floor
    if (f.grounded) {
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
      ctx.beginPath();
      ctx.ellipse(f.x, f.y + 1, 22, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(f.x, f.y);

    // Invulnerability blink
    if (f.invulnTimer > 0 && Math.floor(this.time * 20) % 2 === 0 && f.respawnTimer <= 0) {
      ctx.globalAlpha = 0.6;
    }

    // Canonical per-character height scaling (anchored cleanly at feet y = 0)
    const charScale =
      f.isCurse || f.isMahoraga || f.isTransfiguredHuman
        ? 1
        : f.character === 'sukuna' && f.skinId === 'sukuna_heian'
        ? 1.13
        : CHARACTER_SCALES[f.character] ?? 1;

    // Player / Team pointer indicator cleanly above head (scales with tall fighters!)
    ctx.save();
    ctx.translate(0, -104 * (charScale > 1 ? 1 + (charScale - 1) * 0.92 : 1));
    const showTeamTag = snap.mode !== 'wave' && snap.mode !== 'practice' && !f.isCurse && f.team > 0;
    const teamColor =
      f.isMahoraga
        ? '#facc15'
        : f.isTransfiguredHuman
        ? '#67e8f9'
        : f.isDummy
        ? '#f59e0b'
        : f.isCurse
        ? '#a855f7'
        : f.team === 1
        ? '#38bdf8'
        : f.team === 2
        ? '#ef4444'
        : f.team === 3
        ? '#10b981'
        : f.team === 4
        ? '#fbbf24'
        : f.id === 0
        ? '#38bdf8'
        : '#ef4444';
    ctx.fillStyle = teamColor;
    ctx.beginPath();
    ctx.moveTo(0, 7);
    ctx.lineTo(-6, -1);
    ctx.lineTo(6, -1);
    ctx.closePath();
    ctx.fill();
    ctx.font = '700 11px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    const baseTag = f.isDummy ? (f.recovering ? 'RECOVER' : 'DUMMY') : f.label.toUpperCase();
    ctx.fillText(showTeamTag ? `[T${f.team}] ${baseTag}` : baseTag, 0, -5);
    ctx.restore();

    // Facing + canonical height scale + squash & stretch
    ctx.scale(f.facing * f.squashX * charScale, f.squashY * charScale);

    // Tumble rotation when launched hard!
    if (f.pose === 'tumble') {
      ctx.translate(0, -38);
      ctx.rotate(this.time * 14);
      ctx.translate(0, 38);
    }

    const whiteFlash = f.hitFlashTimer > 0;
    const activeSkin = f.skinId ? SKIN_BY_ID[f.skinId] : undefined;
    const useSkinFilter = Boolean(activeSkin && !whiteFlash && !f.isCurse && !f.isMahoraga && !f.isTransfiguredHuman);

    if (f.isShadowClone && !whiteFlash) {
      // Megumi Domain Shadow Clone: sleek pitch-black silhouette with electric teal rim!
      ctx.save();
      ctx.globalAlpha = 0.86;
      ctx.filter = 'brightness(0.16) drop-shadow(0 0 6px #2dd4bf)';
    } else if (useSkinFilter && activeSkin) {
      ctx.save();
      ctx.strokeStyle = activeSkin.auraColor;
      ctx.globalAlpha = 0.32 + Math.sin(this.time * 8) * 0.14;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, -40, 28, 44, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      ctx.save();
      if (activeSkin.canvasFilter) {
        ctx.filter = activeSkin.canvasFilter;
      }
    }

    if (f.isCurse) {
      this.drawCurseRig(ctx, f, whiteFlash);
    } else if (f.isMahoraga) {
      this.drawMahoragaRig(ctx, f, whiteFlash);
    } else if (f.isTransfiguredHuman) {
      this.drawTransfiguredHumanRig(ctx, f, whiteFlash);
    } else if (f.character === 'gojo') {
      this.drawGojoRig(ctx, f, whiteFlash, activeSkin?.customRig);
    } else if (f.character === 'sukuna') {
      this.drawSukunaRig(ctx, f, whiteFlash, activeSkin?.customRig);
    } else if (f.character === 'yuji') {
      this.drawYujiRig(ctx, f, whiteFlash);
    } else if (f.character === 'megumi') {
      this.drawMegumiRig(ctx, f, whiteFlash);
    } else if (f.character === 'nobara') {
      this.drawNobaraRig(ctx, f, whiteFlash);
    } else if (f.character === 'mahito') {
      this.drawMahitoRig(ctx, f, whiteFlash);
    } else if (f.character === 'jogo') {
      this.drawJogoRig(ctx, f, whiteFlash);
    } else if (f.character === 'hanami') {
      this.drawHanamiRig(ctx, f, whiteFlash);
    } else if (f.character === 'dagon') {
      this.drawDagonRig(ctx, f, whiteFlash);
    } else if (f.character === 'todo') {
      this.drawTodoRig(ctx, f, whiteFlash);
    } else if (f.character === 'nanami') {
      this.drawNanamiRig(ctx, f, whiteFlash);
    } else if (f.character === 'maki') {
      this.drawMakiRig(ctx, f, whiteFlash);
    } else if (f.character === 'yuta') {
      this.drawYutaRig(ctx, f, whiteFlash);
    } else {
      this.drawNewFighterRig(ctx, f, whiteFlash);
    }

    if ((f.isShadowClone && !whiteFlash) || useSkinFilter) {
      ctx.restore();
    }

    // Hakari Jackpot 777 overflowing emerald-gold aura!
    if ((f.jackpotTimer ?? 0) > 0) {
      ctx.save();
      ctx.globalAlpha = 0.5 + Math.sin(this.time * 18) * 0.25;
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0, -40, 32, 48, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, -40, 38, 54, this.time * 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();

    // Mini health bar above non-boss curses in Wave Mode
    if (f.isCurse && !f.isBoss && f.hp !== undefined && f.maxHp) {
      const ratio = Math.max(0, Math.min(1, f.hp / f.maxHp));
      const bw = 42;
      ctx.save();
      ctx.translate(f.x - bw / 2, f.y - f.h - 14);
      ctx.fillStyle = 'rgba(7, 9, 16, 0.85)';
      ctx.fillRect(-1, -1, bw + 2, 7);
      ctx.fillStyle = '#a855f7';
      ctx.fillRect(0, 0, bw * ratio, 5);
      ctx.restore();
    }

    // Smash Bros-style shrinking shield bubble when holding R to block!
    if (f.shielding && f.shieldHp > 0) {
      const ratio = Math.max(0.22, f.shieldHp / f.shieldMaxHp);
      const low = ratio < 0.32;
      const pulse = low ? Math.sin(this.time * 36) * 2.5 : Math.sin(this.time * 10) * 1.2;
      const radius = 56 * (0.48 + ratio * 0.52) + pulse;
      const baseRgb = low ? '239, 68, 68' : f.id === 0 ? '56, 189, 248' : '244, 63, 94';

      ctx.save();
      ctx.translate(f.x, f.y - 40);
      const grad = ctx.createRadialGradient(-radius * 0.25, -radius * 0.25, radius * 0.1, 0, 0, radius);
      grad.addColorStop(0, `rgba(255, 255, 255, 0.35)`);
      grad.addColorStop(0.65, `rgba(${baseRgb}, 0.28)`);
      grad.addColorStop(1, `rgba(${baseRgb}, 0.62)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.lineWidth = low ? 3.5 : 2.5;
      ctx.strokeStyle = low ? '#fca5a5' : f.id === 0 ? '#bae6fd' : '#fecdd3';
      ctx.stroke();

      // Glossy rim highlight
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, radius - 5, -Math.PI * 0.85, -Math.PI * 0.45);
      ctx.stroke();
      ctx.restore();
    }

    // Dagon Up Special: glossy trapping water bubble wrapped right around trapped enemy!
    if ((f.bubbleTrappedTimer ?? 0) > 0) {
      ctx.save();
      ctx.translate(f.x, f.y - 38);
      const r = 56 + Math.sin(this.time * 16) * 2.5;
      const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 6, 0, 0, r);
      g.addColorStop(0, 'rgba(255,255,255,0.45)');
      g.addColorStop(0.55, 'rgba(56,189,248,0.22)');
      g.addColorStop(1, 'rgba(186,230,253,0.78)');
      ctx.fillStyle = g;
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Shield Break orbiting dizzy stars!
    if (f.pose === 'shield_break') {
      ctx.save();
      ctx.translate(f.x, f.y - 86);
      for (let i = 0; i < 3; i++) {
        const a = this.time * 6 + (i * Math.PI * 2) / 3;
        const sx = Math.cos(a) * 24;
        const sy = Math.sin(a) * 7;
        ctx.fillStyle = '#fde047';
        ctx.strokeStyle = '#713f12';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const r = k % 2 === 0 ? 6 : 2.4;
          const ka = (k * Math.PI) / 4;
          if (k === 0) ctx.moveTo(sx + Math.cos(ka) * r, sy + Math.sin(ka) * r);
          else ctx.lineTo(sx + Math.cos(ka) * r, sy + Math.sin(ka) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // Grab Hold 2-second auto-throw countdown ring on grabbed target
    if (f.grabbedById !== null) {
      const grabber = snap.fighters.find((p) => p.id === f.grabbedById);
      const elapsed = grabber ? grabber.grabHoldTimer : 0;
      const frac = Math.max(0, Math.min(1, 1 - elapsed / 2.0));
      ctx.save();
      ctx.translate(f.x, f.y - 40);
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.7)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, 42, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = frac < 0.3 ? '#ef4444' : '#fde047';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, 42, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
      ctx.stroke();
      ctx.restore();
    }

    // Final Smash READY shimmering aura
    if (f.finalMeter >= 100 && f.respawnTimer <= 0) {
      const pulse = 0.55 + Math.sin(this.time * 10) * 0.35;
      const auraColor =
        f.character === 'gojo'
          ? `rgba(192, 132, 252, ${pulse})`
          : f.character === 'sukuna'
          ? `rgba(239, 68, 68, ${pulse})`
          : f.character === 'yuji'
          ? `rgba(248, 113, 113, ${pulse})`
          : f.character === 'megumi'
          ? `rgba(45, 212, 191, ${pulse})`
          : f.character === 'nobara'
          ? `rgba(244, 114, 182, ${pulse})`
          : f.character === 'mahito'
          ? `rgba(103, 232, 249, ${pulse})`
          : f.character === 'jogo'
          ? `rgba(249, 115, 22, ${pulse})`
          : f.character === 'hanami'
          ? `rgba(74, 222, 128, ${pulse})`
          : f.character === 'dagon'
          ? `rgba(56, 189, 248, ${pulse})`
          : f.character === 'todo'
          ? `rgba(34, 211, 238, ${pulse})`
          : f.character === 'nanami'
          ? `rgba(250, 204, 21, ${pulse})`
          : f.character === 'maki'
          ? `rgba(52, 211, 153, ${pulse})`
          : `rgba(232, 121, 249, ${pulse})`;
      ctx.save();
      ctx.translate(f.x, f.y - 38);
      ctx.strokeStyle = auraColor;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, 34 + Math.sin(this.time * 12) * 4, 48 + Math.sin(this.time * 12) * 4, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Nobara Nail Mark (Resonance primed!) pulsing crosshair on tagged target
    if (f.nailMarkTimer > 0 && f.respawnTimer <= 0) {
      const pulse = 0.72 + Math.sin(this.time * 18) * 0.28;
      ctx.save();
      ctx.translate(f.x, f.y - 42);
      ctx.globalAlpha = pulse;
      ctx.strokeStyle = '#f472b6';
      ctx.lineWidth = 2.4;
      const r = 20 + Math.sin(this.time * 14) * 3;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r - 6, 0);
      ctx.lineTo(-r + 6, 0);
      ctx.moveTo(r - 6, 0);
      ctx.lineTo(r + 6, 0);
      ctx.moveTo(0, -r - 6);
      ctx.lineTo(0, -r + 6);
      ctx.moveTo(0, r - 6);
      ctx.lineTo(0, r + 6);
      ctx.stroke();
      ctx.restore();
    }

    // Megumi riding Nue upward (anime-accurate russet-winged skull-masked Nue clutching his shoulders!)
    if (f.nueRideActive) {
      const flap = Math.sin(this.time * 28) * 18;
      ctx.save();
      ctx.translate(f.x, f.y - 96);
      ctx.scale(f.facing * 1.18, 1.18);

      // Far russet wing
      ctx.fillStyle = '#4a1c13';
      ctx.strokeStyle = '#1f0c08';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-4, -8);
      ctx.quadraticCurveTo(-24, -44 + flap * 0.85, -48, -32 + flap);
      ctx.lineTo(-40, -18 + flap * 0.8);
      ctx.lineTo(-46, -12 + flap * 0.7);
      ctx.lineTo(-32, -2 + flap * 0.45);
      ctx.lineTo(-10, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Charcoal bird body
      ctx.fillStyle = '#14171f';
      ctx.strokeStyle = '#090b10';
      ctx.beginPath();
      ctx.ellipse(-2, 0, 21, 15, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Golden talons gripping down onto Megumi's shoulders!
      ctx.strokeStyle = '#eab308';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-6, 12);
      ctx.lineTo(-9, 28);
      ctx.moveTo(6, 12);
      ctx.lineTo(9, 28);
      ctx.stroke();

      // Near russet wing
      ctx.fillStyle = '#7c2d12';
      ctx.strokeStyle = '#2a0f08';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.quadraticCurveTo(-18, -34 - flap * 0.75, -42, -22 - flap);
      ctx.lineTo(-32, -8 - flap * 0.75);
      ctx.lineTo(-38, -2 - flap * 0.55);
      ctx.lineTo(-24, 6 - flap * 0.35);
      ctx.lineTo(-4, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Cream-white skull bone mask face
      ctx.fillStyle = '#f1ede4';
      ctx.strokeStyle = '#1e1b18';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(8, -14);
      ctx.quadraticCurveTo(28, -16, 30, -2);
      ctx.lineTo(35, 3);
      ctx.lineTo(26, 6);
      ctx.quadraticCurveTo(21, 13, 12, 9);
      ctx.quadraticCurveTo(5, 2, 8, -14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#14171f';
      ctx.beginPath();
      ctx.moveTo(15, -6);
      ctx.lineTo(25, -4);
      ctx.lineTo(21, 2);
      ctx.closePath();
      ctx.fill();

      // Gold lightning crackling around Nue carry!
      ctx.strokeStyle = '#facc15';
      ctx.shadowColor = '#fef08a';
      ctx.shadowBlur = 12;
      ctx.lineWidth = 2.6;
      const jit = Math.sin(this.time * 48) * 6;
      ctx.beginPath();
      ctx.moveTo(-40, -14 - flap * 0.4);
      ctx.lineTo(-24, 4 + jit);
      ctx.lineTo(-10, 22 - jit);
      ctx.moveTo(18, 12);
      ctx.lineTo(28, 28 + jit);
      ctx.lineTo(14, 44 - jit);
      ctx.stroke();
      ctx.restore();
    }

    // Electric shock lightning bolts wrapped around shocked opponents!
    if (f.shockTimer > 0) {
      ctx.save();
      ctx.translate(f.x, f.y - 40);
      ctx.strokeStyle = Math.floor(this.time * 24) % 2 === 0 ? '#facc15' : '#fef08a';
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = 12;
      ctx.lineWidth = 2.8;
      for (let i = 0; i < 3; i++) {
        const a = this.time * 16 + i * 2.1;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 22, Math.sin(a) * 32 - 12);
        ctx.lineTo(Math.cos(a + 0.5) * 34, Math.sin(a + 0.4) * 18);
        ctx.lineTo(Math.cos(a + 1.0) * 18, Math.sin(a + 1.0) * 34 + 10);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private computePoseAngles(f: FighterState): {
    bodyLean: number;
    bob: number;
    lLeg: number;
    rLeg: number;
    lArm: number;
    rArm: number;
    headTilt: number;
  } {
    const t = this.time;
    const bob = Math.sin(t * 4.5) * 1.8;

    if (f.pose === 'run') {
      const cycle = t * 18;
      return {
        bodyLean: 0.24,
        bob: Math.abs(Math.sin(cycle)) * -3.5,
        lLeg: Math.sin(cycle) * 0.72,
        rLeg: -Math.sin(cycle) * 0.72,
        lArm: -Math.sin(cycle) * 0.65,
        rArm: Math.sin(cycle) * 0.65,
        headTilt: -0.1,
      };
    }
    if (f.pose === 'jump') {
      return { bodyLean: 0.1, bob: 0, lLeg: -0.5, rLeg: 0.35, lArm: -0.7, rArm: -0.35, headTilt: -0.12 };
    }
    if (f.pose === 'fall') {
      return { bodyLean: -0.06, bob: 0, lLeg: -0.25, rLeg: 0.45, lArm: -1.1, rArm: -0.8, headTilt: 0.1 };
    }
    if (f.pose === 'hitstun' || f.pose === 'tumble') {
      return { bodyLean: -0.45, bob: 0, lLeg: 0.45, rLeg: -0.2, lArm: -1.2, rArm: 0.9, headTilt: -0.3 };
    }
    if (f.pose === 'rush_dash') {
      return { bodyLean: 0.56, bob: 4, lLeg: -0.85, rLeg: 0.62, lArm: -1.1, rArm: 0.85, headTilt: -0.25 };
    }
    if (f.pose === 'rush_launch') {
      return { bodyLean: -0.18, bob: -3, lLeg: -0.3, rLeg: 0.4, lArm: -1.4, rArm: -2.2, headTilt: -0.22 };
    }
    if (f.pose === 'rush_chase') {
      return { bodyLean: 0.25, bob: 0, lLeg: -0.65, rLeg: -0.2, lArm: -0.9, rArm: -1.9, headTilt: -0.1 };
    }
    if (f.pose === 'rush_slam') {
      return { bodyLean: 0.38, bob: 2, lLeg: -0.4, rLeg: 0.35, lArm: 0.95, rArm: 1.45, headTilt: 0.25 };
    }
    if (f.pose === 'attack') {
      if (f.activeMove === 'ulight' || f.activeMove === 'uspecial') {
        return { bodyLean: -0.15, bob: -2, lLeg: -0.2, rLeg: 0.35, lArm: -0.6, rArm: -2.1, headTilt: -0.2 };
      }
      if (f.activeMove === 'dlight') {
        return { bodyLean: 0.35, bob: 9, lLeg: -1.1, rLeg: 0.75, lArm: -0.5, rArm: 0.3, headTilt: 0.12 };
      }
      if (f.activeMove === 'slight') {
        return { bodyLean: 0.32, bob: 0, lLeg: -0.45, rLeg: 1.05, lArm: -0.8, rArm: 0.9, headTilt: -0.1 };
      }
      return { bodyLean: 0.2, bob: 0, lLeg: -0.28, rLeg: 0.35, lArm: -0.35, rArm: -1.45, headTilt: -0.06 };
    }

    if (f.pose === 'block') {
      return { bodyLean: 0.14, bob: 7, lLeg: -0.35, rLeg: 0.35, lArm: -0.95, rArm: -1.15, headTilt: 0.2 };
    }
    if (f.pose === 'shield_break') {
      const sway = Math.sin(t * 7) * 0.14;
      return { bodyLean: sway, bob: 4, lLeg: -0.18, rLeg: 0.2, lArm: 0.55, rArm: 0.45, headTilt: 0.35 + sway };
    }
    if (f.pose === 'grab') {
      return { bodyLean: 0.24, bob: 2, lLeg: -0.32, rLeg: 0.42, lArm: -1.35, rArm: -1.45, headTilt: -0.05 };
    }
    if (f.pose === 'grabbed') {
      return { bodyLean: -0.22, bob: Math.sin(t * 20) * 1.5, lLeg: 0.25, rLeg: -0.25, lArm: 0.5, rArm: -0.5, headTilt: -0.18 };
    }
    if (f.pose === 'final_smash') {
      return { bodyLean: 0.16, bob: -3, lLeg: -0.35, rLeg: 0.35, lArm: -1.45, rArm: -1.65, headTilt: -0.12 };
    }
    if (f.pose === 'nue_ride') {
      return { bodyLean: -0.06, bob: 0, lLeg: -0.18, rLeg: 0.28, lArm: -1.8, rArm: -1.8, headTilt: -0.18 };
    }
    if (f.pose === 'shocked') {
      const jit = Math.sin(t * 50) * 0.18;
      return { bodyLean: jit, bob: 0, lLeg: 0.3, rLeg: -0.3, lArm: -1.1 + jit, rArm: 1.0 - jit, headTilt: -0.25 };
    }

    return { bodyLean: 0.04, bob, lLeg: -0.12, rLeg: 0.15, lArm: 0.22, rArm: -0.38, headTilt: 0 };
  }

  private drawLimb(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    angle: number,
    len: number,
    width: number,
    fill: string,
    outline = '#090b10',
    endFill?: string
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = fill;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-width / 2, 0, width, len, width * 0.45);
    ctx.fill();
    ctx.stroke();

    if (endFill) {
      ctx.fillStyle = endFill;
      ctx.beginPath();
      ctx.arc(0, len, width * 0.48, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  /**
   * Satoru Gojo — STRICTLY NO CAPE / NO CLOAK!
   * Clean fitted dark-navy/black high-collared Jujutsu Tech uniform jacket,
   * matching slim trousers, dark boots, spiky pure white hair, black blindfold.
   */
  private drawGojoRig(ctx: CanvasRenderingContext2D, f: FighterState, flash: boolean, customRig?: string): void {
    const p = this.computePoseAngles(f);
    const isShinjuku = customRig === 'gojo_shinjuku';
    const jacket = flash ? '#ffffff' : isShinjuku ? '#0a0d14' : '#141926';
    const jacketHi = flash ? '#ffffff' : isShinjuku ? '#1f2937' : '#252f45';
    const pants = flash ? '#ffffff' : isShinjuku ? '#d6c1b3' : '#10141f';
    const skin = flash ? '#ffffff' : '#f4d9c6';
    const boot = flash ? '#ffffff' : '#090b10';
    const hair = '#f8fafc';
    const outline = '#06080d';

    // Escape-immunity cyan shimmer aura (subtle when active)
    if (f.blueEscapeImmunity > 0 && !flash) {
      ctx.save();
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, -40, 26, 42, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Back leg (wider baggy silhouette for Shinjuku pants!)
    this.drawLimb(ctx, -4, -27 + p.bob, p.lLeg, 26, isShinjuku ? 13.5 : 10, pants, outline, boot);
    // Back arm (bare athletic forearm with subtle blue CE aura on Shinjuku!)
    this.drawLimb(ctx, -6, -54 + p.bob, p.lArm, 24, 9, isShinjuku ? skin : jacket, outline, skin);

    // Torso — fitted Jujutsu Tech jacket OR tight black Shinjuku compression shirt!
    ctx.save();
    ctx.translate(0, -28 + p.bob);
    ctx.rotate(p.bodyLean);

    ctx.fillStyle = jacket;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(-12, -31, 24, 34, 5);
    ctx.fill();
    ctx.stroke();

    if (isShinjuku) {
      // Subtle athletic compression shirt sheen + black waist sash ribbon knot!
      ctx.fillStyle = jacketHi;
      ctx.fillRect(1, -28, 8, 22);
      ctx.fillStyle = '#09090b';
      ctx.fillRect(-13.5, -4, 27, 7.5);
      // Draped black obi ribbon tails on the front hip
      ctx.beginPath();
      ctx.moveTo(4, -2);
      ctx.lineTo(11, 9);
      ctx.lineTo(7, 11);
      ctx.lineTo(2, 0);
      ctx.closePath();
      ctx.fill();
    } else {
      // Subtle crisp blue/slate jacket highlight & central zipper line
      ctx.fillStyle = jacketHi;
      ctx.fillRect(2, -29, 8, 30);
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(2, -30);
      ctx.lineTo(2, 2);
      ctx.stroke();

      // Iconic tall high collar of Gojo's jacket
      ctx.fillStyle = jacket;
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-9, -30);
      ctx.lineTo(-10, -41);
      ctx.lineTo(10, -41);
      ctx.lineTo(9, -30);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Head
    ctx.save();
    ctx.translate(1, -47);
    ctx.rotate(p.headTilt);

    // Face
    ctx.fillStyle = skin;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (isShinjuku) {
      // NO blindfold — sharp bright cyan Six Eyes visible!
      if (!flash) {
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#090b10';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(5, -1.5, 4.4, 2.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#38bdf8';
        ctx.shadowColor = '#38bdf8';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(5.5, -1.5, 1.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        // Sharp white eyelashes/brow
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0.5, -4.5);
        ctx.lineTo(9.5, -3.5);
        ctx.stroke();
      }
    } else {
      // Black blindfold
      ctx.fillStyle = '#090b10';
      ctx.beginPath();
      ctx.roundRect(-11.5, -5.5, 24, 8.5, 2);
      ctx.fill();

      // Glowing Six Eyes glint when using a Special!
      if (f.activeMove && f.activeMove.includes('special')) {
        ctx.fillStyle = '#38bdf8';
        ctx.shadowColor = '#38bdf8';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.ellipse(5, -1.5, 4.5, 1.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }
    }

    // Confident subtle smirk
    ctx.strokeStyle = '#7c5340';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(3, 6.5);
    ctx.quadraticCurveTo(6.5, 7.5, 9, 5.5);
    ctx.stroke();

    // Iconic spiky pure-white hair
    ctx.fillStyle = hair;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-12, -3);
    ctx.lineTo(-17, -11);
    ctx.lineTo(-9, -11);
    ctx.lineTo(-12, -22);
    ctx.lineTo(-3, -15);
    ctx.lineTo(1, -26);
    ctx.lineTo(6, -15);
    ctx.lineTo(14, -22);
    ctx.lineTo(11, -11);
    ctx.lineTo(18, -8);
    ctx.lineTo(11, -4);
    ctx.lineTo(0, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore(); // head
    ctx.restore(); // torso

    // Front leg (loose baggy Shinjuku trousers!)
    this.drawLimb(ctx, 5, -27 + p.bob, p.rLeg, 27, isShinjuku ? 14 : 10.5, pants, outline, boot);
    // Front arm
    if (isShinjuku) {
      this.drawLimb(ctx, 7, -53 + p.bob, p.rArm, 24, 9.5, skin, outline, skin);
      // Black compression shoulder cap + swirling cyan Limitless fist aura!
      ctx.save();
      ctx.translate(7, -53 + p.bob);
      ctx.rotate(p.rArm);
      ctx.fillStyle = jacket;
      ctx.strokeStyle = outline;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(-5.2, -1, 10.4, 8, 3);
      ctx.fill();
      ctx.stroke();
      if (!flash) {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
        ctx.shadowColor = '#38bdf8';
        ctx.shadowBlur = 10;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 23, 8.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.shadowBlur = 0;
      }
      ctx.restore();
    } else {
      this.drawLimb(ctx, 7, -53 + p.bob, p.rArm, 24, 9.5, jacket, outline, skin);
    }
  }

  /**
   * Ryomen Sukuna — spiky salmon-pink hair, black tattoo markings,
   * off-white sleeveless kimono top with black obi sash, dark hakama pants, crimson eyes.
   */
  private drawSukunaRig(ctx: CanvasRenderingContext2D, f: FighterState, flash: boolean, customRig?: string): void {
    const p = this.computePoseAngles(f);
    const isHeian = customRig === 'sukuna_heian';
    const isShirtless = customRig === 'sukuna_shirtless' || isHeian;
    const kimono = flash ? '#ffffff' : '#f2ede4';
    const hakama = flash ? '#ffffff' : isHeian ? '#efe1c6' : '#18181b';
    const skin = flash ? '#ffffff' : '#efd0b9';
    const outline = '#09090b';
    const hair = '#e58e83';

    const drawTattooArm = (sx: number, sy: number, rot: number, len = 25, thick = 9.6) => {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(rot);
      ctx.fillStyle = skin;
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-thick * 0.5, 0, thick, len, 4.5);
      ctx.fill();
      ctx.stroke();
      if (!flash) {
        ctx.fillStyle = '#09090b';
        ctx.fillRect(-thick * 0.5, len * 0.24, thick, 3.2);
        ctx.fillRect(-thick * 0.5, len * 0.56, thick, 3.2);
      }
      ctx.restore();
    };

    // Subtle combat aura during Rush!
    if (f.rush && !flash) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, -40, isHeian ? 34 : 28, 44, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Back leg
    this.drawLimb(ctx, -5, -27 + p.bob, p.lLeg, 26, isHeian ? 13 : 11.5, hakama, outline, isHeian ? skin : '#f2ede4');
    // Back upper arm + Heian extra lower back arm!
    drawTattooArm(-7, -54 + p.bob, p.lArm, 24, 9.5);
    if (isHeian) {
      drawTattooArm(-12, -43 + p.bob, p.lArm * 0.75 + 0.35, 23, 8.8);
    }

    // Torso — Heian/Shirtless bare tattooed chest OR classic white sleeveless kimono
    ctx.save();
    ctx.translate(0, -28 + p.bob);
    ctx.rotate(p.bodyLean);

    ctx.fillStyle = isShirtless ? skin : kimono;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(isHeian ? -15.5 : -13, isHeian ? -34 : -31, isHeian ? 31 : 26, isHeian ? 36 : 33, 5);
    ctx.fill();
    ctx.stroke();

    if (isShirtless && !flash) {
      // Iconic Sukuna chest, shoulder & collar cursed tattoos!
      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.ellipse(isHeian ? -11 : -9, -27, 4.2, 3.2, 0.3, 0, Math.PI * 2);
      ctx.ellipse(isHeian ? 11 : 9, -27, 4.2, 3.2, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-10, -23);
      ctx.lineTo(-4, -23);
      ctx.lineTo(-4, -14);
      ctx.lineTo(-9, -14);
      ctx.moveTo(10, -23);
      ctx.lineTo(4, -23);
      ctx.lineTo(4, -14);
      ctx.lineTo(9, -14);
      ctx.stroke();

      // Subtle abs lines
      ctx.strokeStyle = 'rgba(120, 72, 52, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, -21);
      ctx.lineTo(0, -7);
      ctx.stroke();

      // Heian iconic grinning STOMACH MOUTH!
      if (isHeian) {
        ctx.fillStyle = '#18181b';
        ctx.beginPath();
        ctx.ellipse(0, -10.5, 8, 3.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(-5.5, -11.8, 11, 2.2);
      }
    } else if (!isShirtless) {
      // Crossed dark kimono lapel trim
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-6, -30);
      ctx.lineTo(8, -10);
      ctx.stroke();
    }

    // Black obi sash belt
    ctx.fillStyle = '#09090b';
    ctx.fillRect(isHeian ? -16 : -13.5, -5, isHeian ? 32 : 27, 8);
    if (isHeian && !flash) {
      // Tattered cream-robe skirt over dark crimson under-trim
      ctx.fillStyle = hakama;
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-14, 3);
      ctx.lineTo(14, 3);
      ctx.lineTo(17, 25);
      ctx.lineTo(-17, 25);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#450a0a';
      ctx.fillRect(-15, 22, 30, 4);
    }

    // Head
    ctx.save();
    ctx.translate(1, isHeian ? -50 : -47);
    ctx.rotate(p.headTilt);

    ctx.fillStyle = skin;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Heian mutated bone/metal armor plate over right eye!
    if (isHeian && !flash) {
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-2, -10);
      ctx.lineTo(6, -11);
      ctx.lineTo(7, 3);
      ctx.lineTo(-2, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Glowing red lower/second Heian eye inside the mask!
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.ellipse(2.5, -3, 2.5, 1.5, 0, 0, Math.PI * 2);
      ctx.ellipse(2.5, 1.2, 2.0, 1.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sukuna black facial tattoo markings
    if (!flash) {
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(-2, -10);
      ctx.lineTo(0, -5);
      ctx.lineTo(4, -10);
      ctx.moveTo(-2, 0.5);
      ctx.lineTo(10, 0.5);
      ctx.moveTo(2, 6);
      ctx.lineTo(5, 9);
      ctx.stroke();
    }

    // Fierce crimson eye
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.ellipse(6, -1.5, 3, 1.8, -0.15, 0, Math.PI * 2);
    ctx.fill();

    // Fierce grin
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(2, 5.5);
    ctx.lineTo(9, 4.5);
    ctx.stroke();

    // Swept-back spiky salmon-pink hair
    ctx.fillStyle = hair;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-12, -2);
    ctx.lineTo(-18, -11);
    ctx.lineTo(-10, -13);
    ctx.lineTo(-14, -22);
    ctx.lineTo(-4, -16);
    ctx.lineTo(0, -25);
    ctx.lineTo(5, -16);
    ctx.lineTo(12, -20);
    ctx.lineTo(10, -9);
    ctx.lineTo(0, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore(); // head
    ctx.restore(); // torso

    // Front leg
    this.drawLimb(ctx, 5, -27 + p.bob, p.rLeg, 27, isHeian ? 13 : 12, hakama, outline, isHeian ? skin : '#f2ede4');
    // Heian black ankle bands!
    if (isHeian && !flash) {
      ctx.fillStyle = '#09090b';
      ctx.fillRect(-10, -4 + p.bob, 6, 3);
      ctx.fillRect(4, -3 + p.bob, 6, 3);
    }
    // Front upper arm + Heian extra lower front arm!
    drawTattooArm(isHeian ? 10 : 7, -53 + p.bob, p.rArm, 25, isHeian ? 10.2 : 9.6);
    if (isHeian) {
      drawTattooArm(14, -41 + p.bob, p.rArm * 0.72 + 0.42, 24, 9.2);
    }
  }

  /**
   * Yuji Itadori — spiky salmon-pink hair with dark undercut, dark uniform jacket
   * with iconic crimson red hoodie collar, bright red sneakers.
   */
  private drawYujiRig(ctx: CanvasRenderingContext2D, f: FighterState, flash: boolean): void {
    const p = this.computePoseAngles(f);
    const jacket = flash ? '#ffffff' : '#182235';
    const hoodie = flash ? '#ffffff' : '#dc2626';
    const pants = flash ? '#ffffff' : '#141a28';
    const shoe = flash ? '#ffffff' : '#ef4444';
    const skin = flash ? '#ffffff' : '#f2cfb6';
    const hair = '#e8958a';
    const outline = '#090b10';

    // Back leg + red sneaker
    this.drawLimb(ctx, -4, -27 + p.bob, p.lLeg, 26, 10, pants, outline, shoe);
    // Back arm
    this.drawLimb(ctx, -6, -54 + p.bob, p.lArm, 23, 9.5, jacket, outline, skin);

    ctx.save();
    ctx.translate(0, -28 + p.bob);
    ctx.rotate(p.bodyLean);

    // Jacket torso
    ctx.fillStyle = jacket;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(-12, -31, 24, 33, 5);
    ctx.fill();
    ctx.stroke();

    // Signature crimson hoodie collar bunched around neck
    ctx.fillStyle = hoodie;
    ctx.beginPath();
    ctx.roundRect(-12, -39, 24, 11, 5);
    ctx.fill();
    ctx.stroke();

    // Head
    ctx.save();
    ctx.translate(1, -47);
    ctx.rotate(p.headTilt);

    ctx.fillStyle = skin;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Warm amber eye
    ctx.fillStyle = '#92400e';
    ctx.beginPath();
    ctx.arc(6, -1.5, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Confident grin
    ctx.strokeStyle = '#7c5340';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(2, 5);
    ctx.quadraticCurveTo(6, 7.5, 9, 4.5);
    ctx.stroke();

    // Dark brown undercut fade
    ctx.fillStyle = '#291c18';
    ctx.beginPath();
    ctx.roundRect(-11.5, -5, 10, 8, 2);
    ctx.fill();

    // Short spiky salmon-pink hair
    ctx.fillStyle = hair;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-12, -4);
    ctx.lineTo(-16, -12);
    ctx.lineTo(-9, -13);
    ctx.lineTo(-11, -22);
    ctx.lineTo(-3, -16);
    ctx.lineTo(1, -24);
    ctx.lineTo(6, -16);
    ctx.lineTo(13, -19);
    ctx.lineTo(11, -10);
    ctx.lineTo(16, -6);
    ctx.lineTo(10, -4);
    ctx.lineTo(0, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();
    ctx.restore();

    // Front leg + red sneaker
    this.drawLimb(ctx, 5, -27 + p.bob, p.rLeg, 27, 10.5, pants, outline, shoe);
    // Front arm
    this.drawLimb(ctx, 7, -53 + p.bob, p.rArm, 24, 9.5, jacket, outline, skin);
  }

  /**
   * Megumi Fushiguro — sharp spiky navy-black sea-urchin hair,
   * clean fitted dark Jujutsu Tech uniform jacket (zero cape), calm dark-green eyes.
   */
  private drawMegumiRig(ctx: CanvasRenderingContext2D, f: FighterState, flash: boolean): void {
    const p = this.computePoseAngles(f);
    const jacket = flash ? '#ffffff' : '#111827';
    const jacketTrim = flash ? '#ffffff' : '#1f2937';
    const pants = flash ? '#ffffff' : '#0b101b';
    const boot = flash ? '#ffffff' : '#06080d';
    const skin = flash ? '#ffffff' : '#efd5c4';
    const hair = '#0f172a';
    const outline = '#04060a';

    // Back leg
    this.drawLimb(ctx, -4, -27 + p.bob, p.lLeg, 26, 9.5, pants, outline, boot);
    // Back arm
    this.drawLimb(ctx, -6, -54 + p.bob, p.lArm, 23, 9, jacket, outline, skin);

    ctx.save();
    ctx.translate(0, -28 + p.bob);
    ctx.rotate(p.bodyLean);

    // Fitted dark uniform jacket
    ctx.fillStyle = jacket;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(-11.5, -31, 23, 33, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = jacketTrim;
    ctx.fillRect(1, -29, 8, 29);

    // High collar with subtle gold button
    ctx.fillStyle = jacket;
    ctx.beginPath();
    ctx.moveTo(-8.5, -30);
    ctx.lineTo(-9.5, -39);
    ctx.lineTo(9.5, -39);
    ctx.lineTo(8.5, -30);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (!flash) {
      ctx.fillStyle = '#eab308';
      ctx.beginPath();
      ctx.arc(4, -34, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Head
    ctx.save();
    ctx.translate(1, -47);
    ctx.rotate(p.headTilt);

    ctx.fillStyle = skin;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 11.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Calm dark-green eye
    ctx.fillStyle = '#0f766e';
    ctx.beginPath();
    ctx.ellipse(5.5, -1, 2.6, 1.7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Stoic straight mouth
    ctx.strokeStyle = '#6b4f3e';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(3, 5.8);
    ctx.lineTo(8.5, 5.8);
    ctx.stroke();

    // Signature spiky dark navy sea-urchin hair jutting out in all directions
    ctx.fillStyle = hair;
    ctx.strokeStyle = '#2dd4bf';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-11, 0);
    ctx.lineTo(-22, -4);
    ctx.lineTo(-14, -9);
    ctx.lineTo(-21, -18);
    ctx.lineTo(-10, -15);
    ctx.lineTo(-11, -27);
    ctx.lineTo(-3, -18);
    ctx.lineTo(3, -29);
    ctx.lineTo(7, -18);
    ctx.lineTo(17, -25);
    ctx.lineTo(12, -13);
    ctx.lineTo(22, -11);
    ctx.lineTo(12, -5);
    ctx.lineTo(0, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();
    ctx.restore();

    // Front leg
    this.drawLimb(ctx, 5, -27 + p.bob, p.rLeg, 27, 10, pants, outline, boot);
    // Front arm
    this.drawLimb(ctx, 7, -53 + p.bob, p.rArm, 24, 9, jacket, outline, skin);
  }

  /**
   * Nobara Kugisaki — auburn chin-length bob hair, fitted dark Jujutsu Tech uniform
   * with pleated skirt & gold button, wielding her steel carpenter hammer with rose-pink cursed glint.
   */
  private drawNobaraRig(ctx: CanvasRenderingContext2D, f: FighterState, flash: boolean): void {
    const p = this.computePoseAngles(f);
    const jacket = flash ? '#ffffff' : '#131722';
    const jacketTrim = flash ? '#ffffff' : '#252b3b';
    const skirt = flash ? '#ffffff' : '#0f131c';
    const stocking = flash ? '#ffffff' : '#1c202c';
    const boot = flash ? '#ffffff' : '#3a221c';
    const skin = flash ? '#ffffff' : '#f2d8c7';
    const hair = '#8f4722';
    const hairHighlight = '#b86234';
    const outline = '#05060a';

    // Back leg
    this.drawLimb(ctx, -4, -27 + p.bob, p.lLeg, 26, 8.8, stocking, outline, boot);
    // Back arm
    this.drawLimb(ctx, -6, -53 + p.bob, p.lArm, 22, 8.4, jacket, outline, skin);

    ctx.save();
    ctx.translate(0, -28 + p.bob);
    ctx.rotate(p.bodyLean);

    // Pleated skirt silhouette
    ctx.fillStyle = skirt;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-11, -3);
    ctx.lineTo(11, -3);
    ctx.lineTo(15, 11);
    ctx.lineTo(-15, 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Fitted dark uniform jacket
    ctx.fillStyle = jacket;
    ctx.beginPath();
    ctx.roundRect(-10.5, -31, 21, 30, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = jacketTrim;
    ctx.fillRect(1, -29, 7, 26);

    // High collar + subtle rose-gold button
    ctx.fillStyle = jacket;
    ctx.beginPath();
    ctx.moveTo(-8, -30);
    ctx.lineTo(-8.5, -38);
    ctx.lineTo(8.5, -38);
    ctx.lineTo(8, -30);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (!flash) {
      ctx.fillStyle = '#eab308';
      ctx.beginPath();
      ctx.arc(3.5, -33.5, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Head
    ctx.save();
    ctx.translate(1, -46);
    ctx.rotate(p.headTilt);

    // Back bob hair
    ctx.fillStyle = hair;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(-2.5, 1, 13.5, 14, -0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Face
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(0, 0, 11.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Confident amber-brown eye
    ctx.fillStyle = '#92400e';
    ctx.beginPath();
    ctx.ellipse(5.5, -1, 2.7, 1.9, -0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(6.2, -1.6, 0.8, 0, Math.PI * 2);
    ctx.fill();

    // Smirk
    ctx.strokeStyle = '#6b3e2e';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(3, 5.2);
    ctx.quadraticCurveTo(6.2, 6.2, 8.8, 4.4);
    ctx.stroke();

    // Auburn chin-length bob bangs + side lock
    ctx.fillStyle = hair;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-12.5, 3);
    ctx.quadraticCurveTo(-13.5, -12.5, 1, -13.5);
    ctx.quadraticCurveTo(13, -12, 12.2, -1.5);
    ctx.lineTo(8.5, -5.5);
    ctx.lineTo(6.2, -1.8);
    ctx.lineTo(2.5, -6.5);
    ctx.lineTo(-2.5, -2.5);
    ctx.lineTo(-6.2, -6.2);
    ctx.lineTo(-8, 10.5);
    ctx.lineTo(-13.5, 9.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Warm hair highlight arc
    ctx.strokeStyle = hairHighlight;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -3, 8.2, -Math.PI * 0.82, -Math.PI * 0.35);
    ctx.stroke();

    ctx.restore();
    ctx.restore();

    // Front leg
    this.drawLimb(ctx, 5, -27 + p.bob, p.rLeg, 27, 9, stocking, outline, boot);

    // Front arm holding carpenter hammer with rose-pink cursed glint!
    ctx.save();
    ctx.translate(7, -52 + p.bob);
    ctx.rotate(p.rArm);
    ctx.fillStyle = jacket;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-4.2, -2, 8.4, 22, 4);
    ctx.fill();
    ctx.stroke();

    // Hand
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(0, 22, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Steel carpenter hammer
    ctx.translate(1, 22);
    ctx.rotate(-0.45);
    ctx.fillStyle = '#92400e';
    ctx.fillRect(-2, -18, 4, 24);
    ctx.strokeRect(-2, -18, 4, 24);
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-9, -24, 19, 7.5, 1.5);
    ctx.fill();
    ctx.stroke();
    // Subtle rose-pink cursed aura glint on hammer head
    ctx.fillStyle = '#f472b6';
    ctx.globalAlpha = 0.6 + Math.sin(this.time * 10) * 0.25;
    ctx.beginPath();
    ctx.arc(9.5, -20.2, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /**
   * Anime-inspired Cursed Spirits for Wave Mode:
   * - flyhead: winged violet-black hovering swarm spirit
   * - crawler: agile four-legged toxic-teal ground curse
   * - spitter: floating amber-eyed cyclops orb caster
   * - brute: heavy hulking obsidian curse with crimson chest core
   * - boss: colossal Special-Grade crowned curse (every 10 waves!)
   */
  private drawCurseRig(ctx: CanvasRenderingContext2D, f: FighterState, flash: boolean): void {
    const kind = f.curseKind ?? 'flyhead';
    const bob = Math.sin(this.time * 7 + f.id) * 4;
    const style = f.curseStyle ?? (f.id % 4);
    const scale = f.curseScale ?? 1;
    const bodyCol = flash
      ? '#ffffff'
      : f.curseBodyColor ??
        (kind === 'boss'
          ? '#120816'
          : kind === 'brute'
          ? '#18181f'
          : kind === 'crawler'
          ? '#0d261d'
          : kind === 'spitter'
          ? '#1e1033'
          : '#1a1129');
    const rimCol = flash
      ? '#ffffff'
      : f.curseRimColor ??
        (kind === 'boss'
          ? '#ef4444'
          : kind === 'brute'
          ? '#f97316'
          : kind === 'crawler'
          ? '#22c55e'
          : kind === 'spitter'
          ? '#f59e0b'
          : '#a855f7');
    const eyeCol = flash ? '#ffffff' : f.curseEyeColor ?? '#fde047';

    ctx.save();
    ctx.scale(scale, scale);
    if (kind === 'flyhead') {
      const flap = Math.sin(this.time * 22 + f.id) * 14;
      ctx.translate(0, -24 + bob);
      // Fluttering cursed wings (tinted to match randomized palette!)
      ctx.fillStyle = bodyCol;
      ctx.strokeStyle = rimCol;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(-10, -8, 16, 6 + Math.abs(flap) * 0.25, -0.5 + flap * 0.03, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(4, -10, 14, 5 + Math.abs(flap) * 0.2, 0.35 - flap * 0.03, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Bulbous cursed skull
      ctx.fillStyle = bodyCol;
      ctx.strokeStyle = rimCol;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 15, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Randomized grinning maw, horns/crest & glowing eyes
      if (!flash && style >= 2) {
        ctx.fillStyle = rimCol;
        ctx.beginPath();
        ctx.moveTo(-8, -11);
        ctx.lineTo(-14, -22);
        ctx.lineTo(-2, -12);
        ctx.fill();
      }
      ctx.fillStyle = rimCol;
      ctx.beginPath();
      ctx.arc(6, -3, style % 2 === 0 ? 4 : 3, 0, Math.PI * 2);
      if (style === 1 || style === 3) {
        ctx.arc(1, -6, 2.3, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.fillStyle = eyeCol;
      ctx.beginPath();
      ctx.arc(7, -3, 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f3e8ff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, 6);
      ctx.lineTo(12, style % 2 === 0 ? 4 : 8);
      ctx.stroke();
    } else if (kind === 'crawler') {
      ctx.translate(0, -20 + Math.abs(Math.sin(this.time * 12 + f.id)) * -3);
      // Back & front scuttling legs
      ctx.strokeStyle = bodyCol;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-14, 4);
      ctx.lineTo(-22, 18);
      ctx.moveTo(12, 4);
      ctx.lineTo(22, 18);
      ctx.stroke();

      ctx.fillStyle = bodyCol;
      ctx.strokeStyle = rimCol;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 22, 15, 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Randomized dorsal spikes/horns
      ctx.fillStyle = rimCol;
      const spikeCount = style === 0 ? 2 : style === 3 ? 4 : 3;
      for (let i = 0; i < spikeCount; i++) {
        const sx = -12 + (i / Math.max(1, spikeCount - 1)) * 24;
        ctx.beginPath();
        ctx.moveTo(sx - 4, -12);
        ctx.lineTo(sx + 1, style % 2 === 0 ? -26 : -21);
        ctx.lineTo(sx + 5, -12);
        ctx.closePath();
        ctx.fill();
      }
      // Feral glowing eyes matching curse palette
      ctx.fillStyle = eyeCol;
      ctx.beginPath();
      ctx.arc(10, -4, 3.2, 0, Math.PI * 2);
      ctx.arc(16, -1, 2.4, 0, Math.PI * 2);
      if (style >= 2) ctx.arc(4, -7, 2.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'spitter') {
      ctx.translate(0, -28 + bob);
      // Floating dark mantle tentacles
      ctx.fillStyle = bodyCol;
      ctx.strokeStyle = rimCol;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -4, 19, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-14, 6);
      ctx.quadraticCurveTo(-18, 22, -6, 26);
      ctx.lineTo(6, 24);
      ctx.quadraticCurveTo(16, 18, 12, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Giant glowing randomized eye(s)!
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      if (style % 2 === 0) {
        ctx.arc(6, -5, 8.5, 0, Math.PI * 2);
      } else {
        ctx.arc(2, -7, 5, 0, Math.PI * 2);
        ctx.arc(11, -3, 4.5, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.fillStyle = eyeCol;
      ctx.beginPath();
      if (style % 2 === 0) {
        ctx.arc(8, -5, 4.2, 0, Math.PI * 2);
      } else {
        ctx.arc(3, -7, 2.4, 0, Math.PI * 2);
        ctx.arc(12, -3, 2.1, 0, Math.PI * 2);
      }
      ctx.fill();
    } else if (kind === 'brute') {
      ctx.translate(0, -44);
      // Hulking heavy armored torso
      ctx.fillStyle = bodyCol;
      ctx.strokeStyle = rimCol;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-26, -34, 52, 58, 12);
      ctx.fill();
      ctx.stroke();
      // Heavy pillar legs
      ctx.fillRect(-20, 22, 16, 22);
      ctx.strokeRect(-20, 22, 16, 22);
      ctx.fillRect(4, 22, 16, 22);
      ctx.strokeRect(4, 22, 16, 22);
      // Glowing cursed core
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(4, -6, 9 + Math.sin(this.time * 8) * 1.5, 0, Math.PI * 2);
      ctx.fill();
      // Horned brow
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(-6, -32);
      ctx.lineTo(-14, -50);
      ctx.lineTo(2, -32);
      ctx.moveTo(10, -32);
      ctx.lineTo(22, -52);
      ctx.lineTo(18, -32);
      ctx.fill();
      // Burning eyes
      ctx.fillStyle = '#fde047';
      ctx.fillRect(8, -24, 9, 4);
    } else {
      // SPECIAL-GRADE BOSS (Every 10th Wave!)
      const auraPulse = 1 + Math.sin(this.time * 8) * 0.08;
      ctx.translate(0, -62);
      // Rotating crimson-gold cursed halo ring behind boss
      ctx.save();
      ctx.rotate(this.time * 1.8);
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.55)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, -18, 56 * auraPulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.6)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([14, 10]);
      ctx.beginPath();
      ctx.arc(0, -18, 64 * auraPulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Massive muscular dark sovereign body
      ctx.fillStyle = bodyCol;
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(-36, -42, 72, 76, 16);
      ctx.fill();
      ctx.stroke();
      // Claws / floating shadow arms
      ctx.fillStyle = '#230b29';
      ctx.beginPath();
      ctx.ellipse(-44, -10 + bob, 14, 24, -0.3, 0, Math.PI * 2);
      ctx.ellipse(46, -10 - bob, 14, 24, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Legs
      ctx.fillStyle = bodyCol;
      ctx.fillRect(-26, 32, 20, 30);
      ctx.strokeRect(-26, 32, 20, 30);
      ctx.fillRect(6, 32, 20, 30);
      ctx.strokeRect(6, 32, 20, 30);
      // Glowing Sovereign core
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(0, -6, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, -6, 7.5, 0, Math.PI * 2);
      ctx.fill();
      // Crowned pale skull head + twin soaring horns
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#0f0714';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(2, -48, 20, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(-12, -60);
      ctx.lineTo(-28, -94);
      ctx.lineTo(-2, -64);
      ctx.moveTo(14, -60);
      ctx.lineTo(32, -96);
      ctx.lineTo(22, -60);
      ctx.fill();
      ctx.stroke();
      // Four burning crimson eyes
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(8, -51, 3.8, 0, Math.PI * 2);
      ctx.arc(16, -48, 2.8, 0, Math.PI * 2);
      ctx.arc(8, -42, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /**
   * Mahito — upgraded anime-accurate rig matching the top 5 fighters' quality,
   * using computePoseAngles + drawLimb, flowing blue-grey asymmetric hair,
   * stitched pale skin, draped dark patchwork coat, AND morph visuals for:
   * - uspecial: giant spiky stitched balloon-ball launch
   * - dspecial: twin oversized green & purple transfigured mallets slam
   * - sspecial: dual-hand soul bullet barrage stance
   */
  private drawMahitoRig(ctx: CanvasRenderingContext2D, f: FighterState, flash: boolean): void {
    const t = this.time;

    // UP SPECIAL: Inflated spiky stitched balloon-ball launching upward!
    if (f.activeMove === 'uspecial') {
      const inflate = Math.min(1, f.moveTimer / 0.12);
      const wobble = 1 + Math.sin(t * 34) * 0.08;
      const r = (24 + inflate * 14) * wobble;
      ctx.save();
      ctx.translate(0, -40);
      ctx.rotate(t * 4.5);

      // Balloon aura glow
      const glow = ctx.createRadialGradient(0, 0, r * 0.35, 0, 0, r * 1.55);
      glow.addColorStop(0, 'rgba(103, 232, 249, 0.5)');
      glow.addColorStop(1, 'rgba(14, 116, 144, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.55, 0, Math.PI * 2);
      ctx.fill();

      // Radial jagged spikes around the balloon
      const spikes = 12;
      ctx.fillStyle = flash ? '#ffffff' : '#bae6fd';
      ctx.strokeStyle = '#090b10';
      ctx.lineWidth = 2.4;
      for (let i = 0; i < spikes; i++) {
        const a = (i / spikes) * Math.PI * 2;
        const inner = r * 0.85;
        const outer = r + (i % 2 === 0 ? 17 : 12);
        ctx.beginPath();
        ctx.moveTo(Math.cos(a - 0.18) * inner, Math.sin(a - 0.18) * inner);
        ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
        ctx.lineTo(Math.cos(a + 0.18) * inner, Math.sin(a + 0.18) * inner);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Glossy stitched balloon sphere body
      const bodyGrad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
      bodyGrad.addColorStop(0, flash ? '#ffffff' : '#e0f2fe');
      bodyGrad.addColorStop(0.55, flash ? '#ffffff' : '#7dd3fc');
      bodyGrad.addColorStop(1, flash ? '#ffffff' : '#1e3a5f');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Signature black stitch seams across the balloon
      if (!flash) {
        ctx.strokeStyle = '#090b10';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.62, -0.7, 0.9);
        ctx.moveTo(-r * 0.72, -r * 0.18);
        ctx.quadraticCurveTo(0, r * 0.25, r * 0.72, -r * 0.15);
        ctx.stroke();
        // Little white balloon sheen highlight
        ctx.fillStyle = 'rgba(255,255,255,0.68)';
        ctx.beginPath();
        ctx.ellipse(-r * 0.32, -r * 0.34, r * 0.22, r * 0.12, -0.6, 0, Math.PI * 2);
        ctx.fill();
        // Sneering eye peeking through
        ctx.fillStyle = '#090b10';
        ctx.beginPath();
        ctx.arc(r * 0.24, -r * 0.16, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(r * 0.25, -r * 0.16, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    const p = this.computePoseAngles(f);
    const coat = flash ? '#ffffff' : '#152238';
    const coatDark = flash ? '#ffffff' : '#0b1220';
    const scarf = flash ? '#ffffff' : '#334155';
    const pants = flash ? '#ffffff' : '#111827';
    const boot = flash ? '#ffffff' : '#06080d';
    const skin = flash ? '#ffffff' : '#dce6f2';
    const hairBase = flash ? '#ffffff' : '#8aa2bd';
    const hairShade = flash ? '#ffffff' : '#586e88';
    const outline = '#090b10';
    const shooting = f.activeMove === 'sspecial';
    const slamming = f.activeMove === 'dspecial';

    // Flowing long periwinkle-grey back hair behind torso
    ctx.save();
    ctx.translate(0, -56 + p.bob);
    const hairWave = Math.sin(t * 7 - Math.abs(f.vx) * 0.01) * 4;
    ctx.fillStyle = hairShade;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-6, -20);
    ctx.quadraticCurveTo(-24, -6 + hairWave * 0.4, -22 + hairWave, 20);
    ctx.lineTo(-14 + hairWave * 0.7, 13);
    ctx.lineTo(-15 + hairWave * 0.8, 28);
    ctx.lineTo(-5 + hairWave * 0.4, 15);
    ctx.lineTo(-2, -16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Back leg + dark boot
    this.drawLimb(ctx, -4, -27 + p.bob, p.lLeg, 26, 9.8, pants, outline, boot);
    // Back arm (extended forward when shooting bullets or swinging green mallet)
    const backArmRot = shooting ? -1.42 : slamming ? -0.45 + Math.sin(Math.min(1, f.moveTimer / 0.34) * Math.PI) * 1.9 : p.lArm;
    this.drawLimb(ctx, -6, -54 + p.bob, backArmRot, 24, 9.2, coat, outline, skin);

    ctx.save();
    ctx.translate(0, -28 + p.bob);
    ctx.rotate(p.bodyLean);

    // Draped billowing patchwork coat hem behind thighs
    ctx.fillStyle = coatDark;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-13, -10);
    ctx.lineTo(-17, 12);
    ctx.lineTo(-4, 7);
    ctx.lineTo(6, 13);
    ctx.lineTo(14, 9);
    ctx.lineTo(12, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Fitted dark blue-black patchwork coat torso
    ctx.fillStyle = coat;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(-12, -31, 24, 34, 5);
    ctx.fill();
    ctx.stroke();

    // Coat patchwork seams & stitched trim
    if (!flash) {
      ctx.strokeStyle = '#38bdf8';
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-11, -18);
      ctx.lineTo(11, -14);
      ctx.moveTo(0, -30);
      ctx.lineTo(-2, 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      // Dark cross-stitch dashes on coat
      ctx.strokeStyle = outline;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-5, -20);
      ctx.lineTo(-4, -14);
      ctx.moveTo(5, -18);
      ctx.lineTo(6, -12);
      ctx.stroke();
    }

    // Draped high slate-grey scarf collar
    ctx.fillStyle = scarf;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-13, -38, 26, 10, 5);
    ctx.fill();
    ctx.stroke();

    // Head (crisp anime proportions matching Yuji/Gojo/Megumi!)
    ctx.save();
    ctx.translate(1, -47);
    ctx.rotate(p.headTilt);

    // Pale-blue stitched neck
    ctx.fillStyle = skin;
    ctx.fillRect(-4, 6, 8, 6);

    // Face circle
    ctx.fillStyle = skin;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (!flash) {
      // Iconic cross-face & nose stitches
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-8, 1.5);
      ctx.lineTo(11.2, 3.8);
      ctx.moveTo(2.5, -11.5);
      ctx.lineTo(0.8, 11);
      // Tiny stitch ticks
      ctx.moveTo(6.5, 1.5);
      ctx.lineTo(6, 5.2);
      ctx.moveTo(-3.5, 0.5);
      ctx.lineTo(-3.8, 4.0);
      ctx.moveTo(0, -6.5);
      ctx.lineTo(3.4, -6.1);
      ctx.stroke();

      // Mischievous glowing grey-blue eye & smirk
      ctx.fillStyle = '#0ea5e9';
      ctx.beginPath();
      ctx.arc(5.8, -1.8, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#090b10';
      ctx.beginPath();
      ctx.arc(6.3, -1.8, 1.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(2.5, 6.2);
      ctx.quadraticCurveTo(6.5, 8.2, 9.5, 5.5);
      ctx.stroke();
    }

    // Layered asymmetric periwinkle-grey anime bangs & crown
    ctx.fillStyle = hairBase;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-12.5, -2);
    ctx.quadraticCurveTo(-13, -15, -2, -16);
    ctx.quadraticCurveTo(10, -16, 13.5, -5);
    ctx.lineTo(10.5, -3);
    ctx.lineTo(7, -9);
    ctx.lineTo(3.5, -2.5);
    ctx.lineTo(0, -9.5);
    ctx.lineTo(-4.5, -1);
    ctx.lineTo(-8, -8);
    ctx.lineTo(-10.5, 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Soft hair sheen strand
    if (!flash) {
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-5, -12.5);
      ctx.quadraticCurveTo(1, -14.2, 7.5, -11.5);
      ctx.stroke();
    }

    ctx.restore();
    ctx.restore();

    // Front leg + dark boot
    this.drawLimb(ctx, 5, -27 + p.bob, p.rLeg, 27, 10.2, pants, outline, boot);
    // Front arm
    const frontArmRot = shooting ? -1.58 : slamming ? -0.65 + Math.sin(Math.min(1, f.moveTimer / 0.34) * Math.PI) * 2.1 : p.rArm;
    this.drawLimb(ctx, 7, -53 + p.bob, frontArmRot, 24, 9.6, coat, outline, skin);

    // Subtle cyan Idle Transfiguration glow on shooting hands during Forward Special!
    if (shooting) {
      ctx.save();
      ctx.fillStyle = '#67e8f9';
      ctx.shadowColor = '#22d3ee';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(34, -44 + p.bob, 7 + Math.sin(t * 40) * 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // DOWN SPECIAL: Twin Giant Green & Purple Transfigured Mallets slamming downward!
    if (slamming) {
      const prog = Math.min(1, f.moveTimer / 0.34);
      const swing = -1.6 + prog * 2.75; // windup overhead -> crash straight down!
      const drawMallet = (ox: number, oy: number, rot: number, headColor: string, rimColor: string) => {
        ctx.save();
        ctx.translate(ox, oy);
        ctx.rotate(rot);
        // Stitched flesh-like handle
        ctx.fillStyle = '#cbd5e1';
        ctx.strokeStyle = outline;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.roundRect(-4.5, -56, 9, 58, 4);
        ctx.fill();
        ctx.stroke();
        // Oversized transfigured mallet head
        ctx.fillStyle = headColor;
        ctx.strokeStyle = rimColor;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(-24, -84, 48, 30, 8);
        ctx.fill();
        ctx.stroke();
        // Black outline + stitch marks across mallet face
        ctx.strokeStyle = outline;
        ctx.lineWidth = 2;
        ctx.strokeRect(-24, -84, 48, 30);
        ctx.beginPath();
        ctx.moveTo(-10, -82);
        ctx.lineTo(-10, -56);
        ctx.moveTo(10, -82);
        ctx.lineTo(10, -56);
        ctx.stroke();
        ctx.restore();
      };
      // Green mallet (left/back hand) & Purple mallet (right/front hand)
      drawMallet(-6, -42 + p.bob, swing - 0.35, '#22c55e', '#86efac');
      drawMallet(16, -42 + p.bob, swing + 0.12, '#a855f7', '#e9d5ff');
    }
  }

  /**
   * Jogo — upgraded anime-accurate rig matching the top 5 fighters & Mahito!
   * Crisp computePoseAngles + drawLimb articulation, detailed Mount Fuji volcano head
   * with blazing lava crater & smoke plumes, single intense cyclops golden eye,
   * khaki monk haori cloak over charcoal tunic, bright orange sash, and flaming fists.
   */
  private drawJogoRig(ctx: CanvasRenderingContext2D, f: FighterState, flash: boolean): void {
    const t = this.time;
    const p = this.computePoseAngles(f);
    const cloak = flash ? '#ffffff' : '#a89f8d';
    const cloakDark = flash ? '#ffffff' : '#6f6759';
    const tunic = flash ? '#ffffff' : '#1c1917';
    const sash = flash ? '#ffffff' : '#ea580c';
    const pants = flash ? '#ffffff' : '#18181b';
    const sandal = flash ? '#ffffff' : '#292524';
    const rock = flash ? '#ffffff' : '#44403c';
    const rockDark = flash ? '#ffffff' : '#292524';
    const outline = '#090b10';
    const attacking = f.activeMove !== null;

    // Back leg + sandal
    this.drawLimb(ctx, -4.5, -26 + p.bob, p.lLeg, 25, 10, pants, outline, sandal);
    // Back arm (extended flaming palm during Fire Burst / Ember Insects)
    const backArmRot = f.activeMove === 'nspecial' ? -1.48 : f.activeMove === 'dspecial' ? -0.35 : p.lArm;
    this.drawLimb(ctx, -6, -52 + p.bob, backArmRot, 22, 9.5, tunic, outline, rock);

    ctx.save();
    ctx.translate(0, -27 + p.bob);
    ctx.rotate(p.bodyLean);

    // Draped monk haori cloak hem behind thighs
    ctx.fillStyle = cloakDark;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-14, -10);
    ctx.lineTo(-19, 13);
    ctx.lineTo(-5, 8);
    ctx.lineTo(5, 13);
    ctx.lineTo(15, 9);
    ctx.lineTo(13, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner dark charcoal monk tunic torso
    ctx.fillStyle = tunic;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(-12.5, -30, 25, 32, 5);
    ctx.fill();
    ctx.stroke();

    // Draped khaki/tan haori jacket panels over shoulders
    ctx.fillStyle = cloak;
    ctx.beginPath();
    ctx.roundRect(-14.5, -31, 12, 26, 4);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(4.5, -31, 10, 26, 4);
    ctx.fill();
    ctx.stroke();

    // High volcanic amber sash / scarf around waist & neck
    ctx.fillStyle = sash;
    ctx.beginPath();
    ctx.roundRect(-13.5, -6, 27, 6.5, 3);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-13.5, -35, 27, 8, 4);
    ctx.fill();
    ctx.stroke();

    // Head — detailed anime Mount Fuji Volcano Head!
    ctx.save();
    ctx.translate(1, -46);
    ctx.rotate(p.headTilt);

    // Subtle rising smoke wisps from crater
    if (!flash) {
      const smokeRise = (t * 28) % 24;
      ctx.fillStyle = 'rgba(41, 37, 36, 0.45)';
      ctx.beginPath();
      ctx.arc(-3 + Math.sin(t * 5) * 4, -26 - smokeRise, 6 + smokeRise * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Blazing crater fire plume erupting out top of head
    const flick = Math.sin(t * 24) * 3.5;
    if (!flash) {
      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.moveTo(-8, -19);
      ctx.quadraticCurveTo(-5, -37 - flick, 0, -28);
      ctx.quadraticCurveTo(6, -40 + flick, 8, -19);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(-4.5, -19);
      ctx.quadraticCurveTo(0, -32 - flick * 0.6, 4.5, -19);
      ctx.closePath();
      ctx.fill();
    }

    // Sculpted volcanic stone cranium (wider jaw, tapering into crater!)
    const headGrad = ctx.createLinearGradient(-12, -20, 12, 12);
    headGrad.addColorStop(0, rock);
    headGrad.addColorStop(1, rockDark);
    ctx.fillStyle = flash ? '#ffffff' : headGrad;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-14.5, 9);
    ctx.quadraticCurveTo(-15, -4, -9.5, -19);
    ctx.lineTo(9.5, -19);
    ctx.quadraticCurveTo(15, -4, 14.5, 9);
    ctx.quadraticCurveTo(0, 14, -14.5, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing molten crater rim
    if (!flash) {
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#ea580c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, -19, 8.5, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Charcoal side ear-vent plug
      ctx.fillStyle = '#090b10';
      ctx.beginPath();
      ctx.arc(-8.5, 0, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.arc(-8.5, 0, 1.4, 0, Math.PI * 2);
      ctx.fill();

      // Intense cyclops golden eye inside dark socket
      ctx.fillStyle = '#090b10';
      ctx.beginPath();
      ctx.ellipse(5, -3.5, 7.6, 5.8, -0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(6.2, -3.5, 3.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#090b10';
      ctx.beginPath();
      ctx.arc(7.3, -3.5, 1.7, 0, Math.PI * 2);
      ctx.fill();
      // Wicked jagged grin
      ctx.fillStyle = '#090b10';
      ctx.beginPath();
      ctx.roundRect(-2, 5, 13.5, 4.2, 2);
      ctx.fill();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, 7.1);
      ctx.lineTo(10, 7.1);
      ctx.stroke();
    }

    ctx.restore();
    ctx.restore();

    // Front leg + sandal
    this.drawLimb(ctx, 5, -26 + p.bob, p.rLeg, 26, 10.4, pants, outline, sandal);
    // Front arm
    const frontArmRot =
      f.activeMove === 'nspecial'
        ? -1.55
        : f.activeMove === 'sspecial'
        ? -1.1
        : f.activeMove === 'dspecial'
        ? -0.25
        : p.rArm;
    this.drawLimb(ctx, 7, -51 + p.bob, frontArmRot, 23, 9.8, tunic, outline, rock);

    // Molten glowing lava hand overlay while attacking!
    if (attacking) {
      ctx.save();
      const fx = f.activeMove === 'nspecial' ? 30 : 20;
      const fy = f.activeMove === 'nspecial' ? -44 + p.bob : -38 + p.bob;
      ctx.fillStyle = '#fb923c';
      ctx.shadowColor = '#f97316';
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(fx, fy, 9 + Math.sin(t * 32) * 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(fx, fy, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawHanamiRig(ctx: CanvasRenderingContext2D, f: FighterState, flash: boolean): void {
    const p = this.computePoseAngles(f);
    const body = flash ? '#ffffff' : '#e2e8f0';
    const bodyShade = flash ? '#ffffff' : '#cbd5e1';
    const pants = flash ? '#ffffff' : '#14532d';
    const sash = flash ? '#ffffff' : '#166534';
    const bark = flash ? '#ffffff' : '#4a3220';
    const barkDark = '#291a10';
    const cloth = flash ? '#ffffff' : '#1e1b24';
    const outline = '#0f172a';

    // Back leg
    this.drawLimb(ctx, -5, -27 + p.bob, p.lLeg, 26, 12.5, pants, outline, '#3f2e21');
    // Back arm (with wrapped dark cursed cloth covering the flower arm!)
    this.drawLimb(ctx, -9, -56 + p.bob, p.lArm, 26, 10.5, cloth, outline, '#4a3220');

    // Broad muscular alabaster torso + bark ribs + waist sash!
    ctx.save();
    ctx.translate(0, -28 + p.bob);
    ctx.rotate(p.bodyLean);

    ctx.fillStyle = body;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-16, -34);
    ctx.lineTo(16, -34);
    ctx.lineTo(12, 2);
    ctx.lineTo(-12, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (!flash) {
      // Muscle contour shading + gnarled wooden rib plate
      ctx.fillStyle = bodyShade;
      ctx.fillRect(2, -32, 9, 28);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-10, -24);
      ctx.quadraticCurveTo(0, -20, 10, -24);
      ctx.moveTo(-7, -14);
      ctx.lineTo(7, -14);
      ctx.stroke();
    }

    // Forest-green sash belt
    ctx.fillStyle = sash;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    ctx.fillRect(-13, -5, 26, 8);
    ctx.strokeRect(-13, -5, 26, 8);

    // Shoulder Cursed Flower Bud (glows bright golden-yellow during Solar Beam!)
    ctx.save();
    ctx.translate(-12, -35);
    const beamCharging = f.activeMove === 'final';
    ctx.fillStyle = flash ? '#ffffff' : beamCharging ? '#fef08a' : '#facc15';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    if (beamCharging) {
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = 18;
    }
    ctx.beginPath();
    ctx.arc(0, 0, beamCharging ? 10.5 : 8.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.arc(-4, 5, 4.5, 0, Math.PI * 2);
    ctx.arc(4, 5, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Sculpted pale head with dark jaw & dramatic wooden eye-branch horns!
    ctx.save();
    ctx.translate(1, -50);
    ctx.rotate(p.headTilt);

    ctx.fillStyle = body;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 13, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Dark lower-face grim markings
    if (!flash) {
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-4, 7.5);
      ctx.lineTo(11, 6.5);
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(5, -1, 3.2, 0, Math.PI * 2);
      ctx.arc(-3, -1.5, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Iconic gnarled wooden tree-branch horns erupting straight out of eye sockets!
    ctx.strokeStyle = barkDark;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(4, -2);
    ctx.lineTo(15, -14);
    ctx.lineTo(22, -23);
    ctx.moveTo(-4, -2);
    ctx.lineTo(-13, -15);
    ctx.lineTo(-17, -25);
    ctx.stroke();

    ctx.strokeStyle = bark;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(4, -2);
    ctx.lineTo(15, -14);
    ctx.lineTo(22, -23);
    ctx.moveTo(14, -12);
    ctx.lineTo(21, -8);
    ctx.moveTo(-4, -2);
    ctx.lineTo(-13, -15);
    ctx.lineTo(-17, -25);
    ctx.moveTo(-11, -12);
    ctx.lineTo(-4, -22);
    ctx.stroke();

    ctx.restore(); // head
    ctx.restore(); // torso

    // Front leg
    this.drawLimb(ctx, 5, -27 + p.bob, p.rLeg, 27, 13, pants, outline, '#3f2e21');
    // Front muscular arm wrapped with thorny emerald vines!
    this.drawLimb(ctx, 9, -55 + p.bob, p.rArm, 26, 11, body, outline, '#4a3220');
    if (!flash) {
      ctx.save();
      ctx.translate(9, -55 + p.bob);
      ctx.rotate(p.rArm);
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-5, 6);
      ctx.lineTo(5, 11);
      ctx.lineTo(-5, 17);
      ctx.lineTo(5, 22);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawDagonRig(ctx: CanvasRenderingContext2D, f: FighterState, whiteFlash: boolean): void {
    const p = this.computePoseAngles(f);
    const t = this.time;
    const flash = whiteFlash;
    const skin = flash ? '#ffffff' : '#c82834';
    const skinDark = flash ? '#ffffff' : '#8f1d28';
    const skinLight = flash ? '#ffffff' : '#e65b61';
    const wrap = flash ? '#ffffff' : '#0c3c5c';
    const wrapTrim = flash ? '#ffffff' : '#38bdf8';
    const outline = flash ? '#e2e8f0' : '#082136';
    const attacking = f.activeMove !== null;

    // Back leg
    this.drawLimb(ctx, -5, -27 + p.bob, p.lLeg, 26, 12.2, skinDark, outline, skinDark);

    // Back arm
    const backArmRot = attacking ? p.lArm - 0.5 : p.lArm;
    this.drawLimb(ctx, -9, -54 + p.bob, backArmRot, 24, 11.4, skinDark, outline, skinDark);

    // Upper body group leaning with pose
    ctx.save();
    ctx.translate(0, -28 + p.bob);
    ctx.rotate(p.bodyLean);

    // Flowing dark navy tattered waist hakama / sea-kelp wrap behind hips
    const sway = Math.sin(t * 7 + f.id) * 2.5;
    ctx.fillStyle = wrap;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-16, -2);
    ctx.lineTo(16, -2);
    ctx.lineTo(19 + sway * 0.4, 17);
    ctx.lineTo(8, 12);
    ctx.lineTo(0, 19);
    ctx.lineTo(-9, 13);
    ctx.lineTo(-18 + sway * 0.4, 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sea-foam accent hem on waist wrap
    if (!flash) {
      ctx.strokeStyle = wrapTrim;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-17 + sway * 0.4, 15.5);
      ctx.lineTo(-9, 11);
      ctx.lineTo(0, 16.5);
      ctx.lineTo(8, 10.5);
      ctx.lineTo(18 + sway * 0.4, 15);
      ctx.stroke();
    }

    // Broad muscular crimson sea-curse torso
    const torsoGrad = ctx.createLinearGradient(-18, -32, 18, 0);
    torsoGrad.addColorStop(0, skinLight);
    torsoGrad.addColorStop(0.55, skin);
    torsoGrad.addColorStop(1, skinDark);
    ctx.fillStyle = flash ? '#ffffff' : torsoGrad;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-19, -29);
    ctx.quadraticCurveTo(-22, -16, -15, -2);
    ctx.lineTo(15, -2);
    ctx.quadraticCurveTo(22, -16, 19, -29);
    ctx.quadraticCurveTo(0, -35, -19, -29);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sculpted pectorals, abs & dorsal shoulder fin ridge
    if (!flash) {
      ctx.strokeStyle = '#6b1420';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(-13, -18);
      ctx.quadraticCurveTo(-6, -14, 0, -18);
      ctx.quadraticCurveTo(6, -14, 13, -18);
      ctx.moveTo(0, -24);
      ctx.lineTo(0, -5);
      ctx.moveTo(-7, -11);
      ctx.lineTo(7, -11);
      ctx.stroke();

      // Subtle pale coral chest highlight
      ctx.fillStyle = 'rgba(254, 202, 202, 0.25)';
      ctx.beginPath();
      ctx.ellipse(-6, -22, 6, 3.5, -0.2, 0, Math.PI * 2);
      ctx.ellipse(6, -22, 6, 3.5, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Thick waistband belt wrapping hips
    ctx.fillStyle = wrap;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-16.5, -6, 33, 7.5, 3);
    ctx.fill();
    ctx.stroke();

    // Iconic evolved Cthulhu / Octopus Head
    ctx.save();
    ctx.translate(1, -43);
    ctx.rotate(p.headTilt);

    // Bulbous octopus cranium dome
    const headGrad = ctx.createLinearGradient(-15, -20, 15, 10);
    headGrad.addColorStop(0, skinLight);
    headGrad.addColorStop(0.55, skin);
    headGrad.addColorStop(1, skinDark);
    ctx.fillStyle = flash ? '#ffffff' : headGrad;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-13, 8);
    ctx.quadraticCurveTo(-18, -6, -11, -17);
    ctx.quadraticCurveTo(-2, -23, 8, -19);
    ctx.quadraticCurveTo(17, -12, 15, 2);
    ctx.quadraticCurveTo(10, 11, -13, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Subtle octopus crown spots & ear ridge
    if (!flash) {
      ctx.fillStyle = 'rgba(107, 20, 32, 0.45)';
      ctx.beginPath();
      ctx.ellipse(-7, -12, 3.4, 2.2, -0.3, 0, Math.PI * 2);
      ctx.ellipse(-2, -16, 2.8, 1.8, 0.1, 0, Math.PI * 2);
      ctx.ellipse(-11, -4, 3.2, 5.2, -0.2, 0, Math.PI * 2);
      ctx.fill();

      // Deep shadowed eye socket + glowing turquoise deep-sea iris
      ctx.fillStyle = '#041320';
      ctx.beginPath();
      ctx.ellipse(6.5, -5.5, 6.2, 4.5, -0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(7.6, -5.5, 3.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#041320';
      ctx.beginPath();
      ctx.arc(8.3, -5.5, 1.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.arc(6.6, -6.9, 1.0, 0, Math.PI * 2);
      ctx.fill();

      // Furrowed octopus brow ridge
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(0.5, -10.5);
      ctx.quadraticCurveTo(7.5, -12.5, 14, -8.5);
      ctx.stroke();
    }

    // 5 layered curling facial tentacles with subtle suction dots
    const tentacleDefs = [
      { bx: -7, by: 5, cx: -11, ex: -8, len: 18, phase: 0.2, w: 4.5 },
      { bx: -2, by: 6, cx: -3, ex: 0, len: 22, phase: 1.1, w: 5.0 },
      { bx: 3, by: 6, cx: 5, ex: 3, len: 25, phase: 2.0, w: 5.4 },
      { bx: 8, by: 5, cx: 12, ex: 9, len: 21, phase: 2.9, w: 4.8 },
      { bx: 12, by: 3, cx: 17, ex: 14, len: 16, phase: 3.7, w: 4.2 },
    ];
    for (const td of tentacleDefs) {
      const wv = Math.sin(t * 7.5 + td.phase) * 3.5;
      ctx.strokeStyle = outline;
      ctx.lineWidth = td.w + 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(td.bx, td.by);
      ctx.quadraticCurveTo(td.cx + wv, td.by + td.len * 0.55, td.ex - wv * 0.6, td.by + td.len);
      ctx.stroke();

      ctx.strokeStyle = flash ? '#ffffff' : skin;
      ctx.lineWidth = td.w;
      ctx.beginPath();
      ctx.moveTo(td.bx, td.by);
      ctx.quadraticCurveTo(td.cx + wv, td.by + td.len * 0.55, td.ex - wv * 0.6, td.by + td.len);
      ctx.stroke();

      if (!flash) {
        ctx.fillStyle = '#fca5a5';
        ctx.beginPath();
        ctx.arc(td.cx * 0.5 + td.bx * 0.5 + wv * 0.45, td.by + td.len * 0.45, 1.15, 0, Math.PI * 2);
        ctx.arc(td.ex - wv * 0.35, td.by + td.len * 0.78, 0.95, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore(); // head
    ctx.restore(); // torso

    // Front leg
    this.drawLimb(ctx, 6, -27 + p.bob, p.rLeg, 27, 12.6, skin, outline, skin);

    // Front muscular arm surging with ocean cursed energy when attacking
    const frontArmRot = attacking ? p.rArm - 0.95 : p.rArm;
    this.drawLimb(ctx, 10, -53 + p.bob, frontArmRot, 25, 11.8, skin, outline, skin);
    if (attacking && !flash) {
      ctx.save();
      ctx.translate(10, -53 + p.bob);
      ctx.rotate(frontArmRot);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.beginPath();
      ctx.arc(0, 26, 12 + Math.sin(t * 28) * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.arc(0, 26, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawTodoRig(ctx: CanvasRenderingContext2D, f: FighterState, whiteFlash: boolean): void {
    const p = this.computePoseAngles(f);
    const t = this.time;
    const flash = whiteFlash;
    const skin = flash ? '#ffffff' : '#deb089';
    const skinDark = flash ? '#ffffff' : '#c0875e';
    const uniform = flash ? '#ffffff' : '#162038';
    const uniformDark = flash ? '#ffffff' : '#0f172a';
    const sash = flash ? '#ffffff' : '#be123c';
    const hair = flash ? '#ffffff' : '#18181b';
    const boot = flash ? '#ffffff' : '#18181b';
    const outline = flash ? '#e2e8f0' : '#09090b';
    const clapping = f.activeMove === 'nspecial';
    const dashing = f.activeMove === 'sspecial';
    const slamming = f.activeMove === 'final';

    // Back leg
    this.drawLimb(ctx, -5, -27 + p.bob, p.lLeg, 26, 12.2, uniformDark, outline, boot);

    // Back arm (bare muscular arm)
    const backArmRot = clapping ? -1.08 : slamming ? -2.2 : p.lArm;
    this.drawLimb(ctx, -10, -54 + p.bob, backArmRot, 25, 11.4, skinDark, outline, skinDark);

    // Upper body leaning dynamically
    ctx.save();
    ctx.translate(0, -28 + p.bob);
    ctx.rotate(p.bodyLean);

    // Flowing open dark navy Jujutsu Tech jacket tails billowing behind Todo
    const tailSway = Math.sin(t * 9 + f.id) * 2 + (Math.abs(f.vx) > 50 ? -5 : 0);
    ctx.fillStyle = uniformDark;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-16, -26);
    ctx.lineTo(-22 + tailSway, 12);
    ctx.lineTo(-8, 8);
    ctx.lineTo(-4, -22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Massive muscular bare V-taper chest
    const chestGrad = ctx.createLinearGradient(-18, -32, 18, 0);
    chestGrad.addColorStop(0, skin);
    chestGrad.addColorStop(1, skinDark);
    ctx.fillStyle = flash ? '#ffffff' : chestGrad;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-19, -30);
    ctx.lineTo(19, -30);
    ctx.lineTo(14.5, -2);
    ctx.lineTo(-14.5, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Pec & ab muscle definition
    if (!flash) {
      ctx.strokeStyle = '#9c623d';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(-12, -19);
      ctx.quadraticCurveTo(-5.5, -16, 0, -19);
      ctx.quadraticCurveTo(5.5, -16, 12, -19);
      ctx.moveTo(0, -24);
      ctx.lineTo(0, -6);
      ctx.moveTo(-6, -12.5);
      ctx.lineTo(6, -12.5);
      ctx.stroke();
    }

    // Open Jujutsu Tech navy jacket lapels flanking bare chest + gold buttons
    ctx.fillStyle = uniform;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.2;
    // Back lapel
    ctx.beginPath();
    ctx.moveTo(-19, -30);
    ctx.lineTo(-9, -30);
    ctx.lineTo(-7, -3);
    ctx.lineTo(-16, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Front lapel
    ctx.beginPath();
    ctx.moveTo(10, -30);
    ctx.lineTo(19, -30);
    ctx.lineTo(15.5, -2);
    ctx.lineTo(9.5, -3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (!flash) {
      // Gold uniform buttons
      ctx.fillStyle = '#facc15';
      for (const by of [-24, -17, -10]) {
        ctx.beginPath();
        ctx.arc(12.2, by, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Crimson martial waist sash & gold buckle
    ctx.fillStyle = sash;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-15.5, -6, 31, 7.5, 2.5);
    ctx.fill();
    ctx.stroke();
    if (!flash) {
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-3.5, -5.5, 7, 6.5);
    }

    // Head — sharp jaw, face scar, intense brow, spiky topknot ponytail!
    ctx.save();
    ctx.translate(1, -43);
    ctx.rotate(p.headTilt);

    // Dynamic topknot ponytail streaming behind head
    const knotSway = Math.sin(t * 10 + f.id) * 2.5 + (Math.abs(f.vx) > 60 ? -4 : 0);
    ctx.fillStyle = hair;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-7, -14);
    ctx.quadraticCurveTo(-18, -22 + knotSway * 0.4, -22 + knotSway, -9);
    ctx.quadraticCurveTo(-15, -10, -8, -9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sculpted face & strong square jaw
    ctx.fillStyle = skin;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-10, -10);
    ctx.lineTo(10, -10);
    ctx.lineTo(12, 2);
    ctx.quadraticCurveTo(8, 10.5, -1, 10);
    ctx.quadraticCurveTo(-10, 8.5, -11, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Swept-up dark hair crown
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.moveTo(-12.5, -2);
    ctx.quadraticCurveTo(-13, -17, -1, -16);
    ctx.lineTo(5, -20);
    ctx.lineTo(6.5, -14);
    ctx.lineTo(12, -16);
    ctx.quadraticCurveTo(13, -7, 10, -6);
    ctx.lineTo(-4, -9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (!flash) {
      // Classic diagonal crimson scar across left eye/cheek
      ctx.strokeStyle = '#881337';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(0.5, -9.5);
      ctx.lineTo(9.5, 4.5);
      ctx.stroke();

      // Thick determined brow + fierce eye
      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.moveTo(1.5, -5.5);
      ctx.lineTo(10.5, -4);
      ctx.lineTo(10, -1.5);
      ctx.lineTo(1.5, -3);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(6.5, -1, 3.3, 1.9, -0.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.arc(7.3, -1, 1.4, 0, Math.PI * 2);
      ctx.fill();

      // Confident brawler smirk
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(2, 5.2);
      ctx.quadraticCurveTo(6.5, 6.4, 9.5, 4.2);
      ctx.stroke();
    }

    ctx.restore(); // head
    ctx.restore(); // torso

    // Front leg
    this.drawLimb(ctx, 6, -27 + p.bob, p.rLeg, 27, 12.6, uniform, outline, boot);

    // Front muscular arm
    const frontArmRot = clapping ? -1.04 : slamming ? -2.35 : dashing ? -1.45 : p.rArm;
    this.drawLimb(ctx, 11, -53 + p.bob, frontArmRot, 26, 11.8, skin, outline, skin);

    // Radiant cyan Boogie Woogie clap burst!
    if (clapping && !flash) {
      const pulse = 1 + Math.sin(t * 42) * 0.22;
      ctx.save();
      ctx.translate(22, -46 + p.bob);
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 18 * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.arc(0, 0, 10 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (dashing && !flash) {
      // Cursed energy flare around Todo's charging fist during Black Flash dash!
      ctx.save();
      ctx.translate(11, -53 + p.bob);
      ctx.rotate(frontArmRot);
      ctx.fillStyle = 'rgba(34, 211, 238, 0.55)';
      ctx.beginPath();
      ctx.arc(0, 27, 11 + Math.sin(t * 36) * 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, 27, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawNanamiRig(ctx: CanvasRenderingContext2D, f: FighterState, whiteFlash: boolean): void {
    const t = this.time;
    const moving = Math.abs(f.vx) > 35 && f.grounded;
    const legSwing = moving ? Math.sin(t * 12) * 0.36 : f.grounded ? 0.06 : 0.18;
    const bob = moving ? Math.abs(Math.sin(t * 12)) * -3 : Math.sin(t * 3.5) * -1.8;
    const attacking = f.activeMove !== null;

    ctx.save();
    ctx.translate(0, bob);

    // Tailored tan suit trousers
    const drawLeg = (hipX: number, rot: number) => {
      ctx.save();
      ctx.translate(hipX, -30);
      ctx.rotate(rot);
      ctx.fillStyle = whiteFlash ? '#ffffff' : '#b89f72';
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-6, 0, 12, 28, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = whiteFlash ? '#ffffff' : '#292524';
      ctx.fillRect(-6, 24, 12, 5);
      ctx.restore();
    };
    drawLeg(-7, -legSwing);
    drawLeg(7, legSwing);

    // Tan suit jacket torso
    ctx.fillStyle = whiteFlash ? '#ffffff' : '#d4be94';
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.roundRect(-15, -60, 30, 34, 5);
    ctx.fill();
    ctx.stroke();

    // Navy dress shirt + yellow spotted tie
    if (!whiteFlash) {
      ctx.fillStyle = '#1e3a8a';
      ctx.beginPath();
      ctx.moveTo(-6, -60);
      ctx.lineTo(6, -60);
      ctx.lineTo(2, -40);
      ctx.lineTo(-2, -40);
      ctx.closePath();
      ctx.fill();
      // Yellow tie with black spots
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-2, -57, 4, 21);
      ctx.fillStyle = '#0c0a09';
      ctx.fillRect(-1, -53, 2, 2);
      ctx.fillRect(-1, -47, 2, 2);
      ctx.fillRect(-1, -41, 2, 2);
    }

    // Sword arm wielding wrapped blunt cleaver with 7:3 golden edge!
    ctx.save();
    ctx.translate(12, -54);
    ctx.rotate(attacking ? -1.15 : 0.25);
    ctx.fillStyle = whiteFlash ? '#ffffff' : '#d4be94';
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.roundRect(-4, 0, 9, 23, 4);
    ctx.fill();
    ctx.stroke();
    // Wrapped blunt cleaver
    ctx.save();
    ctx.translate(2, 21);
    ctx.rotate(attacking ? -0.35 : -0.65);
    ctx.fillStyle = whiteFlash ? '#ffffff' : '#fef3c7';
    ctx.strokeStyle = '#0c0a09';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-4, -3, 38, 11, 2);
    ctx.fill();
    ctx.stroke();
    if (!whiteFlash) {
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(8, -3);
      ctx.lineTo(8, 8);
      ctx.moveTo(18, -3);
      ctx.lineTo(18, 8);
      ctx.stroke();
      // Golden 7:3 glowing weak-point edge
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(24, -4);
      ctx.lineTo(24, 9);
      ctx.stroke();
    }
    ctx.restore();
    ctx.restore();

    // Head + sleek blonde parted hair + green sunglasses
    ctx.fillStyle = whiteFlash ? '#ffffff' : '#f1d0b2';
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -72, 12.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Sleek blonde hair
    ctx.fillStyle = whiteFlash ? '#ffffff' : '#eab308';
    ctx.beginPath();
    ctx.moveTo(-13, -72);
    ctx.quadraticCurveTo(-11, -88, 4, -86);
    ctx.quadraticCurveTo(15, -83, 12, -73);
    ctx.lineTo(2, -76);
    ctx.lineTo(-13, -72);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (!whiteFlash) {
      // Iconic tinted green sunglasses
      ctx.fillStyle = '#065f46';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(3, -72, 4.2, 3, 0, 0, Math.PI * 2);
      ctx.ellipse(10, -72, 3.6, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawMakiRig(ctx: CanvasRenderingContext2D, f: FighterState, whiteFlash: boolean): void {
    const t = this.time;
    const moving = Math.abs(f.vx) > 35 && f.grounded;
    const legSwing = moving ? Math.sin(t * 15) * 0.48 : f.grounded ? 0.08 : 0.25;
    const bob = moving ? Math.abs(Math.sin(t * 15)) * -4 : Math.sin(t * 4.2) * -1.8;
    const attacking = f.activeMove !== null;

    ctx.save();
    ctx.translate(0, bob);

    // Dark navy uniform legs
    const drawLeg = (hipX: number, rot: number) => {
      ctx.save();
      ctx.translate(hipX, -29);
      ctx.rotate(rot);
      ctx.fillStyle = whiteFlash ? '#ffffff' : '#0f172a';
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-5.5, 0, 11, 27, 4);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };
    drawLeg(-6, -legSwing);
    drawLeg(6, legSwing);

    // Swaying dark green high ponytail behind head
    const sway = Math.sin(t * 9) * 4;
    ctx.fillStyle = whiteFlash ? '#ffffff' : '#14532d';
    ctx.strokeStyle = '#052e16';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, -79);
    ctx.quadraticCurveTo(-24, -82 + sway, -28, -56 + sway);
    ctx.quadraticCurveTo(-17, -64 + sway, -8, -73);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Fitted Jujutsu Tech navy torso
    ctx.fillStyle = whiteFlash ? '#ffffff' : '#1e293b';
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-12.5, -58, 25, 32, 5);
    ctx.fill();
    ctx.stroke();
    if (!whiteFlash) {
      ctx.fillStyle = '#34d399';
      ctx.beginPath();
      ctx.arc(0, -52, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Arm holding cursed glaive / Split Soul spear
    ctx.save();
    ctx.translate(10, -52);
    ctx.rotate(attacking ? -0.9 : 0.15);
    ctx.fillStyle = whiteFlash ? '#ffffff' : '#1e293b';
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.roundRect(-4, 0, 8, 21, 3);
    ctx.fill();
    ctx.stroke();
    // Long cursed spear / glaive
    ctx.save();
    ctx.translate(2, 18);
    ctx.rotate(attacking ? -0.25 : -0.75);
    ctx.strokeStyle = whiteFlash ? '#ffffff' : '#dc2626';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(-18, 0);
    ctx.lineTo(36, 0);
    ctx.stroke();
    // Emerald glowing blade head
    ctx.fillStyle = whiteFlash ? '#ffffff' : '#34d399';
    ctx.strokeStyle = '#ecfdf5';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(32, -5);
    ctx.lineTo(50, 0);
    ctx.lineTo(32, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.restore();

    // Head + bangs + red-framed glasses
    ctx.fillStyle = whiteFlash ? '#ffffff' : '#f3d3ba';
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -71, 11.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = whiteFlash ? '#ffffff' : '#166534';
    ctx.beginPath();
    ctx.arc(0, -74, 12.6, Math.PI * 0.9, Math.PI * 2.1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (!whiteFlash) {
      // Sharp red-framed glasses
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 1.7;
      ctx.strokeRect(1, -74, 6, 4.5);
      ctx.strokeRect(8, -74, 4.5, 4.5);
      ctx.fillStyle = '#fef2f2';
      ctx.fillRect(2, -73, 4, 2.5);
    }
    ctx.restore();
  }

  private drawYutaRig(ctx: CanvasRenderingContext2D, f: FighterState, whiteFlash: boolean): void {
    const t = this.time;
    const moving = Math.abs(f.vx) > 35 && f.grounded;
    const legSwing = moving ? Math.sin(t * 14) * 0.42 : f.grounded ? 0.08 : 0.2;
    const bob = moving ? Math.abs(Math.sin(t * 14)) * -3.5 : Math.sin(t * 4) * -2;
    const attacking = f.activeMove !== null;
    const rikaFlare = attacking || f.finalMeter >= 100 || f.pose === 'final_smash';

    // === HOVERING SPECTRAL RIKA (Queen of Curses) looming right behind Yuta! ===
    ctx.save();
    const rikaX = rikaFlare ? -24 : -34;
    const rikaY = -66 + Math.sin(t * 4.5) * 6 + (rikaFlare ? -8 : 0);
    const rikaScale = rikaFlare ? 1.18 : 0.92;
    ctx.translate(rikaX, rikaY);
    ctx.scale(rikaScale, rikaScale);
    ctx.globalAlpha = whiteFlash ? 0.65 : rikaFlare ? 0.94 : 0.72;

    // Violet spectral aura halo around Rika
    const rAura = ctx.createRadialGradient(0, -10, 6, 0, -10, 44);
    rAura.addColorStop(0, 'rgba(240, 171, 252, 0.75)');
    rAura.addColorStop(0.55, 'rgba(168, 85, 247, 0.38)');
    rAura.addColorStop(1, 'rgba(88, 28, 135, 0)');
    ctx.fillStyle = rAura;
    ctx.beginPath();
    ctx.arc(0, -10, 44, 0, Math.PI * 2);
    ctx.fill();

    // Flowing ghostly white-violet tendrils
    const wisp = Math.sin(t * 7) * 5;
    ctx.fillStyle = whiteFlash ? '#ffffff' : '#f5f3ff';
    ctx.strokeStyle = '#7e22ce';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-18, -22);
    ctx.quadraticCurveTo(-28, 10 + wisp, -14, 34);
    ctx.quadraticCurveTo(-2, 22, 6, 32);
    ctx.quadraticCurveTo(18, 14 - wisp, 20, -14);
    ctx.quadraticCurveTo(14, -36, -6, -34);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Jagged Rika jaw & glowing magenta-cyan eye
    if (!whiteFlash) {
      ctx.fillStyle = '#3b0764';
      ctx.beginPath();
      ctx.ellipse(6, -12, 11, 7, 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(-2, -16);
      ctx.lineTo(2, -10);
      ctx.lineTo(6, -16);
      ctx.lineTo(10, -10);
      ctx.lineTo(14, -15);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
      // Glowing eye
      ctx.fillStyle = '#f0abfc';
      ctx.beginPath();
      ctx.arc(8, -22, 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.arc(9.2, -22, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Spectral clawed hand reaching forward beside Yuta when attacking
    if (rikaFlare) {
      ctx.strokeStyle = '#e879f9';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(12, -2);
      ctx.quadraticCurveTo(38, -8, 52, 2);
      ctx.moveTo(52, 2);
      ctx.lineTo(60, -6);
      ctx.moveTo(52, 2);
      ctx.lineTo(61, 4);
      ctx.stroke();
    }
    ctx.restore();

    // === YUTA OKKOTSU ===
    ctx.save();
    ctx.translate(0, bob);

    // Dark navy uniform pants
    const drawLeg = (hipX: number, rot: number) => {
      ctx.save();
      ctx.translate(hipX, -29);
      ctx.rotate(rot);
      ctx.fillStyle = whiteFlash ? '#ffffff' : '#0f172a';
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-5.5, 0, 11, 27, 4);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };
    drawLeg(-6, -legSwing);
    drawLeg(6, legSwing);

    // Crisp white high-collared Jujutsu Tech jacket
    ctx.fillStyle = whiteFlash ? '#ffffff' : '#f8fafc';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.roundRect(-13, -59, 26, 33, 5);
    ctx.fill();
    ctx.stroke();

    // High collar flap + violet energy button
    ctx.fillStyle = whiteFlash ? '#ffffff' : '#e2e8f0';
    ctx.fillRect(-10, -64, 20, 7);
    if (!whiteFlash) {
      ctx.fillStyle = '#a855f7';
      ctx.beginPath();
      ctx.arc(0, -51, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Arm holding katana w/ violet cursed sheen
    ctx.save();
    ctx.translate(10, -52);
    ctx.rotate(attacking ? -1.1 : 0.2);
    ctx.fillStyle = whiteFlash ? '#ffffff' : '#f8fafc';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.roundRect(-4, 0, 8, 21, 3);
    ctx.fill();
    ctx.stroke();
    // Katana blade
    ctx.save();
    ctx.translate(2, 18);
    ctx.rotate(attacking ? -0.3 : -0.7);
    ctx.strokeStyle = whiteFlash ? '#ffffff' : '#0f172a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.lineTo(0, 0);
    ctx.stroke();
    ctx.strokeStyle = whiteFlash ? '#ffffff' : attacking ? '#e879f9' : '#e2e8f0';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(38, 0);
    ctx.stroke();
    ctx.restore();
    ctx.restore();

    // Head + messy navy-black hair
    ctx.fillStyle = whiteFlash ? '#ffffff' : '#f5d5c0';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -72, 11.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = whiteFlash ? '#ffffff' : '#0f172a';
    ctx.beginPath();
    ctx.moveTo(-13, -72);
    ctx.lineTo(-11, -83);
    ctx.lineTo(-2, -88);
    ctx.lineTo(9, -85);
    ctx.lineTo(14, -75);
    ctx.lineTo(8, -71);
    ctx.lineTo(3, -76);
    ctx.lineTo(-5, -72);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (!whiteFlash) {
      // Determined dark-indigo eye + violet gleam
      ctx.fillStyle = '#1e1b4b';
      ctx.fillRect(3, -73, 5, 2.8);
      ctx.fillStyle = '#e879f9';
      ctx.beginPath();
      ctx.arc(6.5, -71.5, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawDomainInterior(
    ctx: CanvasRenderingContext2D,
    d: ActiveDomain,
    ownerSkin?: (typeof SKIN_BY_ID)[string]
  ): void {
    ctx.save();
    const prim = ownerSkin?.attackColor ?? d.primary;
    const isStarting = d.startupTimer > 0;
    const progress = isStarting ? 1 - d.startupTimer / Math.max(0.01, d.maxStartup) : 1;
    const drawR = isStarting ? d.radius * (0.28 + 0.72 * progress) : d.radius;
    const fade = isStarting
      ? 0.45 + 0.35 * progress
      : Math.min(1, d.life * 2, (d.maxLife - d.life + 0.05) * 3.5);
    ctx.globalAlpha = fade;
    const grad = ctx.createRadialGradient(d.x, d.y, drawR * 0.08, d.x, d.y, drawR);
    if (d.effect === 'void_stun') {
      // Gojo Infinite Void: cosmic indigo-cyan starlight abyss
      grad.addColorStop(0, 'rgba(12, 10, 32, 0.58)');
      grad.addColorStop(0.65, `${prim}38`);
      grad.addColorStop(1, 'rgba(192, 132, 252, 0.45)');
    } else if (d.effect === 'shrine_slash') {
      // Sukuna Malevolent Shrine: dark crimson shrine mist
      grad.addColorStop(0, 'rgba(20, 4, 8, 0.56)');
      grad.addColorStop(0.65, `${prim}44`);
      grad.addColorStop(1, `${prim}66`);
    } else {
      grad.addColorStop(0, 'rgba(8, 12, 24, 0.42)');
      grad.addColorStop(0.75, `${prim}22`);
      grad.addColorStop(1, `${prim}55`);
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(d.x, d.y, drawR, 0, Math.PI * 2);
    ctx.fill();

    // Subtle interior landmark art for Gojo / Sukuna
    if (d.effect === 'void_stun') {
      ctx.fillStyle = '#e0f2fe';
      for (let i = 0; i < 18; i++) {
        const ang = i * 2.399 + this.time * 0.35;
        const rad = ((i * 53) % Math.max(20, Math.floor(d.radius - 30)));
        const sx = d.x + Math.cos(ang) * rad;
        const sy = d.y + Math.sin(ang) * rad;
        ctx.globalAlpha = fade * (0.4 + 0.4 * Math.sin(this.time * 5 + i));
        ctx.beginPath();
        ctx.arc(sx, sy, 2 + (i % 3), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = fade * 0.42;
      ctx.strokeStyle = prim;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.radius * 0.45, 0, Math.PI * 2);
      ctx.stroke();
    } else if (d.effect === 'shrine_slash') {
      // Translucent shrine roof silhouette inside Malevolent Shrine sphere
      ctx.globalAlpha = fade * 0.32;
      ctx.fillStyle = '#09090b';
      ctx.strokeStyle = prim;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(d.x - 105, d.y - 30);
      ctx.lineTo(d.x, d.y - 98);
      ctx.lineTo(d.x + 105, d.y - 30);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(d.x - 52, d.y - 30, 104, 100);
      ctx.strokeRect(d.x - 52, d.y - 30, 104, 100);
    }
    ctx.restore();
  }

  private drawDomainRim(
    ctx: CanvasRenderingContext2D,
    d: ActiveDomain,
    ownerSkin?: (typeof SKIN_BY_ID)[string]
  ): void {
    ctx.save();
    const prim = ownerSkin?.attackColor ?? d.primary;
    const isStarting = d.startupTimer > 0;
    const progress = isStarting ? 1 - d.startupTimer / Math.max(0.01, d.maxStartup) : 1;
    const drawR = isStarting ? d.radius * (0.28 + 0.72 * progress) : d.radius;
    const fade = isStarting ? 0.9 : Math.min(1, d.life * 2, (d.maxLife - d.life + 0.05) * 3.5);
    ctx.globalAlpha = fade;
    ctx.strokeStyle = isStarting ? '#fde047' : prim;
    ctx.lineWidth = isStarting ? 6 : 7;
    ctx.shadowColor = isStarting ? '#fde047' : prim;
    ctx.shadowBlur = isStarting ? 14 : 22;
    if (isStarting) ctx.setLineDash([20, 14]);
    ctx.beginPath();
    ctx.arc(d.x, d.y, drawR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Solid outer glass sheen on sealed dome so players clearly see the walkable top barrier!
    if (!isStarting) {
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(d.x, d.y, drawR - 5, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }

    // Dashed rotating rune ring
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.setLineDash([14, 16]);
    ctx.beginPath();
    ctx.arc(d.x, d.y, Math.max(12, drawR - 10), this.time * (isStarting ? 3.2 : 0.9), this.time * (isStarting ? 3.2 : 0.9) + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Top sphere label
    ctx.font = '800 18px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#05060b';
    const label = isStarting
      ? `OPENING · CLASH (T)! ${d.startupTimer.toFixed(1)}s`
      : `${d.name.toUpperCase()} · ${d.life.toFixed(1)}s`;
    ctx.strokeText(label, d.x, d.y - drawR + 26);
    ctx.fillStyle = isStarting ? '#fde047' : d.primary;
    ctx.fillText(label, d.x, d.y - drawR + 26);
    ctx.restore();
  }

  private drawDomainClash(ctx: CanvasRenderingContext2D, c: DomainClashState): void {
    ctx.save();
    // Left half sphere (Caster A)
    ctx.save();
    ctx.beginPath();
    ctx.arc(c.x, c.y, c.radius, Math.PI / 2, (Math.PI * 3) / 2);
    ctx.closePath();
    ctx.fillStyle = `${c.colorA}38`;
    ctx.fill();
    ctx.strokeStyle = c.colorA;
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.restore();

    // Right half sphere (Caster B)
    ctx.save();
    ctx.beginPath();
    ctx.arc(c.x, c.y, c.radius, -Math.PI / 2, Math.PI / 2);
    ctx.closePath();
    ctx.fillStyle = `${c.colorB}38`;
    ctx.fill();
    ctx.strokeStyle = c.colorB;
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.restore();

    // Jagged crackling energy seam straight down the middle
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 4;
    ctx.shadowColor = '#facc15';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    for (let i = 0; i <= 12; i++) {
      const py = c.y - c.radius + (i / 12) * (c.radius * 2);
      const px = c.x + (i === 0 || i === 12 ? 0 : Math.sin(this.time * 40 + i * 2.7) * 14);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.font = '900 22px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#05060b';
    const text = `DOMAIN CLASH · ${c.timer.toFixed(1)}s`;
    ctx.strokeText(text, c.x, c.y - c.radius + 32);
    ctx.fillStyle = '#fde047';
    ctx.fillText(text, c.x, c.y - c.radius + 32);
    ctx.restore();
  }

  private drawToadTongue(ctx: CanvasRenderingContext2D, t: ToadTongueEffect): void {
    const fade = Math.min(1, (t.life / t.maxLife) * 3.5);
    ctx.save();
    ctx.globalAlpha = fade;

    // 1. Stretchy glossy pink Toad tongue from mouth to tip!
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#831843';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(t.originX, t.originY);
    ctx.lineTo(t.tipX, t.tipY);
    ctx.stroke();

    ctx.strokeStyle = '#f472b6';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(t.originX, t.originY);
    ctx.lineTo(t.tipX, t.tipY);
    ctx.stroke();

    ctx.strokeStyle = '#fce7f3';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(t.originX, t.originY - 2);
    ctx.lineTo(t.tipX, t.tipY - 2);
    ctx.stroke();

    // Tongue latch tip bulb
    ctx.fillStyle = '#ec4899';
    ctx.strokeStyle = '#831843';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(t.tipX, t.tipY, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 2. Stylized Ten Shadows Toad (Gama) crouching in front of Megumi!
    ctx.save();
    ctx.translate(t.originX - t.facing * 20, t.originY + 14);
    ctx.scale(t.facing, 1);
    // Shadow body
    ctx.fillStyle = '#0f766e';
    ctx.strokeStyle = '#042f2e';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 26, 20, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Cream throat belly
    ctx.fillStyle = '#ccfbf1';
    ctx.beginPath();
    ctx.ellipse(8, 7, 15, 10, 0.2, 0, Math.PI * 2);
    ctx.fill();
    // Big raised anime toad eye
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#042f2e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(10, -14, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#042f2e';
    ctx.fillRect(10, -16, 4.5, 3);
    // Back crouching leg
    ctx.fillStyle = '#115e59';
    ctx.beginPath();
    ctx.ellipse(-18, 12, 11, 7, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  private drawNewFighterRig(ctx: CanvasRenderingContext2D, f: FighterState, whiteFlash: boolean): void {
    const spec = getNewFighterSpec(f.character);
    const accent = spec?.accent ?? '#38bdf8';
    const secondary = spec?.secondary ?? '#0f172a';
    const running = f.pose === 'run';
    const attacking = f.pose === 'attack' || f.pose === 'final_smash' || f.pose === 'rush_dash' || f.pose === 'rush_slam';
    const swing = running ? Math.sin(f.animTime * 15) * 12 : 0;
    const bob = running ? Math.abs(Math.sin(f.animTime * 15)) * 3.5 : Math.sin(f.animTime * 4) * 1.5;

    ctx.save();
    ctx.translate(0, -bob);

    // Distinct character back/weapon props
    if (f.character === 'kurourushi') {
      // Translucent bronze insect wings behind carapace
      ctx.fillStyle = whiteFlash ? '#ffffff' : 'rgba(245, 158, 11, 0.35)';
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(-16, -50, 10, 22, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (f.character === 'dhruv') {
      // Orbiting mini shikigami rings
      const ox = Math.cos(this.time * 4) * 30;
      const oy = -52 + Math.sin(this.time * 4) * 12;
      ctx.fillStyle = '#fde68a';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(ox, oy, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Legs
    const legCol = whiteFlash ? '#ffffff' : f.character === 'mechamaru' ? '#cbd5e1' : secondary;
    ctx.strokeStyle = '#090b10';
    ctx.lineWidth = 2.2;
    ctx.fillStyle = legCol;
    // Back leg
    ctx.beginPath();
    ctx.roundRect(-11 - swing * 0.6, -26, 9, 26, 4);
    ctx.fill();
    ctx.stroke();
    // Front leg
    ctx.beginPath();
    ctx.roundRect(2 + swing * 0.6, -26, 9, 26, 4);
    ctx.fill();
    ctx.stroke();

    // Torso outfit
    const torsoCol = whiteFlash
      ? '#ffffff'
      : f.character === 'geto'
      ? '#312e81'
      : f.character === 'dhruv'
      ? '#f5f5f4'
      : f.character === 'reggie'
      ? '#eff6ff'
      : f.character === 'mechamaru'
      ? '#e2e8f0'
      : f.character === 'kurourushi'
      ? '#451a03'
      : f.character === 'hakari'
      ? '#064e3b'
      : f.character === 'uro'
      ? '#e0f2fe'
      : '#111827';
    ctx.fillStyle = torsoCol;
    ctx.strokeStyle = '#090b10';
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.roundRect(-14, -58, 28, 34, 7);
    ctx.fill();
    ctx.stroke();

    // Outfit accent trim / sash / chest detail
    if (!whiteFlash) {
      ctx.fillStyle = f.character === 'geto' ? '#d97706' : f.character === 'reggie' ? '#2563eb' : accent;
      if (f.character === 'geto') {
        // Golden monk kesa sash
        ctx.beginPath();
        ctx.moveTo(-14, -56);
        ctx.lineTo(14, -30);
        ctx.lineTo(8, -24);
        ctx.lineTo(-14, -46);
        ctx.closePath();
        ctx.fill();
      } else if (f.character === 'reggie') {
        // Vertical receipt strips
        ctx.fillRect(-10, -54, 4, 24);
        ctx.fillRect(-2, -52, 4, 22);
        ctx.fillRect(6, -55, 4, 25);
      } else {
        ctx.fillRect(-3, -55, 6, 26);
      }
    }

    // Front Arm + signature weapon
    ctx.save();
    ctx.translate(10, -48);
    ctx.rotate(attacking ? -0.3 : 0.25 + swing * 0.03);
    ctx.fillStyle = whiteFlash ? '#ffffff' : f.character === 'mechamaru' ? '#cbd5e1' : f.character === 'kurourushi' ? '#78350f' : '#f5d5c0';
    ctx.strokeStyle = '#090b10';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(0, -4, 18, 8, 4);
    ctx.fill();
    ctx.stroke();

    if (!whiteFlash) {
      if (f.character === 'mai') {
        // Silver revolver
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(14, -6, 15, 5);
        ctx.fillStyle = '#334155';
        ctx.fillRect(14, -2, 5, 8);
      } else if (f.character === 'kashimo') {
        // Electrified lightning staff
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(16, -24);
        ctx.lineTo(16, 24);
        ctx.stroke();
      } else if (f.character === 'miwa') {
        // New Shadow Style katana
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(15, 0);
        ctx.lineTo(44, -14);
        ctx.stroke();
      } else if (f.character === 'kurourushi') {
        // Festering Life Blade
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(15, 0);
        ctx.lineTo(38, -8);
        ctx.stroke();
      }
    }
    ctx.restore();

    // Head
    const skinCol = whiteFlash
      ? '#ffffff'
      : f.character === 'kurourushi'
      ? '#78350f'
      : f.character === 'mechamaru'
      ? '#e2e8f0'
      : '#f5d5c0';
    ctx.fillStyle = skinCol;
    ctx.strokeStyle = '#090b10';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, -71, 11.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Distinctive Anime Hair / Helmet per character
    if (!whiteFlash) {
      if (f.character === 'ryu') {
        // Iconic giant dark-blue pompadour cannon!
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.moveTo(-12, -74);
        ctx.quadraticCurveTo(-8, -94, 24, -84);
        ctx.lineTo(10, -75);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (f.character === 'uro') {
        // Sweeping silver-white hair
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.arc(-2, -75, 13, Math.PI * 0.85, Math.PI * 2.05);
        ctx.lineTo(-16, -60);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (f.character === 'dhruv') {
        // White beard & headband
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.arc(2, -62, 8.5, 0, Math.PI);
        ctx.fill();
        ctx.fillStyle = '#a8a29e';
        ctx.fillRect(-11, -82, 22, 5);
      } else if (f.character === 'geto') {
        // Long black hair + top bun
        ctx.fillStyle = '#09090b';
        ctx.beginPath();
        ctx.arc(0, -75, 12.2, Math.PI * 0.9, Math.PI * 2.1);
        ctx.lineTo(-15, -52);
        ctx.lineTo(-8, -56);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.arc(-10, -84, 5, 0, Math.PI * 2);
        ctx.fill();
      } else if (f.character === 'reggie') {
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(0, -75, 12.2, Math.PI * 0.95, Math.PI * 2.05);
        ctx.fill();
      } else if (f.character === 'mai') {
        // Dark emerald bob cut
        ctx.fillStyle = '#064e3b';
        ctx.beginPath();
        ctx.arc(0, -74, 12.5, Math.PI * 0.78, Math.PI * 2.05);
        ctx.lineTo(10, -66);
        ctx.lineTo(-13, -64);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (f.character === 'inumaki') {
        // Spiky silver-grey hair + high zipped collar over mouth
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath();
        ctx.moveTo(-13, -72);
        ctx.lineTo(-8, -87);
        ctx.lineTo(1, -83);
        ctx.lineTo(11, -87);
        ctx.lineTo(13, -72);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#1e1b4b';
        ctx.fillRect(-10, -67, 20, 10);
      } else if (f.character === 'kashimo') {
        // Electric cyan spiky hair buns
        ctx.fillStyle = '#67e8f9';
        ctx.beginPath();
        ctx.arc(0, -75, 12.5, Math.PI * 0.85, Math.PI * 2.1);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(-10, -84, 5.5, 0, Math.PI * 2);
        ctx.arc(9, -84, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (f.character === 'hakari') {
        // Spiky purple-blonde gambler hair
        ctx.fillStyle = '#c084fc';
        ctx.beginPath();
        ctx.moveTo(-13, -72);
        ctx.lineTo(-10, -88);
        ctx.lineTo(-1, -82);
        ctx.lineTo(7, -89);
        ctx.lineTo(14, -74);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (f.character === 'mechamaru') {
        // Dark glowing visor across mechanical face
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-6, -75, 18, 6);
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(6, -72, 2.3, 0, Math.PI * 2);
        ctx.fill();
      } else if (f.character === 'miwa') {
        // Long straight sky-blue hair
        ctx.fillStyle = '#7dd3fc';
        ctx.beginPath();
        ctx.arc(0, -74, 12.6, Math.PI * 0.85, Math.PI * 2.05);
        ctx.lineTo(-14, -50);
        ctx.lineTo(-7, -50);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (f.character === 'kurourushi') {
        // Glowing amber compound insect eyes + antennae
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(5, -72, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(2, -82);
        ctx.lineTo(14, -95);
        ctx.moveTo(-3, -82);
        ctx.lineTo(-14, -94);
        ctx.stroke();
      }

      // Expressive glowing eye for humanoid rigs
      if (f.character !== 'mechamaru' && f.character !== 'kurourushi') {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(3, -73, 4.5, 2.8);
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(6, -71.5, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  /**
   * Eight-Handled Sword Divergent Sila Divine General MAHORAGA
   * Towering muscular alabaster body, curved tail-crest head, winged-ear ridges,
   * forearm Sword of Extermination, black/cream hakama, and rotating golden Dharma Wheel!
   */
  private drawMahoragaRig(ctx: CanvasRenderingContext2D, f: FighterState, flash: boolean): void {
    const a = this.computePoseAngles(f);
    const body = flash ? '#ffffff' : '#e2e8f0';
    const shade = flash ? '#ffffff' : '#cbd5e1';
    const outline = flash ? '#e2e8f0' : '#090b10';
    const cloth = flash ? '#ffffff' : '#18181b';
    const wheelGold = flash ? '#ffffff' : '#facc15';

    ctx.save();
    ctx.scale(1.24, 1.24); // Towering boss silhouette
    ctx.translate(0, a.bob * 0.8);
    ctx.rotate(a.bodyLean * 0.8);

    // Floating rotating 8-handled golden Dharma Wheel behind/above head!
    ctx.save();
    ctx.translate(-2, -96);
    ctx.rotate(this.time * 1.15);
    ctx.strokeStyle = outline;
    ctx.lineWidth = 7.5;
    ctx.beginPath();
    ctx.arc(0, 0, 21, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = wheelGold;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(0, 0, 21, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI) / 4;
      const ox = Math.cos(ang) * 29;
      const oy = Math.sin(ang) * 29;
      ctx.strokeStyle = wheelGold;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(ox, oy);
      ctx.stroke();
      ctx.fillStyle = wheelGold;
      ctx.strokeStyle = outline;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(ox, oy, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // Back leg
    this.drawLimb(ctx, -6, -34, a.lLeg, 34, 14, shade, outline, body);

    // Flowing ceremonial black-and-cream hakama skirt
    ctx.fillStyle = cloth;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-18, -36);
    ctx.lineTo(18, -36);
    ctx.lineTo(22, -10);
    ctx.lineTo(8, -14);
    ctx.lineTo(-2, -8);
    ctx.lineTo(-14, -14);
    ctx.lineTo(-24, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Front leg
    this.drawLimb(ctx, 7, -34, a.rLeg, 34, 15, body, outline, body);

    // Back muscular arm
    this.drawLimb(ctx, -14, -64, a.lArm, 30, 13, shade, outline, body);

    // Massive muscular broad-shouldered torso
    ctx.fillStyle = body;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-21, -68);
    ctx.lineTo(21, -68);
    ctx.lineTo(14, -36);
    ctx.lineTo(-14, -36);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Pectoral & ab shading
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-11, -56);
    ctx.lineTo(11, -56);
    ctx.moveTo(0, -56);
    ctx.lineTo(0, -40);
    ctx.stroke();
    // Golden waist sash
    ctx.fillStyle = wheelGold;
    ctx.fillRect(-15, -39, 30, 6);
    ctx.strokeRect(-15, -39, 30, 6);

    // Head with iconic sweeping spiky tail-crest & winged ear ridges
    ctx.save();
    ctx.translate(1, -78);
    // Long sweeping head tail crest
    ctx.fillStyle = body;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-6, -8);
    ctx.quadraticCurveTo(-24, -16, -34, 6);
    ctx.quadraticCurveTo(-24, -2, -6, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Skull dome
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(0, -2, 11.5, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Winged blind-socket ear crests
    ctx.beginPath();
    ctx.moveTo(-2, -6);
    ctx.lineTo(-12, -16);
    ctx.lineTo(-6, 1);
    ctx.moveTo(4, -6);
    ctx.lineTo(14, -16);
    ctx.lineTo(8, 1);
    ctx.fill();
    ctx.stroke();
    // Wide grinning jaw
    ctx.fillStyle = '#090b10';
    ctx.beginPath();
    ctx.ellipse(4, 5, 6.5, 3.2, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(1, 3.6, 6, 1.8);
    ctx.restore();

    // Front muscular arm + Sword of Extermination strapped to forearm!
    this.drawLimb(ctx, 14, -64, a.rArm, 31, 14, body, outline, body);
    ctx.save();
    ctx.translate(14, -64);
    ctx.rotate(a.rArm);
    ctx.fillStyle = '#fef9c3';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(3, 18);
    ctx.lineTo(9, 62);
    ctx.lineTo(0, 74);
    ctx.lineTo(-5, 62);
    ctx.lineTo(-2, 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  /**
   * Mahito's full-CPU Transfigured Human mutant fighter rig
   * Hunched stitched pale-lavender body, asymmetrical oversized clawed arm, frantic glowing cyan eye.
   */
  private drawTransfiguredHumanRig(ctx: CanvasRenderingContext2D, f: FighterState, flash: boolean): void {
    const a = this.computePoseAngles(f);
    const body = flash ? '#ffffff' : '#cbd5e1';
    const shade = flash ? '#ffffff' : '#94a3b8';
    const outline = flash ? '#e2e8f0' : '#090b10';
    const cyan = flash ? '#ffffff' : '#67e8f9';

    ctx.save();
    ctx.translate(0, a.bob);
    ctx.rotate(a.bodyLean + 0.12); // Hunched eerie silhouette

    // Faint cyan soul aura
    if (!flash) {
      ctx.fillStyle = 'rgba(103, 232, 249, 0.22)';
      ctx.beginPath();
      ctx.ellipse(0, -40, 28, 42, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Back leg
    this.drawLimb(ctx, -6, -30, a.lLeg, 30, 10, shade, outline, '#64748b');
    // Front leg
    this.drawLimb(ctx, 6, -30, a.rLeg, 30, 11, body, outline, '#64748b');
    // Thin warped back arm
    this.drawLimb(ctx, -10, -56, a.lArm, 28, 8, shade, outline, cyan);

    // Distorted hunched torso with surgical stitch scars
    ctx.fillStyle = body;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-16, -62);
    ctx.quadraticCurveTo(0, -68, 16, -58);
    ctx.lineTo(13, -30);
    ctx.lineTo(-14, -30);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-10, -54);
    ctx.lineTo(8, -36);
    ctx.moveTo(-4, -56);
    ctx.lineTo(-8, -42);
    ctx.moveTo(4, -50);
    ctx.lineTo(1, -35);
    ctx.stroke();

    // Lopsided head with stitched jaw & frantic glowing cyan eye
    ctx.fillStyle = body;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(3, -72, 12, 11, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = cyan;
    ctx.beginPath();
    ctx.arc(8, -73, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#090b10';
    ctx.beginPath();
    ctx.arc(9.5, -73, 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Asymmetrical oversized clawed transfigured arm!
    this.drawLimb(ctx, 11, -56, a.rArm, 34, 15, shade, outline, cyan);

    ctx.restore();
  }
}
