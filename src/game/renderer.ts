import { STAGE_BACKGROUNDS } from './assets';
import { STAGES } from './stages';
import type {
  CharacterId,
  FighterState,
  GameSnapshot,
  KoBeam,
  Particle,
  Platform,
  Projectile,
  SlashEffect,
  StageDef,
  StageId,
} from './types';

interface CameraState {
  x: number;
  y: number;
  zoom: number;
}

export class GameRenderer {
  private bgImages: Partial<Record<StageId, HTMLImageElement>> = {};
  private cam: CameraState = { x: 0, y: -20, zoom: 1 };
  private time = 0;

  constructor() {
    if (typeof Image !== 'undefined') {
      (Object.keys(STAGE_BACKGROUNDS) as StageId[]).forEach((id) => {
        const img = new Image();
        img.src = STAGE_BACKGROUNDS[id];
        this.bgImages[id] = img;
      });
    }
  }

  resetCamera(stageId: StageId): void {
    this.cam = {
      x: 0,
      y: stageId === 'practice' ? 20 : -20,
      zoom: stageId === 'practice' ? 0.62 : 0.92,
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

    // Subtle dark scrim so fighters & black/white slashes always pop crisply
    const scrimGrad = ctx.createLinearGradient(0, 0, 0, height);
    scrimGrad.addColorStop(0, 'rgba(6, 9, 16, 0.25)');
    scrimGrad.addColorStop(0.75, 'rgba(6, 9, 16, 0.35)');
    scrimGrad.addColorStop(1, 'rgba(4, 6, 12, 0.72)');
    ctx.fillStyle = scrimGrad;
    ctx.fillRect(0, 0, width, height);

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

    // 3. Stage platforms
    for (const p of stage.platforms) {
      this.drawPlatform(ctx, p);
    }

    // 4. Afterimages & back particles
    for (const p of snap.particles) {
      if (p.kind === 'afterimage' || p.kind === 'smoke') {
        this.drawParticle(ctx, p);
      }
    }

    // 5. Projectiles (Lapse: Blue ring drawn behind fighters for readability)
    for (const proj of snap.projectiles) {
      if (proj.kind === 'blue') this.drawBlueRangeRing(ctx, proj);
    }

    // 6. Fighters
    for (const f of snap.fighters) {
      if (f.pose === 'ko') continue;
      this.drawFighter(ctx, f, snap);
    }

    // 7. Projectiles foreground cores
    for (const proj of snap.projectiles) {
      this.drawProjectile(ctx, proj);
    }

    // 8. Slash arcs (Sukuna slashes: pitch-black inside + luminous pure-white outline!)
    for (const s of snap.slashes) {
      this.drawSlash(ctx, s);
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

  private updateCamera(width: number, height: number, snap: GameSnapshot, stage: StageDef, dt: number): void {
    const active = snap.fighters.filter((f) => f.pose !== 'ko');
    if (active.length === 0) return;

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    for (const f of active) {
      minX = Math.min(minX, f.x - 150);
      maxX = Math.max(maxX, f.x + 150);
      minY = Math.min(minY, f.y - 210);
      maxY = Math.max(maxY, f.y + 110);
    }

    let targetX = (minX + maxX) / 2;
    let targetY = (minY + maxY) / 2;

    if (snap.zoomTarget && snap.zoomTarget.strength > 0.05) {
      targetX += (snap.zoomTarget.x - targetX) * snap.zoomTarget.strength * 0.35;
      targetY += (snap.zoomTarget.y - targetY) * snap.zoomTarget.strength * 0.35;
    }

    const spanX = Math.max(760, maxX - minX + 260);
    const spanY = Math.max(460, maxY - minY + 190);

    const zoomX = width / spanX;
    const zoomY = height / spanY;
    const maxZoom = stage.isPractice ? 0.96 : 1.08;
    const minZoom = stage.isPractice ? 0.42 : 0.58;
    let targetZoom = Math.min(zoomX, zoomY);
    if (snap.zoomTarget && snap.zoomTarget.strength > 0.05) {
      targetZoom *= 1 + snap.zoomTarget.strength * 0.14;
    }
    targetZoom = Math.max(minZoom, Math.min(maxZoom, targetZoom));

    const smooth = Math.min(1, dt * 6.5);
    this.cam.x += (targetX - this.cam.x) * smooth;
    this.cam.y += (targetY - this.cam.y) * smooth;
    this.cam.zoom += (targetZoom - this.cam.zoom) * smooth;
  }

  private drawBackground(ctx: CanvasRenderingContext2D, width: number, height: number, stageId: StageId): void {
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
      } else {
        grad.addColorStop(0, '#94a3b8');
        grad.addColorStop(1, '#1e293b');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(p.x, p.y, p.w, p.h);

      // Glowing crisp top walkable edge
      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      ctx.fillRect(p.x, p.y, p.w, 3);
      ctx.strokeStyle = '#090b10';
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
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1.5;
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

  private drawProjectile(ctx: CanvasRenderingContext2D, p: Projectile): void {
    ctx.save();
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
      // Mahito's Idle Transfiguration pale-cyan stitched soul spike
      const ang = Math.atan2(p.vy, p.vx);
      ctx.rotate(ang);
      ctx.fillStyle = 'rgba(103, 232, 249, 0.32)';
      ctx.beginPath();
      ctx.ellipse(0, 0, p.radius * 1.9, p.radius * 1.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e0f2fe';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(p.radius * 1.6, 0);
      ctx.lineTo(-p.radius * 0.6, -p.radius * 0.8);
      ctx.lineTo(-p.radius * 1.35, 0);
      ctx.lineTo(-p.radius * 0.6, p.radius * 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#0891b2';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-p.radius * 0.7, -p.radius * 0.35);
      ctx.lineTo(-p.radius * 0.1, p.radius * 0.35);
      ctx.stroke();
    } else if (p.kind === 'ember') {
      // Jogo's Ember Insects / molten fireball
      const pulse = 1 + Math.sin(this.time * 28) * 0.15;
      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, p.radius * 1.6 * pulse);
      g.addColorStop(0, '#fef9c3');
      g.addColorStop(0.4, '#fb923c');
      g.addColorStop(0.8, '#dc2626');
      g.addColorStop(1, 'rgba(153, 27, 27, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 1.6 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 0.55, 0, Math.PI * 2);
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
      // Hanami's radiant Solar Cursed Beam orb
      const pulse = 1 + Math.sin(this.time * 24) * 0.12;
      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, p.radius * 1.9 * pulse);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.32, '#bef264');
      g.addColorStop(0.7, '#22c55e');
      g.addColorStop(1, 'rgba(20, 83, 45, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 1.9 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#dcfce7';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 0.9, 0, Math.PI * 2);
      ctx.stroke();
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
      // Dagon's Death Swarm piranha shikigami
      const dir = p.vx >= 0 ? 1 : -1;
      const ang = Math.atan2(p.vy, Math.abs(p.vx));
      ctx.scale(dir, 1);
      ctx.rotate(ang);
      const r = p.radius;
      // Tail fin
      ctx.fillStyle = '#0ea5e9';
      ctx.strokeStyle = '#082f49';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-r * 0.6, 0);
      ctx.lineTo(-r * 1.45, -r * 0.65);
      ctx.lineTo(-r * 1.2, 0);
      ctx.lineTo(-r * 1.45, r * 0.65);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Body
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.05, r * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Eye + fangs
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(r * 0.45, -r * 0.18, r * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(r * 0.95, r * 0.05);
      ctx.lineTo(r * 0.65, r * 0.35);
      ctx.lineTo(r * 0.5, r * 0.08);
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

  private drawSlash(ctx: CanvasRenderingContext2D, s: SlashEffect): void {
    const t = Math.max(0, s.life / s.maxLife);
    ctx.save();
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
      // Yuji BLACK FLASH: pitch-black lightning slash with radiant crimson outline!
      const drawBolt = (rotOffset: number, radiusScale = 1) => {
        ctx.save();
        ctx.rotate(rotOffset);
        const r = s.radius * radiusScale;
        const w = s.width * (0.6 + t * 0.65);
        ctx.beginPath();
        const start = -s.arc / 2;
        const end = s.arc / 2;
        ctx.arc(0, 0, r, start, end);
        ctx.arc(-w * 0.45, 0, Math.max(4, r - w), end, start, true);
        ctx.closePath();
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 8;
        ctx.stroke();
        ctx.fillStyle = '#050507';
        ctx.fill();
        ctx.restore();
      };
      drawBolt(0, 1);
      if (s.cross) drawBolt(Math.PI / 2, 0.94);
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
      const iy = Math.max(margin, Math.min(h - margin - 72, sy));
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

    // Player / Team pointer indicator cleanly above head
    ctx.save();
    ctx.translate(0, -104);
    const showTeamTag = snap.mode !== 'wave' && snap.mode !== 'practice' && !f.isCurse && f.team > 0;
    const teamColor =
      f.isDummy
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

    // Facing + squash & stretch
    ctx.scale(f.facing * f.squashX, f.squashY);

    // Tumble rotation when launched hard!
    if (f.pose === 'tumble') {
      ctx.translate(0, -38);
      ctx.rotate(this.time * 14);
      ctx.translate(0, 38);
    }

    const whiteFlash = f.hitFlashTimer > 0;

    if (f.isCurse) {
      this.drawCurseRig(ctx, f, whiteFlash);
    } else if (f.character === 'gojo') {
      this.drawGojoRig(ctx, f, whiteFlash);
    } else if (f.character === 'sukuna') {
      this.drawSukunaRig(ctx, f, whiteFlash);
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
    } else {
      this.drawYutaRig(ctx, f, whiteFlash);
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

    // Sukuna Malevolent Shrine silhouette behind him during Final Smash!
    if (f.character === 'sukuna' && f.activeMove === 'final') {
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.globalAlpha = 0.72;
      ctx.fillStyle = '#090b10';
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 3;
      // Wide jagged shrine roof
      ctx.beginPath();
      ctx.moveTo(-130, -110);
      ctx.quadraticCurveTo(0, -170, 130, -110);
      ctx.lineTo(105, -96);
      ctx.lineTo(80, -96);
      ctx.lineTo(80, 0);
      ctx.lineTo(-80, 0);
      ctx.lineTo(-80, -96);
      ctx.lineTo(-105, -96);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Glowing crimson doorway eyes
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-38, -76, 76, 76);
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
  private drawGojoRig(ctx: CanvasRenderingContext2D, f: FighterState, flash: boolean): void {
    const p = this.computePoseAngles(f);
    const jacket = flash ? '#ffffff' : '#141926';
    const jacketHi = flash ? '#ffffff' : '#252f45';
    const pants = flash ? '#ffffff' : '#10141f';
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

    // Back leg
    this.drawLimb(ctx, -4, -27 + p.bob, p.lLeg, 26, 10, pants, outline, boot);
    // Back arm
    this.drawLimb(ctx, -6, -54 + p.bob, p.lArm, 24, 9, jacket, outline, skin);

    // Torso — fitted Jujutsu Tech jacket (NO cape!)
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

    // Front leg
    this.drawLimb(ctx, 5, -27 + p.bob, p.rLeg, 27, 10.5, pants, outline, boot);
    // Front arm
    this.drawLimb(ctx, 7, -53 + p.bob, p.rArm, 24, 9.5, jacket, outline, skin);
  }

  /**
   * Ryomen Sukuna — spiky salmon-pink hair, black tattoo markings,
   * off-white sleeveless kimono top with black obi sash, dark hakama pants, crimson eyes.
   */
  private drawSukunaRig(ctx: CanvasRenderingContext2D, f: FighterState, flash: boolean): void {
    const p = this.computePoseAngles(f);
    const kimono = flash ? '#ffffff' : '#f2ede4';
    const hakama = flash ? '#ffffff' : '#18181b';
    const skin = flash ? '#ffffff' : '#efd0b9';
    const outline = '#09090b';
    const hair = '#e58e83';

    // Subtle crimson combat aura during Rush!
    if (f.rush && !flash) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, -40, 28, 44, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Back leg
    this.drawLimb(ctx, -5, -27 + p.bob, p.lLeg, 26, 11.5, hakama, outline, '#f2ede4');
    // Back arm (with dark tattoo bands)
    this.drawLimb(ctx, -7, -54 + p.bob, p.lArm, 24, 9.5, skin, outline, skin);

    // Torso — white sleeveless kimono + black obi sash
    ctx.save();
    ctx.translate(0, -28 + p.bob);
    ctx.rotate(p.bodyLean);

    ctx.fillStyle = kimono;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(-13, -31, 26, 33, 5);
    ctx.fill();
    ctx.stroke();

    // Crossed dark kimono lapel trim
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-6, -30);
    ctx.lineTo(8, -10);
    ctx.stroke();

    // Black obi sash belt
    ctx.fillStyle = '#09090b';
    ctx.fillRect(-13.5, -5, 27, 8);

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
    this.drawLimb(ctx, 5, -27 + p.bob, p.rLeg, 27, 12, hakama, outline, '#f2ede4');
    // Front arm with black tattoo ring bands
    ctx.save();
    ctx.translate(7, -53 + p.bob);
    ctx.rotate(p.rArm);
    ctx.fillStyle = skin;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-4.8, 0, 9.6, 25, 4.5);
    ctx.fill();
    ctx.stroke();
    if (!flash) {
      ctx.fillStyle = '#09090b';
      ctx.fillRect(-4.8, 6, 9.6, 3.2);
      ctx.fillRect(-4.8, 14, 9.6, 3.2);
    }
    ctx.restore();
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
    const bodyCol = flash
      ? '#ffffff'
      : kind === 'boss'
      ? '#120816'
      : kind === 'brute'
      ? '#18181f'
      : kind === 'crawler'
      ? '#0d261d'
      : kind === 'spitter'
      ? '#1e1033'
      : '#1a1129';
    const rimCol = flash
      ? '#ffffff'
      : kind === 'boss'
      ? '#ef4444'
      : kind === 'brute'
      ? '#f97316'
      : kind === 'crawler'
      ? '#22c55e'
      : kind === 'spitter'
      ? '#f59e0b'
      : '#a855f7';

    ctx.save();
    if (kind === 'flyhead') {
      const flap = Math.sin(this.time * 22 + f.id) * 14;
      ctx.translate(0, -24 + bob);
      // Fluttering cursed wings
      ctx.fillStyle = '#3b0764';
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

      // Jagged grinning maw & glowing violet eyes
      ctx.fillStyle = '#e879f9';
      ctx.beginPath();
      ctx.arc(6, -3, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(7, -3, 1.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f3e8ff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, 6);
      ctx.lineTo(12, 4);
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

      // Dorsal spikes
      ctx.fillStyle = rimCol;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 10 - 4, -12);
        ctx.lineTo(i * 10 + 1, -24);
        ctx.lineTo(i * 10 + 5, -12);
        ctx.closePath();
        ctx.fill();
      }
      // Three feral green eyes
      ctx.fillStyle = '#86efac';
      ctx.beginPath();
      ctx.arc(10, -4, 3, 0, Math.PI * 2);
      ctx.arc(16, -1, 2.2, 0, Math.PI * 2);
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

      // Giant glowing amber cyclops eye!
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.arc(6, -5, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(8, -5, 4, 0, Math.PI * 2);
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

  private drawMahitoRig(ctx: CanvasRenderingContext2D, f: FighterState, whiteFlash: boolean): void {
    const t = this.time;
    const moving = Math.abs(f.vx) > 35 && f.grounded;
    const legSwing = moving ? Math.sin(t * 14) * 0.45 : f.grounded ? 0.08 : 0.3;
    const bob = moving ? Math.abs(Math.sin(t * 14)) * -4 : Math.sin(t * 3.5) * -1.8;
    const attacking = f.activeMove !== null;

    ctx.save();
    ctx.translate(0, bob);

    // Legs (dark trousers)
    const drawLeg = (hipX: number, rot: number) => {
      ctx.save();
      ctx.translate(hipX, -28);
      ctx.rotate(rot);
      ctx.fillStyle = whiteFlash ? '#ffffff' : '#1e293b';
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-6, 0, 12, 27, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = whiteFlash ? '#ffffff' : '#0f172a';
      ctx.beginPath();
      ctx.ellipse(2, 27, 8, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    drawLeg(-7, -legSwing);
    drawLeg(7, legSwing);

    // Draped blue-black patched coat torso
    ctx.fillStyle = whiteFlash ? '#ffffff' : '#0f172a';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-15, -56);
    ctx.lineTo(15, -56);
    ctx.lineTo(19, -24);
    ctx.lineTo(-19, -24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner grey scarf collar
    ctx.fillStyle = whiteFlash ? '#ffffff' : '#334155';
    ctx.beginPath();
    ctx.ellipse(0, -56, 13, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Arm (morphs slightly larger / cyan glowing when attacking)
    const armRot = attacking ? -0.9 : moving ? -legSwing * 0.7 : 0.2;
    ctx.save();
    ctx.translate(10, -50);
    ctx.rotate(armRot);
    ctx.fillStyle = whiteFlash ? '#ffffff' : '#1e293b';
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-4, 0, 9, attacking ? 30 : 24, 4);
    ctx.fill();
    ctx.stroke();
    // Stitched pale hand
    ctx.fillStyle = attacking ? '#67e8f9' : '#cbd5e1';
    ctx.beginPath();
    ctx.arc(0.5, attacking ? 31 : 25, attacking ? 8.5 : 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Pale stitched head
    ctx.fillStyle = whiteFlash ? '#ffffff' : '#dbeafe';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(1, -69, 13.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Long periwinkle-grey hair flowing back
    ctx.fillStyle = whiteFlash ? '#ffffff' : '#94a3b8';
    ctx.beginPath();
    ctx.moveTo(-10, -76);
    ctx.quadraticCurveTo(-24, -68, -22, -46);
    ctx.lineTo(-10, -56);
    ctx.lineTo(-14, -38);
    ctx.lineTo(-3, -60);
    ctx.lineTo(13, -72);
    ctx.quadraticCurveTo(6, -87, -10, -76);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Signature facial stitch lines
    if (!whiteFlash) {
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-6, -65);
      ctx.lineTo(12, -62);
      ctx.moveTo(4, -78);
      ctx.lineTo(2, -59);
      ctx.stroke();
      // Heterochromatic gleam eyes
      ctx.fillStyle = '#0ea5e9';
      ctx.beginPath();
      ctx.arc(6.5, -70, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(10.5, -69.5, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawJogoRig(ctx: CanvasRenderingContext2D, f: FighterState, whiteFlash: boolean): void {
    const t = this.time;
    const moving = Math.abs(f.vx) > 35 && f.grounded;
    const legSwing = moving ? Math.sin(t * 13) * 0.4 : f.grounded ? 0.08 : 0.25;
    const bob = moving ? Math.abs(Math.sin(t * 13)) * -3.5 : Math.sin(t * 4) * -1.8;
    const attacking = f.activeMove !== null;

    ctx.save();
    ctx.translate(0, bob);

    // Legs (dark hakama pants)
    const drawLeg = (hipX: number, rot: number) => {
      ctx.save();
      ctx.translate(hipX, -24);
      ctx.rotate(rot);
      ctx.fillStyle = whiteFlash ? '#ffffff' : '#1c1917';
      ctx.strokeStyle = '#0c0a09';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-6.5, 0, 13, 23, 4);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };
    drawLeg(-6, -legSwing);
    drawLeg(6, legSwing);

    // Brown/charcoal high-collared monk cloak
    ctx.fillStyle = whiteFlash ? '#ffffff' : '#57534e';
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-16, -52);
    ctx.lineTo(16, -52);
    ctx.lineTo(20, -21);
    ctx.lineTo(-20, -21);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner amber scarf sash
    ctx.fillStyle = whiteFlash ? '#ffffff' : '#ea580c';
    ctx.fillRect(-13, -53, 26, 6);

    // Flaming arm
    ctx.save();
    ctx.translate(11, -46);
    ctx.rotate(attacking ? -1.1 : -0.2);
    ctx.fillStyle = whiteFlash ? '#ffffff' : '#44403c';
    ctx.beginPath();
    ctx.roundRect(-4, 0, 9, 22, 4);
    ctx.fill();
    if (attacking) {
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.arc(0.5, 22, 9 + Math.sin(t * 28) * 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(0.5, 22, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Mount Fuji volcano head!
    ctx.fillStyle = whiteFlash ? '#ffffff' : '#292524';
    ctx.strokeStyle = '#0c0a09';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-16, -54);
    ctx.lineTo(-9, -76);
    ctx.lineTo(9, -76);
    ctx.lineTo(16, -54);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing lava crater + fire plume on top
    const flicker = Math.sin(t * 22) * 3;
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(-7, -75);
    ctx.quadraticCurveTo(-2, -92 - flicker, 2, -82);
    ctx.quadraticCurveTo(6, -95 + flicker, 7, -75);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.ellipse(0, -75, 7.5, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Single iconic cyclops golden eye + black teeth grin
    if (!whiteFlash) {
      ctx.fillStyle = '#0c0a09';
      ctx.beginPath();
      ctx.ellipse(4, -64, 7.5, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(5, -64, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0c0a09';
      ctx.beginPath();
      ctx.arc(6.5, -64, 1.8, 0, Math.PI * 2);
      ctx.fill();
      // Jagged smile
      ctx.fillStyle = '#0c0a09';
      ctx.fillRect(-2, -57, 13, 3.2);
    }
    ctx.restore();
  }

  private drawHanamiRig(ctx: CanvasRenderingContext2D, f: FighterState, whiteFlash: boolean): void {
    const t = this.time;
    const moving = Math.abs(f.vx) > 35 && f.grounded;
    const legSwing = moving ? Math.sin(t * 11) * 0.35 : f.grounded ? 0.08 : 0.2;
    const bob = moving ? Math.abs(Math.sin(t * 11)) * -3 : Math.sin(t * 3) * -1.5;
    const attacking = f.activeMove !== null;

    ctx.save();
    ctx.translate(0, bob);

    // Tall sturdy root-armored legs
    const drawLeg = (hipX: number, rot: number) => {
      ctx.save();
      ctx.translate(hipX, -30);
      ctx.rotate(rot);
      ctx.fillStyle = whiteFlash ? '#ffffff' : '#e2e8f0';
      ctx.strokeStyle = '#14532d';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-7, 0, 14, 29, 4);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };
    drawLeg(-8, -legSwing);
    drawLeg(8, legSwing);

    // Broad muscular bark-and-bone torso
    ctx.fillStyle = whiteFlash ? '#ffffff' : '#f1f5f9';
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-20, -60);
    ctx.lineTo(20, -60);
    ctx.lineTo(14, -27);
    ctx.lineTo(-14, -27);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Draped forest-green waist sash
    ctx.fillStyle = whiteFlash ? '#ffffff' : '#166534';
    ctx.fillRect(-15, -35, 30, 10);

    // Left shoulder flower bud!
    ctx.fillStyle = '#4ade80';
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-17, -58, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#bbf7d0';
    ctx.beginPath();
    ctx.arc(-17, -58, 4.2, 0, Math.PI * 2);
    ctx.fill();

    // Vine-wrapped arm
    ctx.save();
    ctx.translate(14, -54);
    ctx.rotate(attacking ? -0.95 : 0.15);
    ctx.fillStyle = whiteFlash ? '#ffffff' : '#3f2e21';
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-5, 0, 11, 28, 4);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Pale horned skull-like head with wood antlers growing from eyes!
    ctx.fillStyle = whiteFlash ? '#ffffff' : '#f8fafc';
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(1, -72, 13, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Branching antler horns protruding forward/up
    ctx.strokeStyle = '#3f2e21';
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(4, -76);
    ctx.lineTo(14, -92);
    ctx.lineTo(20, -98);
    ctx.moveTo(11, -87);
    ctx.lineTo(4, -96);
    ctx.moveTo(-4, -77);
    ctx.lineTo(-10, -94);
    ctx.stroke();

    // Jaw line
    if (!whiteFlash) {
      ctx.strokeStyle = '#14532d';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-4, -64);
      ctx.lineTo(12, -64);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawDagonRig(ctx: CanvasRenderingContext2D, f: FighterState, whiteFlash: boolean): void {
    const t = this.time;
    const moving = Math.abs(f.vx) > 35 && f.grounded;
    const legSwing = moving ? Math.sin(t * 12) * 0.38 : f.grounded ? 0.08 : 0.22;
    const bob = moving ? Math.abs(Math.sin(t * 12)) * -3.5 : Math.sin(t * 3.8) * -2;
    const attacking = f.activeMove !== null;

    ctx.save();
    ctx.translate(0, bob);

    // Muscular coral-red legs
    const drawLeg = (hipX: number, rot: number) => {
      ctx.save();
      ctx.translate(hipX, -28);
      ctx.rotate(rot);
      ctx.fillStyle = whiteFlash ? '#ffffff' : '#991b1b';
      ctx.strokeStyle = '#082f49';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-7, 0, 14, 27, 5);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };
    drawLeg(-8, -legSwing);
    drawLeg(8, legSwing);

    // Broad muscular crimson sea-curse torso
    ctx.fillStyle = whiteFlash ? '#ffffff' : '#dc2626';
    ctx.strokeStyle = '#082f49';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-21, -58);
    ctx.lineTo(21, -58);
    ctx.lineTo(15, -26);
    ctx.lineTo(-15, -26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sea-foam shoulder ridge / pectoral accent
    ctx.fillStyle = whiteFlash ? '#ffffff' : '#fca5a5';
    ctx.beginPath();
    ctx.ellipse(0, -49, 13, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Dark teal waist wrap
    ctx.fillStyle = whiteFlash ? '#ffffff' : '#0c4a6e';
    ctx.fillRect(-16, -34, 32, 9);

    // Arm surging with water energy
    ctx.save();
    ctx.translate(15, -52);
    ctx.rotate(attacking ? -1.0 : 0.2);
    ctx.fillStyle = whiteFlash ? '#ffffff' : '#dc2626';
    ctx.strokeStyle = '#082f49';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-5, 0, 11, 26, 5);
    ctx.fill();
    ctx.stroke();
    if (attacking) {
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(1, 27, 8 + Math.sin(t * 25) * 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Iconic Cthulhu / Octopus head with trailing face tentacles!
    ctx.fillStyle = whiteFlash ? '#ffffff' : '#ef4444';
    ctx.strokeStyle = '#082f49';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, -72, 16, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Wiggling facial tentacles
    const sway = Math.sin(t * 9) * 3;
    ctx.strokeStyle = whiteFlash ? '#ffffff' : '#b91c1c';
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(4, -62);
    ctx.quadraticCurveTo(8 + sway, -53, 5 + sway, -44);
    ctx.moveTo(10, -64);
    ctx.quadraticCurveTo(16 - sway, -55, 13 - sway, -47);
    ctx.moveTo(-2, -62);
    ctx.quadraticCurveTo(-5 + sway, -53, -3, -46);
    ctx.stroke();

    // Deep-sea glowing golden eyes
    if (!whiteFlash) {
      ctx.fillStyle = '#082f49';
      ctx.beginPath();
      ctx.ellipse(6, -73, 5.2, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(7, -73, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.arc(8, -74, 1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawTodoRig(ctx: CanvasRenderingContext2D, f: FighterState, whiteFlash: boolean): void {
    const t = this.time;
    const moving = Math.abs(f.vx) > 35 && f.grounded;
    const legSwing = moving ? Math.sin(t * 13) * 0.42 : f.grounded ? 0.08 : 0.25;
    const bob = moving ? Math.abs(Math.sin(t * 13)) * -4 : Math.sin(t * 4) * -2;
    const clapping = f.activeMove === 'nspecial' || f.activeMove === 'final';
    const attacking = f.activeMove !== null;

    ctx.save();
    ctx.translate(0, bob);

    // Heavy baggy martial pants legs
    const drawLeg = (hipX: number, rot: number) => {
      ctx.save();
      ctx.translate(hipX, -30);
      ctx.rotate(rot);
      ctx.fillStyle = whiteFlash ? '#ffffff' : '#1e1b4b';
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-8, 0, 16, 28, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = whiteFlash ? '#ffffff' : '#f1f5f9';
      ctx.fillRect(-7, 23, 14, 6);
      ctx.restore();
    };
    drawLeg(-9, -legSwing);
    drawLeg(9, legSwing);

    // Massive muscular bare torso
    ctx.fillStyle = whiteFlash ? '#ffffff' : '#e0a97f';
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-22, -62);
    ctx.lineTo(22, -62);
    ctx.lineTo(15, -28);
    ctx.lineTo(-15, -28);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Chest & ab definition lines
    if (!whiteFlash) {
      ctx.strokeStyle = '#a1623b';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-12, -50);
      ctx.lineTo(12, -50);
      ctx.moveTo(0, -56);
      ctx.lineTo(0, -34);
      ctx.stroke();
    }

    // Crimson & gold waist sash
    ctx.fillStyle = whiteFlash ? '#ffffff' : '#be123c';
    ctx.fillRect(-16, -34, 32, 9);
    ctx.fillStyle = whiteFlash ? '#ffffff' : '#facc15';
    ctx.fillRect(-4, -34, 8, 9);

    // Brawler arms (clapping with cyan Boogie Woogie spark!)
    const drawArm = (sx: number, rot: number) => {
      ctx.save();
      ctx.translate(sx, -56);
      ctx.rotate(rot);
      ctx.fillStyle = whiteFlash ? '#ffffff' : '#e0a97f';
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-6, 0, 12, 26, 5);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };
    if (clapping) {
      drawArm(-16, -0.9);
      drawArm(18, -0.95);
      // Glowing Boogie Woogie clap spark!
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.arc(14, -44, 11 + Math.sin(t * 40) * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(14, -44, 5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      drawArm(-19, attacking ? -0.35 : 0.25);
      drawArm(19, attacking ? -1.15 : -0.2);
    }

    // Head + signature face scar + topknot bun
    ctx.fillStyle = whiteFlash ? '#ffffff' : '#e0a97f';
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.arc(0, -75, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Dark hair + topknot bun
    ctx.fillStyle = whiteFlash ? '#ffffff' : '#18181b';
    ctx.beginPath();
    ctx.arc(0, -78, 13.5, Math.PI * 0.9, Math.PI * 2.1);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-8, -92, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (!whiteFlash) {
      // Diagonal scar across face
      ctx.strokeStyle = '#7f1d1d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(2, -80);
      ctx.lineTo(10, -71);
      ctx.stroke();
      // Determined brows + eye
      ctx.fillStyle = '#09090b';
      ctx.fillRect(3, -76, 6, 2.6);
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.arc(6, -73.5, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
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
}
