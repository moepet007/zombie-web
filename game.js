// ============================================================
// Zombie Shooter — Web Edition (Phaser 3)
// ============================================================

// ----- Level Configs -----
const LEVELS = [
    { number: 1, name: "Graveyard Shift", timeLimit: 45, targetCount: 10,
      spawnInterval: [1.2, 1.8], visibleDuration: [1.8, 2.4],
      pointsPerHit: 100, pointsPerMiss: -10, ateaCount: 0, ateaSpawnInterval: [3, 6],
      invaderWave: null, hasLaserCannon: false, maxEscapedZombies: 0 },
    { number: 2, name: "Moonlight Mob", timeLimit: 45, targetCount: 14,
      spawnInterval: [1.0, 1.5], visibleDuration: [1.6, 2.2],
      pointsPerHit: 100, pointsPerMiss: -15, ateaCount: 2, ateaSpawnInterval: [8, 15],
      invaderWave: null, hasLaserCannon: false, maxEscapedZombies: 0 },
    { number: 3, name: "Crypt Crawlers", timeLimit: 50, targetCount: 18,
      spawnInterval: [0.9, 1.3], visibleDuration: [1.4, 2.0],
      pointsPerHit: 125, pointsPerMiss: -20, ateaCount: 3, ateaSpawnInterval: [6, 12],
      invaderWave: null, hasLaserCannon: false, maxEscapedZombies: 8 },
    { number: 4, name: "Bone Yard", timeLimit: 50, targetCount: 22,
      spawnInterval: [0.8, 1.2], visibleDuration: [1.2, 1.8],
      pointsPerHit: 125, pointsPerMiss: -25, ateaCount: 4, ateaSpawnInterval: [5, 10],
      invaderWave: { rows: 2, cols: 3, speed: 60, pointsPerHit: 150 },
      hasLaserCannon: false, maxEscapedZombies: 7 },
    { number: 5, name: "Midnight Horde", timeLimit: 55, targetCount: 26,
      spawnInterval: [0.7, 1.1], visibleDuration: [1.1, 1.6],
      pointsPerHit: 150, pointsPerMiss: -30, ateaCount: 5, ateaSpawnInterval: [5, 9],
      invaderWave: { rows: 2, cols: 4, speed: 70, pointsPerHit: 175 },
      hasLaserCannon: false, maxEscapedZombies: 6 },
    { number: 6, name: "Rising Dead", timeLimit: 55, targetCount: 30,
      spawnInterval: [0.6, 1.0], visibleDuration: [1.0, 1.5],
      pointsPerHit: 150, pointsPerMiss: -35, ateaCount: 6, ateaSpawnInterval: [4, 8],
      invaderWave: { rows: 2, cols: 5, speed: 80, pointsPerHit: 175 },
      hasLaserCannon: true, maxEscapedZombies: 5 },
    { number: 7, name: "Unholy Ground", timeLimit: 60, targetCount: 36,
      spawnInterval: [0.5, 0.9], visibleDuration: [0.9, 1.3],
      pointsPerHit: 175, pointsPerMiss: -40, ateaCount: 7, ateaSpawnInterval: [4, 7],
      invaderWave: { rows: 3, cols: 5, speed: 90, pointsPerHit: 200 },
      hasLaserCannon: true, maxEscapedZombies: 4 },
    { number: 8, name: "Cemetery Chaos", timeLimit: 60, targetCount: 42,
      spawnInterval: [0.45, 0.8], visibleDuration: [0.8, 1.2],
      pointsPerHit: 175, pointsPerMiss: -45, ateaCount: 8, ateaSpawnInterval: [3.5, 6],
      invaderWave: { rows: 3, cols: 6, speed: 100, pointsPerHit: 200 },
      hasLaserCannon: true, maxEscapedZombies: 4 },
    { number: 9, name: "Swarm of the Dead", timeLimit: 60, targetCount: 50,
      spawnInterval: [0.4, 0.7], visibleDuration: [0.7, 1.0],
      pointsPerHit: 200, pointsPerMiss: -50, ateaCount: 10, ateaSpawnInterval: [3, 5],
      invaderWave: { rows: 3, cols: 7, speed: 110, pointsPerHit: 250 },
      hasLaserCannon: true, maxEscapedZombies: 3 },
    { number: 10, name: "Apocalypse", timeLimit: 60, targetCount: 60,
      spawnInterval: [0.3, 0.6], visibleDuration: [0.6, 0.9],
      pointsPerHit: 250, pointsPerMiss: -60, ateaCount: 12, ateaSpawnInterval: [2.5, 4.5],
      invaderWave: { rows: 4, cols: 8, speed: 130, pointsPerHit: 300 },
      hasLaserCannon: true, maxEscapedZombies: 2 },
];

function randRange(min, max) { return min + Math.random() * (max - min); }

