import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RANK_LABEL, SUIT_SYMBOL } from './blackjack-engine.js';

function drawCardFace(card) {
  const c = document.createElement('canvas');
  c.width = 192; c.height = 268;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fafaf9'; ctx.fillRect(0, 0, 192, 268);
  ctx.strokeStyle = '#d4d4d8'; ctx.lineWidth = 4; ctx.strokeRect(2, 2, 188, 264);
  ctx.fillStyle = card.suit === 'hearts' || card.suit === 'diamonds' ? '#dc2626' : '#18181b';
  const r = RANK_LABEL[card.rank], s = SUIT_SYMBOL[card.suit];
  ctx.font = '800 32px Inter, sans-serif'; ctx.textAlign = 'left'; ctx.fillText(r, 14, 38);
  ctx.font = '700 28px Inter, sans-serif'; ctx.fillText(s, 14, 68);
  ctx.font = '700 68px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(s, 96, 138);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function drawCardBack(canvas, style = { primary: '#064e3b', accent: '#fbbf24' }) {
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f8fafc'; ctx.fillRect(0, 0, 192, 268);
  ctx.fillStyle = style.primary; ctx.fillRect(10, 10, 172, 248);
  ctx.strokeStyle = style.accent; ctx.lineWidth = 3; ctx.strokeRect(18, 18, 156, 232);
  ctx.fillStyle = style.accent; ctx.font = '800 44px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('♠', 96, 134);
}

export class BlackjackRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    this.camera.position.set(0, 6.6, 5.4);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true; this.controls.enablePan = false;
    this.controls.minDistance = 4; this.controls.maxDistance = 13; this.controls.maxPolarAngle = Math.PI / 2.25;

    this.scene.add(new THREE.HemisphereLight(0xfef3c7, 0x0f172a, 0.85));
    const key = new THREE.DirectionalLight(0xfffbeb, 1.8); key.position.set(4, 10, 6); key.castShadow = true;
    this.scene.add(key);

    this.backCanvas = document.createElement('canvas'); this.backCanvas.width = 192; this.backCanvas.height = 268;
    drawCardBack(this.backCanvas);
    this.backTex = new THREE.CanvasTexture(this.backCanvas); this.backTex.colorSpace = THREE.SRGBColorSpace;
    this.faceCache = new Map();
    this.cardsGroup = new THREE.Group();
    this.scene.add(this.cardsGroup);

    this.feltMat = new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.85 });
    this.railMat = new THREE.MeshStandardMaterial({ color: 0x1e1410, roughness: 0.45 });
    this.trimMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.3, metalness: 0.65 });

    const base = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.6, 0.3, 48), this.railMat); base.position.y = -0.18; base.receiveShadow = true; this.scene.add(base);
    const trim = new THREE.Mesh(new THREE.TorusGeometry(4.25, 0.06, 12, 48), this.trimMat); trim.rotation.x = Math.PI / 2; trim.position.y = -0.02; this.scene.add(trim);
    const felt = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 0.06, 48), this.feltMat); felt.position.y = -0.03; felt.receiveShadow = true; this.scene.add(felt);
    this.resize();
  }

  setTableTheme(t) { if (!t) return; this.feltMat.color.setHex(t.felt); this.railMat.color.setHex(t.rail); this.trimMat.color.setHex(t.trim); }
  setCardBack(s) { if (!s) return; drawCardBack(this.backCanvas, s); this.backTex.needsUpdate = true; }

  _makeCard(card, faceUp) {
    const key = `${card.rank}-${card.suit}`;
    if (!this.faceCache.has(key)) this.faceCache.set(key, drawCardFace(card));
    const geo = new THREE.BoxGeometry(0.78, 0.016, 1.1);
    const side = new THREE.MeshStandardMaterial({ color: 0xe2e8f0 });
    const top = new THREE.MeshStandardMaterial({ map: faceUp ? this.faceCache.get(key) : this.backTex, roughness: 0.35 });
    const bot = new THREE.MeshStandardMaterial({ map: this.backTex, roughness: 0.35 });
    const m = new THREE.Mesh(geo, [side, side, top, bot, side, side]);
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }

  sync(game) {
    this.cardsGroup.clear();
    const revealDealer = game.phase === 'over';
    game.dealer.forEach((c, i) => {
      const m = this._makeCard(c, revealDealer || i === 0);
      m.position.set((i - (game.dealer.length - 1) / 2) * 0.88, 0.02 + i * 0.002, -1.45);
      this.cardsGroup.add(m);
    });
    game.player.forEach((c, i) => {
      const m = this._makeCard(c, true);
      m.position.set((i - (game.player.length - 1) / 2) * 0.88, 0.02 + i * 0.002, 1.45);
      this.cardsGroup.add(m);
    });
  }

  resize() {
    const p = this.canvas.parentElement;
    if (!p || !p.clientWidth || !p.clientHeight) return;
    this.camera.aspect = p.clientWidth / p.clientHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(p.clientWidth, p.clientHeight, false);
  }

  renderLoop() {
    const tick = () => { requestAnimationFrame(tick); this.controls.update(); this.renderer.render(this.scene, this.camera); };
    requestAnimationFrame(tick);
  }
}