// ----- Persistent State -----
const gameState = {
    unlockedLevel: parseInt(localStorage.getItem('zs_unlocked') || '1'),
    getHighScore(level) { return parseInt(localStorage.getItem(`zs_hi_${level}`) || '0'); },
    recordResult(level, score, completed) {
        const prev = this.getHighScore(level);
        if (score > prev) localStorage.setItem(`zs_hi_${level}`, score);
        if (completed && level >= this.unlockedLevel) {
            this.unlockedLevel = level + 1;
            localStorage.setItem('zs_unlocked', this.unlockedLevel);
        }
    }
};

// ----- Synth Audio -----
class SynthAudio {
    constructor() { this.ctx = null; }

    ensureContext() {
        if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        if (this.ctx.state === 'suspended') this.ctx.resume();
    }

    play(name) {
        this.ensureContext();
        const fn = this[`_${name}`];
        if (fn) fn.call(this);
    }

    _tone(freq, duration, volume, decay) {
        const ctx = this.ctx;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.frequency.value = freq;
        gain.gain.value = volume;
        if (decay) gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
        osc.connect(gain).connect(ctx.destination);
        osc.start(); osc.stop(ctx.currentTime + duration);
    }

    _sweep(startFreq, endFreq, duration, volume) {
        const ctx = this.ctx;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.frequency.value = startFreq;
        osc.frequency.linearRampToValueAtTime(endFreq, ctx.currentTime + duration);
        gain.gain.value = volume;
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
        osc.connect(gain).connect(ctx.destination);
        osc.start(); osc.stop(ctx.currentTime + duration);
    }

    _gunshot() { this._tone(120, 0.08, 0.5, true); }
    _hit() { this._tone(600, 0.10, 0.3, true); }
    _miss() { this._tone(200, 0.15, 0.2, true); }
    _levelup() { this._sweep(400, 900, 0.3, 0.3); }
    _invaderHit() { this._sweep(1200, 300, 0.12, 0.3); }
    _laser() { this._sweep(800, 1600, 0.08, 0.25); }

    _zombieEscape() {
        const ctx = this.ctx;
        const duration = 0.5;
        const osc1 = ctx.createOscillator(); osc1.frequency.value = 180;
        osc1.frequency.linearRampToValueAtTime(80, ctx.currentTime + duration);
        const osc2 = ctx.createOscillator(); osc2.frequency.value = 95;
        osc2.frequency.linearRampToValueAtTime(45, ctx.currentTime + duration);
        const gain = ctx.createGain(); gain.gain.value = 0.7;
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + duration);
        osc1.connect(gain); osc2.connect(gain); gain.connect(ctx.destination);
        osc1.start(); osc2.start();
        osc1.stop(ctx.currentTime + duration); osc2.stop(ctx.currentTime + duration);
    }

    _death() {
        const ctx = this.ctx;
        const duration = 1.2;
        [300, 180, 90].forEach((f, i) => {
            const osc = ctx.createOscillator();
            osc.frequency.value = f;
            osc.frequency.linearRampToValueAtTime(f * 0.3, ctx.currentTime + duration);
            const gain = ctx.createGain();
            gain.gain.value = [0.3, 0.25, 0.2][i] * 0.5;
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
            osc.connect(gain).connect(ctx.destination);
            osc.start(); osc.stop(ctx.currentTime + duration);
        });
    }

    _ateaScream() {
        const ctx = this.ctx;
        const duration = 0.8;
        const osc1 = ctx.createOscillator(); osc1.type = 'sawtooth';
        osc1.frequency.value = 600;
        osc1.frequency.linearRampToValueAtTime(1400, ctx.currentTime + 0.2);
        osc1.frequency.linearRampToValueAtTime(800, ctx.currentTime + duration);
        const osc2 = ctx.createOscillator(); osc2.type = 'square';
        osc2.frequency.value = 900;
        osc2.frequency.linearRampToValueAtTime(2000, ctx.currentTime + 0.2);
        osc2.frequency.linearRampToValueAtTime(1200, ctx.currentTime + duration);
        const gain = ctx.createGain(); gain.gain.value = 0.4;
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
        osc1.connect(gain); osc2.connect(gain); gain.connect(ctx.destination);
        osc1.start(); osc2.start();
        osc1.stop(ctx.currentTime + duration); osc2.stop(ctx.currentTime + duration);
    }
}

const audio = new SynthAudio();

// ----- Texture Generation -----
function createZombieTexture(scene, key, w, h) {
    const gfx = scene.make.graphics({ add: false });
    // Body
    gfx.fillStyle(0x3b2510); gfx.fillEllipse(w/2, h*0.67, w*0.5, h*0.45);
    // Arms
    gfx.fillStyle(0x739e59);
    gfx.fillEllipse(w*0.12, h*0.55, w*0.12, h*0.25);
    gfx.fillEllipse(w*0.88, h*0.55, w*0.12, h*0.25);
    // Head
    gfx.fillStyle(0x80ad61); gfx.fillEllipse(w/2, h*0.25, w*0.3, h*0.24);
    // Dark shading
    gfx.fillStyle(0x668c4d, 0.5); gfx.fillEllipse(w*0.38, h*0.25, w*0.2, h*0.24);
    // Eye sockets
    gfx.fillStyle(0x261e1a);
    gfx.fillEllipse(w*0.38, h*0.21, w*0.08, h*0.07);
    gfx.fillEllipse(w*0.62, h*0.21, w*0.08, h*0.07);
    // Pupils
    gfx.fillStyle(0xff4d1a);
    gfx.fillEllipse(w*0.38, h*0.21, w*0.04, h*0.04);
    gfx.fillEllipse(w*0.62, h*0.21, w*0.04, h*0.04);
    // Mouth
    gfx.lineStyle(2, 0x331a1a);
    gfx.beginPath();
    gfx.moveTo(w*0.3, h*0.34);
    gfx.lineTo(w*0.4, h*0.38); gfx.lineTo(w*0.5, h*0.33);
    gfx.lineTo(w*0.6, h*0.38); gfx.lineTo(w*0.7, h*0.34);
    gfx.strokePath();
    gfx.generateTexture(key, w, h);
    gfx.destroy();
}

function createAteaTexture(scene, key, w, h) {
    const gfx = scene.make.graphics({ add: false });
    gfx.fillStyle(0x4488ff, 0.8);
    gfx.fillCircle(w/2, h/2, w*0.4);
    gfx.fillStyle(0xffffff);
    gfx.fillCircle(w/2, h/2, w*0.15);
    gfx.generateTexture(key, w, h);
    gfx.destroy();
}

function createInvaderTexture(scene, key, w, h) {
    const gfx = scene.make.graphics({ add: false });
    const pattern = [
        [0,0,1,0,0,0,0,0,1,0,0],
        [0,0,0,1,0,0,0,1,0,0,0],
        [0,0,1,1,1,1,1,1,1,0,0],
        [0,1,1,0,1,1,1,0,1,1,0],
        [1,1,1,1,1,1,1,1,1,1,1],
        [1,0,1,1,1,1,1,1,1,0,1],
        [1,0,1,0,0,0,0,0,1,0,1],
        [0,0,0,1,1,0,1,1,0,0,0],
    ];
    const bw = w / 11, bh = h / 8;
    const colors = [0x44ff44, 0x44ddff, 0xff6644, 0xffff44];
    gfx.fillStyle(colors[Math.floor(Math.random() * colors.length)]);
    for (let r = 0; r < 8; r++)
        for (let c = 0; c < 11; c++)
            if (pattern[r][c]) gfx.fillRect(c * bw, r * bh, bw, bh);
    gfx.generateTexture(key, w, h);
    gfx.destroy();
}

function createCannonTexture(scene, key, w, h) {
    const gfx = scene.make.graphics({ add: false });
    gfx.fillStyle(0x888888);
    gfx.fillRect(w*0.2, h*0.5, w*0.6, h*0.5);
    gfx.fillStyle(0xaaaaaa);
    gfx.fillRect(w*0.4, 0, w*0.2, h*0.6);
    gfx.generateTexture(key, w, h);
    gfx.destroy();
}

// ============================================================
// MENU SCENE
// ============================================================
class MenuScene extends Phaser.Scene {
    constructor() { super('MenuScene'); }

    create() {
        const { width: W, height: H } = this.scale;
        this.cameras.main.setBackgroundColor('#0d1a0d');

        this.add.text(W/2, H*0.2, 'ZOMBIE\nSHOOTER', {
            fontSize: '48px', fontFamily: 'Arial Black, sans-serif',
            color: '#44ff44', align: 'center', stroke: '#000', strokeThickness: 4
        }).setOrigin(0.5);

        this.add.text(W/2, H*0.38, 'Web Edition', {
            fontSize: '18px', fontFamily: 'Arial', color: '#88aa88'
        }).setOrigin(0.5);

        this._button(W/2, H*0.55, 'PLAY', () => this.scene.start('LevelSelectScene'));
        this._button(W/2, H*0.68, 'HOW TO PLAY', () => {
            this.scene.start('HelpScene');
        });
    }

    _button(x, y, text, callback) {
        const btn = this.add.text(x, y, text, {
            fontSize: '28px', fontFamily: 'Arial Black, sans-serif',
            color: '#fff', backgroundColor: '#333', padding: { x: 30, y: 12 },
            align: 'center'
        }).setOrigin(0.5).setInteractive({ useHandCursor: true });
        btn.on('pointerover', () => btn.setStyle({ backgroundColor: '#555' }));
        btn.on('pointerout', () => btn.setStyle({ backgroundColor: '#333' }));
        btn.on('pointerup', callback);
    }
}

// ============================================================
// HELP SCENE
// ============================================================
class HelpScene extends Phaser.Scene {
    constructor() { super('HelpScene'); }

    create() {
        const { width: W, height: H } = this.scale;
        this.cameras.main.setBackgroundColor('#0d1a0d');

        this.add.text(W/2, H*0.1, 'HOW TO PLAY', {
            fontSize: '32px', fontFamily: 'Arial Black, sans-serif', color: '#44ff44'
        }).setOrigin(0.5);

        const lines = [
            'Tap/click zombies to shoot them!',
            '',
            'Blue circles are ATEA — DON\'T shoot them!',
            'Shooting Atea = instant death.',
            '',
            'From Level 3: Don\'t let zombies escape!',
            'From Level 4: Space invaders appear.',
            'From Level 6: Use the laser cannon for invaders.',
            '  Drag the cannon, release to fire.',
        ];

        this.add.text(W/2, H*0.5, lines.join('\n'), {
            fontSize: '16px', fontFamily: 'Arial', color: '#ccc',
            align: 'center', lineSpacing: 6
        }).setOrigin(0.5);

        const back = this.add.text(W/2, H*0.88, 'BACK', {
            fontSize: '24px', fontFamily: 'Arial Black, sans-serif',
            color: '#fff', backgroundColor: '#333', padding: { x: 30, y: 10 }
        }).setOrigin(0.5).setInteractive({ useHandCursor: true });
        back.on('pointerup', () => this.scene.start('MenuScene'));
    }
}

// ============================================================
// LEVEL SELECT SCENE
// ============================================================
class LevelSelectScene extends Phaser.Scene {
    constructor() { super('LevelSelectScene'); }

    create() {
        const { width: W, height: H } = this.scale;
        this.cameras.main.setBackgroundColor('#0d1a0d');

        this.add.text(W/2, 40, 'SELECT LEVEL', {
            fontSize: '28px', fontFamily: 'Arial Black, sans-serif', color: '#44ff44'
        }).setOrigin(0.5);

        const cols = 2, padX = 30, padY = 15;
        const btnW = (W - padX * 3) / cols;
        const startY = 90;

        LEVELS.forEach((lvl, i) => {
            const col = i % cols, row = Math.floor(i / cols);
            const x = padX + col * (btnW + padX) + btnW / 2;
            const y = startY + row * 70;
            const unlocked = lvl.number <= gameState.unlockedLevel;
            const hi = gameState.getHighScore(lvl.number);

            const bg = unlocked ? '#2a4a2a' : '#1a1a1a';
            const fg = unlocked ? '#fff' : '#555';

            const btn = this.add.text(x, y, `${lvl.number}. ${lvl.name}${hi > 0 ? `\nBest: ${hi}` : ''}`, {
                fontSize: '14px', fontFamily: 'Arial', color: fg,
                backgroundColor: bg, padding: { x: 10, y: 8 },
                align: 'center', fixedWidth: btnW
            }).setOrigin(0.5);

            if (unlocked) {
                btn.setInteractive({ useHandCursor: true });
                btn.on('pointerover', () => btn.setStyle({ backgroundColor: '#3a6a3a' }));
                btn.on('pointerout', () => btn.setStyle({ backgroundColor: bg }));
                btn.on('pointerup', () => this.scene.start('GameScene', { level: lvl }));
            }
        });

        const back = this.add.text(W/2, H - 40, 'BACK', {
            fontSize: '20px', fontFamily: 'Arial Black, sans-serif',
            color: '#fff', backgroundColor: '#333', padding: { x: 20, y: 8 }
        }).setOrigin(0.5).setInteractive({ useHandCursor: true });
        back.on('pointerup', () => this.scene.start('MenuScene'));
    }
}

// ============================================================
// GAME SCENE
// ============================================================
class GameplayScene extends Phaser.Scene {
    constructor() { super('GameScene'); }

    init(data) {
        this.config = data.level;
        this.score = 0;
        this.timeRemaining = this.config.timeLimit;
        this.spawnedCount = 0;
        this.nextSpawnTime = 0;
        this.activeTargets = [];
        this.isFinished = false;
        this.livesRemaining = this.config.maxEscapedZombies;

        this.ateaSpawnedCount = 0;
        this.nextAteaSpawnTime = 0;

        this.invaders = [];
        this.invaderDirection = 1;
        this.invaderDropping = false;

        this.cannon = null;
        this.isDragging = false;
        this.bolts = [];
    }

    create() {
        const { width: W, height: H } = this.scale;

        // Generate textures
        if (!this.textures.exists('zombie')) createZombieTexture(this, 'zombie', 80, 80);
        if (!this.textures.exists('atea')) createAteaTexture(this, 'atea', 60, 60);
        if (!this.textures.exists('invader')) createInvaderTexture(this, 'invader', 36, 36);
        if (!this.textures.exists('cannon')) createCannonTexture(this, 'cannon', 50, 40);

        this.drawBackground();

        // HUD
        this.scoreText = this.add.text(15, 15, 'Score: 0', {
            fontSize: '20px', fontFamily: 'Arial Black, sans-serif', color: '#fff'
        });
        this.timeText = this.add.text(W - 15, 15, '', {
            fontSize: '20px', fontFamily: 'Arial Black, sans-serif', color: '#fff'
        }).setOrigin(1, 0);
        this.levelText = this.add.text(W/2, 15, `Lvl ${this.config.number} — ${this.config.name}`, {
            fontSize: '16px', fontFamily: 'Arial Bold, sans-serif', color: '#fff'
        }).setOrigin(0.5, 0);

        this.livesText = this.add.text(15, 42, '', {
            fontSize: '18px', fontFamily: 'Arial Black, sans-serif', color: '#ff6655'
        });
        if (this.livesRemaining > 0) {
            this.livesText.setText(`\u{1F480} ${this.livesRemaining} left`);
            this.showBanner(`Watch your lives! Don't let ${this.livesRemaining} zombies escape!`);
        }

        // Spawn area
        this.spawnArea = { x: 50, y: H * 0.35, w: W - 100, h: H * 0.35 };

        // Invader wave
        if (this.config.invaderWave) this.createInvaderWave();

        // Laser cannon
        if (this.config.hasLaserCannon) this.createCannon();

        // Input
        this.input.on('pointerdown', (ptr) => this.handlePointerDown(ptr));
        this.input.on('pointermove', (ptr) => this.handlePointerMove(ptr));
        this.input.on('pointerup', (ptr) => this.handlePointerUp(ptr));

        this.nextSpawnTime = this.time.now + randRange(...this.config.spawnInterval) * 1000;
        if (this.config.ateaCount > 0)
            this.nextAteaSpawnTime = this.time.now + randRange(...this.config.ateaSpawnInterval) * 1000;
    }

    drawBackground() {
        const { width: W, height: H } = this.scale;
        const gfx = this.add.graphics();

        // Sky gradient
        for (let i = 0; i < H; i++) {
            const t = i / H;
            const r = Math.floor(Phaser.Math.Interpolation.Linear([20, 30, 13], t));
            const g = Math.floor(Phaser.Math.Interpolation.Linear([38, 15, 5], t));
            const b = Math.floor(Phaser.Math.Interpolation.Linear([25, 64, 38], t));
            gfx.fillStyle(Phaser.Display.Color.GetColor(r, g, b));
            gfx.fillRect(0, i, W, 1);
        }

        // Moon
        gfx.fillStyle(0xf2ebb0); gfx.fillCircle(W * 0.8, H * 0.12, 25);
        gfx.fillStyle(0xffffd9, 0.08); gfx.fillCircle(W * 0.8, H * 0.12, 45);

        // Stars
        for (let i = 0; i < 25; i++) {
            gfx.fillStyle(0xffffff, Math.random() * 0.5 + 0.3);
            gfx.fillCircle(Math.random() * W, Math.random() * H * 0.4, Math.random() + 0.5);
        }

        // Ground
        gfx.fillStyle(0x2e401e); gfx.fillRect(0, H * 0.7, W, H * 0.3);

        // Tombstones
        for (let i = 0; i < 6; i++) {
            const sw = randRange(18, 32), sh = randRange(20, 40);
            const sx = randRange(30, W - 30), sy = randRange(H * 0.65, H * 0.85);
            gfx.fillStyle(0x808078); gfx.fillRoundedRect(sx - sw/2, sy - sh, sw, sh, sw * 0.2);
            this.add.text(sx, sy - sh * 0.6, 'RIP', {
                fontSize: '7px', fontFamily: 'Arial', color: '#4d4d4d'
            }).setOrigin(0.5);
        }

        // Fog
        for (let i = 0; i < 5; i++) {
            gfx.fillStyle(0xcccccc, 0.03);
            gfx.fillCircle(Math.random() * W, randRange(H * 0.65, H * 0.85), randRange(30, 60));
        }
    }

    // ----- Spawning -----

    spawnZombie() {
        const area = this.spawnArea;
        let x, y, tooClose;
        for (let attempt = 0; attempt < 20; attempt++) {
            x = randRange(area.x + 40, area.x + area.w - 40);
            y = randRange(area.y, area.y + area.h);
            tooClose = this.activeTargets.some(t =>
                t.active && Phaser.Math.Distance.Between(t.x, t.y, x, y) < 90);
            if (!tooClose) break;
        }
        if (tooClose) return;

        const zombie = this.add.image(x, y, 'zombie').setScale(0).setAlpha(0);
        zombie.isAlive = true;
        zombie.isAteaTarget = false;
        this.activeTargets.push(zombie);
        this.spawnedCount++;

        const visible = randRange(...this.config.visibleDuration) * 1000;

        this.tweens.add({
            targets: zombie, scaleX: 1, scaleY: 1, alpha: 1, duration: 150,
            onComplete: () => {
                this.time.delayedCall(visible, () => {
                    if (!zombie.isAlive || !zombie.active) return;
                    this.tweens.add({
                        targets: zombie, scaleX: 0.5, scaleY: 0.5, alpha: 0, duration: 150,
                        onComplete: () => {
                            if (zombie.isAlive) {
                                zombie.isAlive = false;
                                this.zombieEscaped();
                            }
                            zombie.destroy();
                        }
                    });
                });
            }
        });
    }

    spawnAtea() {
        const { width: W, height: H } = this.scale;
        const x = randRange(80, W - 80);
        const y = randRange(H * 0.35, H * 0.65);

        const atea = this.add.image(x, y, 'atea').setScale(0).setAlpha(0);
        atea.isAlive = true;
        atea.isAteaTarget = true;
        this.activeTargets.push(atea);
        this.ateaSpawnedCount++;

        const label = this.add.text(x, y, 'atea', {
            fontSize: '12px', fontFamily: 'Arial Bold', color: '#fff'
        }).setOrigin(0.5);
        atea.label = label;

        const visible = randRange(...this.config.visibleDuration) * 1000;

        this.tweens.add({
            targets: [atea, label], scaleX: 1, scaleY: 1, alpha: 1, duration: 200,
            onComplete: () => {
                // Wandering from level 5+
                if (this.config.number >= 5) {
                    this.tweens.add({
                        targets: atea,
                        x: { value: () => randRange(80, W - 80), duration: randRange(1000, 2000) },
                        y: { value: () => randRange(H * 0.35, H * 0.65), duration: randRange(1000, 2000) },
                        repeat: -1, yoyo: false,
                        onUpdate: () => { if (atea.label) { atea.label.x = atea.x; atea.label.y = atea.y; } }
                    });
                }

                this.time.delayedCall(visible, () => {
                    if (!atea.active) return;
                    this.tweens.add({
                        targets: [atea, label], alpha: 0, scaleX: 0.5, scaleY: 0.5, duration: 200,
                        onComplete: () => { atea.destroy(); label.destroy(); }
                    });
                });
            }
        });
    }

    // ----- Invaders -----

    createInvaderWave() {
        const { width: W, height: H } = this.scale;
        const cfg = this.config.invaderWave;
        const spacing = 44;
        const startX = W / 2 - (cfg.cols - 1) * spacing / 2;
        const startY = H * 0.12;

        for (let r = 0; r < cfg.rows; r++) {
            for (let c = 0; c < cfg.cols; c++) {
                const inv = this.add.image(startX + c * spacing, startY + r * spacing, 'invader');
                inv.isAlive = true;
                this.invaders.push(inv);
            }
        }
    }

    updateInvaders(delta) {
        if (!this.config.invaderWave || this.invaders.length === 0) return;
        const alive = this.invaders.filter(i => i.isAlive);
        if (alive.length === 0) return;

        const speed = this.config.invaderWave.speed;
        const dx = speed * (delta / 1000) * this.invaderDirection;
        const { width: W } = this.scale;

        let hitEdge = false;
        alive.forEach(inv => {
            inv.x += dx;
            if (inv.x < 30 || inv.x > W - 30) hitEdge = true;
        });

        if (hitEdge) {
            this.invaderDirection *= -1;
            alive.forEach(inv => inv.y += 20);
        }
    }

    // ----- Laser Cannon -----

    createCannon() {
        const { width: W, height: H } = this.scale;
        this.cannon = this.add.image(W / 2, H - 30, 'cannon').setDepth(10);
    }

    fireCannon() {
        if (!this.cannon || !this.config.invaderWave) return;
        audio.play('laser');

        const bolt = this.add.rectangle(this.cannon.x, this.cannon.y - 25, 4, 16, 0x00ff00).setDepth(9);
        this.bolts.push(bolt);
    }

    updateBolts(delta) {
        const speed = 600 * (delta / 1000);
        this.bolts = this.bolts.filter(bolt => {
            bolt.y -= speed;
            if (bolt.y < -20) { bolt.destroy(); return false; }

            for (const inv of this.invaders) {
                if (!inv.isAlive) continue;
                if (Phaser.Math.Distance.Between(bolt.x, bolt.y, inv.x, inv.y) < 24) {
                    inv.isAlive = false;
                    audio.play('invaderHit');
                    this.score += this.config.invaderWave.pointsPerHit;
                    this.scoreText.setText(`Score: ${this.score}`);
                    this.tweens.add({
                        targets: inv, alpha: 0, scaleX: 0, scaleY: 0, duration: 150,
                        onComplete: () => inv.destroy()
                    });
                    bolt.destroy();
                    return false;
                }
            }
            return true;
        });
    }

    // ----- Input -----

    handlePointerDown(ptr) {
        if (this.isFinished) return;

        const { height: H } = this.scale;

        // Cannon zone
        if (this.cannon && ptr.y > H - 80) {
            this.isDragging = true;
            this.cannon.x = Phaser.Math.Clamp(ptr.x, 30, this.scale.width - 30);
            return;
        }

        audio.play('gunshot');

        // Check atea first
        for (const target of this.activeTargets) {
            if (!target.active || !target.isAlive || !target.isAteaTarget) continue;
            if (Phaser.Math.Distance.Between(ptr.x, ptr.y, target.x, target.y) < 35) {
                target.isAlive = false;
                if (target.label) target.label.destroy();
                target.destroy();
                this.ateaDeath();
                return;
            }
        }

        // Check zombies
        for (const target of this.activeTargets) {
            if (!target.active || !target.isAlive || target.isAteaTarget) continue;
            if (Phaser.Math.Distance.Between(ptr.x, ptr.y, target.x, target.y) < 45) {
                target.isAlive = false;
                audio.play('hit');
                this.score += this.config.pointsPerHit;
                this.scoreText.setText(`Score: ${this.score}`);
                this.tweens.add({
                    targets: target, scaleX: 0.3, scaleY: 0.3, alpha: 0, y: target.y + 40,
                    duration: 200, onComplete: () => target.destroy()
                });
                return;
            }
        }

        // Check invaders (only without cannon)
        if (!this.cannon) {
            for (const inv of this.invaders) {
                if (!inv.isAlive) continue;
                if (Phaser.Math.Distance.Between(ptr.x, ptr.y, inv.x, inv.y) < 22) {
                    inv.isAlive = false;
                    audio.play('invaderHit');
                    this.score += this.config.invaderWave.pointsPerHit;
                    this.scoreText.setText(`Score: ${this.score}`);
                    this.tweens.add({
                        targets: inv, alpha: 0, scaleX: 0, scaleY: 0, duration: 150,
                        onComplete: () => inv.destroy()
                    });
                    return;
                }
            }
        }

        // Miss
        audio.play('miss');
        this.score += this.config.pointsPerMiss;
        this.scoreText.setText(`Score: ${this.score}`);
    }

    handlePointerMove(ptr) {
        if (this.isDragging && this.cannon) {
            this.cannon.x = Phaser.Math.Clamp(ptr.x, 30, this.scale.width - 30);
        }
    }

    handlePointerUp(ptr) {
        if (this.isDragging) {
            this.isDragging = false;
            this.fireCannon();
        }
    }

    // ----- Lives -----

    zombieEscaped() {
        if (this.isFinished || this.livesRemaining <= 0) return;
        this.livesRemaining--;
        this.livesText.setText(`\u{1F480} ${this.livesRemaining} left`);
        audio.play('zombieEscape');

        // Flash lives text
        this.tweens.add({
            targets: this.livesText, scaleX: 1.3, scaleY: 1.3, duration: 100,
            yoyo: true
        });

        if (this.livesRemaining <= 0) this.zombieDeath();
    }

    zombieDeath() {
        if (this.isFinished) return;
        this.isFinished = true;
        audio.play('death');

        const { width: W, height: H } = this.scale;
        const overlay = this.add.rectangle(W/2, H/2, W, H, 0xff0000, 0).setDepth(100);
        this.tweens.add({
            targets: overlay, alpha: 0.7, duration: 150, yoyo: true,
            repeat: 1, hold: 100,
            onComplete: () => overlay.destroy()
        });

        const label = this.add.text(W/2, H/2, 'TOO MANY ESCAPED!', {
            fontSize: '28px', fontFamily: 'Arial Black, sans-serif', color: '#ff0000',
            stroke: '#000', strokeThickness: 3
        }).setOrigin(0.5).setDepth(101).setAlpha(0);
        this.tweens.add({ targets: label, alpha: 1, duration: 300 });

        this.time.delayedCall(2000, () => this.endGame(false));
    }

    ateaDeath() {
        if (this.isFinished) return;
        this.isFinished = true;
        audio.play('ateaScream');

        const { width: W, height: H } = this.scale;
        const overlay = this.add.rectangle(W/2, H/2, W, H, 0xff0000, 0).setDepth(100);
        this.tweens.add({
            targets: overlay, alpha: 0.6, duration: 100, yoyo: true,
            hold: 200, onComplete: () => overlay.destroy()
        });

        const label = this.add.text(W/2, H/2, "DON'T SHOOT ATEA!", {
            fontSize: '28px', fontFamily: 'Arial Black, sans-serif', color: '#ff0000',
            stroke: '#000', strokeThickness: 3
        }).setOrigin(0.5).setDepth(101).setAlpha(0);
        this.tweens.add({ targets: label, alpha: 1, duration: 200 });

        this.time.delayedCall(1500, () => this.endGame(false));
    }

    // ----- Banner -----

    showBanner(text) {
        const { width: W, height: H } = this.scale;
        const label = this.add.text(W/2, H * 0.28, text, {
            fontSize: '18px', fontFamily: 'Arial Bold, sans-serif',
            color: '#ffd94d', stroke: '#000', strokeThickness: 2, align: 'center'
        }).setOrigin(0.5).setAlpha(0).setDepth(50);

        this.tweens.add({
            targets: label, alpha: 1, duration: 300,
            onComplete: () => {
                this.time.delayedCall(2000, () => {
                    this.tweens.add({
                        targets: label, alpha: 0, duration: 500,
                        onComplete: () => label.destroy()
                    });
                });
            }
        });
    }

    // ----- Game Loop -----

    update(time, delta) {
        if (this.isFinished) return;

        // Timer
        this.timeRemaining -= delta / 1000;
        this.timeText.setText(`⏱ ${Math.max(0, this.timeRemaining).toFixed(1)}`);

        // Spawn zombies
        if (time >= this.nextSpawnTime && this.spawnedCount < this.config.targetCount) {
            this.spawnZombie();
            this.nextSpawnTime = time + randRange(...this.config.spawnInterval) * 1000;
        }

        // Spawn atea
        if (this.config.ateaCount > 0 && this.ateaSpawnedCount < this.config.ateaCount) {
            if (time >= this.nextAteaSpawnTime) {
                this.spawnAtea();
                this.nextAteaSpawnTime = time + randRange(...this.config.ateaSpawnInterval) * 1000;
            }
        }

        // Update invaders
        this.updateInvaders(delta);
        this.updateBolts(delta);

        // Clean up destroyed targets
        this.activeTargets = this.activeTargets.filter(t => t.active);

        // End conditions
        const outOfTime = this.timeRemaining <= 0;
        const zombiesDone = this.spawnedCount >= this.config.targetCount &&
                           this.activeTargets.filter(t => !t.isAteaTarget).length === 0;
        const invadersDone = !this.config.invaderWave ||
                            this.invaders.filter(i => i.isAlive).length === 0;

        if (outOfTime || (zombiesDone && invadersDone)) {
            this.endGame(zombiesDone && invadersDone && !outOfTime);
        }
    }

    endGame(completed) {
        if (this.isFinished && !completed) {
            // Already finishing from death
        } else {
            this.isFinished = true;
            if (completed) audio.play('levelup');
        }

        gameState.recordResult(this.config.number, this.score, completed);

        this.time.delayedCall(completed ? 600 : 100, () => {
            this.scene.start('ScoreScene', {
                level: this.config,
                score: this.score,
                completed
            });
        });
    }
}

// ============================================================
// SCORE SCENE
// ============================================================
class ScoreScene extends Phaser.Scene {
    constructor() { super('ScoreScene'); }

    init(data) {
        this.level = data.level;
        this.finalScore = data.score;
        this.completed = data.completed;
    }

    create() {
        const { width: W, height: H } = this.scale;
        this.cameras.main.setBackgroundColor('#0a0000');

        this.add.text(W/2, H*0.15, this.completed ? 'LEVEL COMPLETE' : "GAME OVER", {
            fontSize: '32px', fontFamily: 'Arial Black, sans-serif',
            color: this.completed ? '#44ff44' : '#ff6644'
        }).setOrigin(0.5);

        this.add.text(W/2, H*0.28, `Level ${this.level.number} — ${this.level.name}`, {
            fontSize: '16px', fontFamily: 'Arial', color: '#aaa'
        }).setOrigin(0.5);

        this.add.text(W/2, H*0.40, `${this.finalScore}`, {
            fontSize: '64px', fontFamily: 'Arial Black, sans-serif', color: '#fff'
        }).setOrigin(0.5);

        const hi = gameState.getHighScore(this.level.number);
        const isNewBest = this.finalScore > 0 && this.finalScore >= hi;
        this.add.text(W/2, H*0.50, isNewBest ? 'NEW BEST!' : `Best: ${hi}`, {
            fontSize: '14px', fontFamily: 'Arial Bold', color: isNewBest ? '#ffff00' : '#888'
        }).setOrigin(0.5);

        // Buttons
        this._button(W/2, H*0.64, 'RETRY', '#aa3333',
            () => this.scene.start('GameScene', { level: this.level }));

        if (this.completed) {
            const next = LEVELS.find(l => l.number === this.level.number + 1);
            if (next) {
                this._button(W/2, H*0.74, 'NEXT LEVEL', '#33aa33',
                    () => this.scene.start('GameScene', { level: next }));
            }
        }

        this._button(W/2, H*0.84, 'MAIN MENU', '#555555',
            () => this.scene.start('MenuScene'));
    }

    _button(x, y, text, color, callback) {
        const btn = this.add.text(x, y, text, {
            fontSize: '22px', fontFamily: 'Arial Black, sans-serif',
            color: '#fff', backgroundColor: color, padding: { x: 25, y: 10 },
            align: 'center'
        }).setOrigin(0.5).setInteractive({ useHandCursor: true });
        btn.on('pointerup', callback);
    }
}

// ============================================================
// PHASER CONFIG
// ============================================================
const config = {
    type: Phaser.AUTO,
    scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
        width: 390,
        height: 844,
    },
    backgroundColor: '#000000',
    scene: [MenuScene, HelpScene, LevelSelectScene, GameplayScene, ScoreScene],
    input: { activePointers: 2 },
};

const game = new Phaser.Game(config);
