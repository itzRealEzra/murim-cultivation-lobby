import Phaser from "phaser";
import farRidgeUrl from "./assets/far-ridge.webp";
import midForestUrl from "./assets/mid-forest.webp";
import foregroundTerraceUrl from "./assets/foreground-terrace.webp";
import "./style.css";

const savedPanKey = "cloud-veil-lobby-pan-v1";
const landscapeRatio = 3;

type ParallaxLayer = {
  image: Phaser.GameObjects.Image;
  factor: number;
};

type AmbientCloud = {
  image: Phaser.GameObjects.Image;
  worldXRatio: number;
  yRatio: number;
  widthRatio: number;
  factor: number;
  phase: number;
  speed: number;
  drift: number;
};

type StructureSite = {
  container: Phaser.GameObjects.Container;
  worldXRatio: number;
};

const futureStructures = [
  { name: "SPIRIT HERB GARDEN", worldXRatio: 1.2 },
  { name: "SWORD HALL", worldXRatio: 2.2 },
  { name: "ALCHEMY PAVILION", worldXRatio: 3.2 },
] as const;

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

function createCloudTexture(scene: Phaser.Scene): void {
  const textureKey = "lobby-soft-cloud";
  if (scene.textures.exists(textureKey)) return;

  const texture = scene.textures.createCanvas(textureKey, 512, 220);
  if (!texture) throw new Error("The ambient cloud texture could not be created.");

  const context = texture.context;
  context.clearRect(0, 0, 512, 220);

  const drawSoftBlob = (
    x: number,
    y: number,
    radiusX: number,
    radiusY: number,
    core: string,
    edge: string,
  ): void => {
    context.save();
    context.translate(x, y);
    context.scale(radiusX, radiusY);
    const gradient = context.createRadialGradient(0, 0, 0, 0, 0, 1);
    gradient.addColorStop(0, core);
    gradient.addColorStop(0.48, edge);
    gradient.addColorStop(1, "rgba(210, 232, 232, 0)");
    context.fillStyle = gradient;
    context.beginPath();
    context.arc(0, 0, 1, 0, Math.PI * 2);
    context.fill();
    context.restore();
  };

  drawSoftBlob(256, 126, 224, 82, "rgba(59, 102, 112, 0.11)", "rgba(75, 121, 128, 0.04)");
  drawSoftBlob(236, 88, 182, 58, "rgba(250, 242, 218, 0.27)", "rgba(232, 242, 234, 0.13)");
  drawSoftBlob(97, 113, 90, 67, "rgba(237, 246, 239, 0.31)", "rgba(209, 231, 232, 0.16)");
  drawSoftBlob(184, 91, 94, 72, "rgba(244, 247, 236, 0.32)", "rgba(214, 234, 233, 0.17)");
  drawSoftBlob(292, 103, 100, 72, "rgba(240, 247, 239, 0.29)", "rgba(208, 229, 231, 0.15)");
  drawSoftBlob(405, 119, 84, 62, "rgba(233, 244, 239, 0.25)", "rgba(203, 225, 228, 0.13)");
  texture.refresh();
}

function readSavedPan(): number {
  try {
    const stored = window.localStorage.getItem(savedPanKey);
    if (stored === null) return 0.28;
    const value = Number(stored);
    return Number.isFinite(value) ? clamp(value, 0, 1) : 0.28;
  } catch (error) {
    console.warn("Map position could not be restored in this browser session.", error);
    return 0.28;
  }
}

function savePan(value: number): void {
  try {
    window.localStorage.setItem(savedPanKey, String(clamp(value, 0, 1)));
  } catch (error) {
    console.warn("Map position could not be saved in this browser session.", error);
  }
}

class LobbyScene extends Phaser.Scene {
  private readonly layers: ParallaxLayer[] = [];
  private readonly clouds: AmbientCloud[] = [];
  private readonly structureSites: StructureSite[] = [];
  private panRatio = readSavedPan();
  private pan = 0;
  private maxPan = 0;
  private dragStartX = 0;
  private panAtDragStart = 0;
  private isDragging = false;
  private didMove = false;
  private hint: HTMLElement | null = null;
  private birdFlock: Phaser.GameObjects.Container | null = null;
  private ambientTime = 0;
  private reduceMotion = false;

  constructor() {
    super("lobby");
  }

  get panRatioForPersistence(): number {
    return this.panRatio;
  }

  preload(): void {
    this.load.image("far-ridge", farRidgeUrl);
    this.load.image("mid-forest", midForestUrl);
    this.load.image("foreground-terrace", foregroundTerraceUrl);
  }

  create(): void {
    createCloudTexture(this);
    this.reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    this.layers.push(
      { image: this.add.image(0, 0, "far-ridge").setOrigin(0, 1), factor: 0.16 },
      { image: this.add.image(0, 0, "mid-forest").setOrigin(0, 1), factor: 0.48 },
      { image: this.add.image(0, 0, "foreground-terrace").setOrigin(0, 1), factor: 1 },
    );

    this.createClouds();
    this.createBirdFlock();
    this.createStructurePlaceholders();

    this.hint = document.querySelector("#swipe-hint");
    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.beginDrag, this);
    this.input.on(Phaser.Input.Events.POINTER_MOVE, this.moveDrag, this);
    this.input.on(Phaser.Input.Events.POINTER_UP, this.endDrag, this);
    this.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.endDrag, this);
    this.scale.on("resize", this.layoutLayers, this);
    window.visualViewport?.addEventListener("resize", this.layoutLayers);
    window.addEventListener("resize", this.layoutLayers);
    window.addEventListener("pagehide", this.persistPan);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      window.visualViewport?.removeEventListener("resize", this.layoutLayers);
      window.removeEventListener("resize", this.layoutLayers);
      window.removeEventListener("pagehide", this.persistPan);
      savePan(this.panRatio);
    });

    this.layoutLayers();
  }

  update(_time: number, delta: number): void {
    for (const layer of this.layers) {
      layer.image.setX(-this.pan * layer.factor);
    }

    const width = this.scale.width;
    for (const site of this.structureSites) {
      site.container.setX(width * site.worldXRatio - this.pan);
    }

    if (this.reduceMotion || document.visibilityState === "hidden") return;

    this.ambientTime += clamp(delta, 0, 50);
    const height = this.scale.height;

    for (const cloud of this.clouds) {
      const wave = this.ambientTime * cloud.speed + cloud.phase;
      cloud.image.setPosition(
        width * cloud.worldXRatio - this.pan * cloud.factor + Math.sin(wave) * cloud.drift,
        height * cloud.yRatio + Math.cos(wave * 0.72) * 4,
      );
    }

    if (this.birdFlock) {
      const travelSpan = width + 180;
      const flight = width * 0.68 - this.pan * 0.16 + this.ambientTime * 0.007 + 90;
      const wrappedX = ((flight % travelSpan) + travelSpan) % travelSpan - 90;
      this.birdFlock.setPosition(wrappedX, height * 0.34 + Math.sin(this.ambientTime * 0.0014) * 5);
      this.birdFlock.setScale(1, 0.86 + Math.sin(this.ambientTime * 0.008) * 0.14);
    }
  }

  private createClouds(): void {
    const placements = [
      { worldXRatio: 0.14, yRatio: 0.37, widthRatio: 0.38, factor: 0.16, phase: 0.4, speed: 0.00005, drift: 10 },
      { worldXRatio: 0.47, yRatio: 0.48, widthRatio: 0.31, factor: 0.12, phase: 1.7, speed: 0.00004, drift: 8 },
      { worldXRatio: 0.82, yRatio: 0.33, widthRatio: 0.43, factor: 0.16, phase: 2.9, speed: 0.000045, drift: 12 },
      { worldXRatio: 1.18, yRatio: 0.45, widthRatio: 0.29, factor: 0.12, phase: 4.1, speed: 0.000055, drift: 7 },
    ];

    for (const placement of placements) {
      const image = this.add.image(0, 0, "lobby-soft-cloud").setAlpha(0.68);
      this.clouds.push({ image, ...placement });
    }
  }

  private createBirdFlock(): void {
    const flock = this.add.container(0, 0);
    const birds = [
      { x: 0, y: 0, alpha: 0.7 },
      { x: 17, y: 7, alpha: 0.56 },
      { x: 35, y: -4, alpha: 0.64 },
      { x: 52, y: 9, alpha: 0.5 },
    ];

    for (const bird of birds) {
      const wings = this.add.graphics().setPosition(bird.x, bird.y).setAlpha(bird.alpha);
      wings.lineStyle(1.7, 0x31535a, 0.82);
      wings.beginPath();
      wings.moveTo(-8, 1);
      wings.lineTo(-3, -2.5);
      wings.lineTo(0, 1);
      wings.lineTo(3, -2);
      wings.lineTo(8, 1);
      wings.strokePath();
      flock.add(wings);
    }

    this.birdFlock = flock;
  }

  private createStructurePlaceholders(): void {
    for (const definition of futureStructures) {
      const foundation = this.add.graphics();
      foundation.fillStyle(0x172c2d, 0.46);
      foundation.fillEllipse(0, 0, 84, 24);
      foundation.lineStyle(1.2, 0xe0d2a8, 0.67);
      foundation.strokeEllipse(0, 0, 76, 19);
      foundation.lineStyle(1, 0xd8c695, 0.3);
      foundation.strokeEllipse(0, 0, 55, 13);
      foundation.lineBetween(-38, 0, -29, 0);
      foundation.lineBetween(29, 0, 38, 0);
      foundation.fillStyle(0xe0d2a8, 0.72);
      foundation.fillCircle(0, -1, 3);

      const name = this.add.text(0, -34, definition.name, {
        color: "#f2eddc",
        fontFamily: "Arial, sans-serif",
        fontSize: 9,
        fontStyle: "bold",
        letterSpacing: 1.1,
        stroke: "#243b3b",
        strokeThickness: 3,
      }).setOrigin(0.5, 1);

      const status = this.add.text(0, -20, "SEALED SITE", {
        color: "#e4d3a1",
        fontFamily: "Arial, sans-serif",
        fontSize: 7,
        fontStyle: "bold",
        letterSpacing: 1.2,
        stroke: "#243b3b",
        strokeThickness: 3,
      }).setOrigin(0.5, 1);

      const container = this.add.container(0, 0);
      container.add([foundation, name, status]);
      this.structureSites.push({ container, worldXRatio: definition.worldXRatio });
    }
  }

  private layoutAmbient(width: number, height: number, worldHeight: number): void {
    for (const cloud of this.clouds) {
      const cloudWidth = width * cloud.widthRatio;
      cloud.image
        .setDisplaySize(cloudWidth, cloudWidth * (220 / 512))
        .setPosition(width * cloud.worldXRatio - this.pan * cloud.factor, height * cloud.yRatio);
    }

    this.birdFlock?.setPosition(width * 0.68 - this.pan * 0.16, height * 0.34);

    const markerScale = clamp(width / 390, 0.82, 1.18);
    for (const site of this.structureSites) {
      site.container
        .setPosition(width * site.worldXRatio - this.pan, height - worldHeight * 0.2)
        .setScale(markerScale);
    }
  }

  private layoutLayers = (): void => {
    const width = this.scale.width;
    const height = this.scale.height;
    if (width <= 0 || height <= 0 || this.layers.length !== 3) return;

    const worldWidth = width * 3.6;
    const worldHeight = worldWidth / landscapeRatio;
    this.maxPan = Math.max(0, worldWidth - width);
    this.pan = this.panRatio * this.maxPan;

    for (const layer of this.layers) {
      layer.image.setDisplaySize(worldWidth, worldHeight);
      layer.image.setY(height);
    }

    this.layoutAmbient(width, height, worldHeight);
  }

  private beginDrag(pointer: Phaser.Input.Pointer): void {
    this.isDragging = true;
    this.didMove = false;
    this.dragStartX = pointer.x;
    this.panAtDragStart = this.pan;
  }

  private moveDrag(pointer: Phaser.Input.Pointer): void {
    if (!this.isDragging || !pointer.isDown) return;

    const delta = pointer.x - this.dragStartX;
    this.pan = clamp(this.panAtDragStart - delta, 0, this.maxPan);
    this.panRatio = this.maxPan > 0 ? this.pan / this.maxPan : 0;

    if (!this.didMove && Math.abs(delta) > 5) {
      this.didMove = true;
      this.hint?.classList.add("is-hidden");
    }
  }

  private endDrag(): void {
    if (!this.isDragging) return;
    this.isDragging = false;
    savePan(this.panRatio);
  }

  private persistPan = (): void => {
    savePan(this.panRatio);
  };
}

function blockBrowserZoom(event: Event): void {
  event.preventDefault();
}

for (const eventName of ["gesturestart", "gesturechange", "gestureend", "dblclick"]) {
  window.addEventListener(eventName, blockBrowserZoom, { passive: false });
}

document.addEventListener(
  "touchmove",
  (event) => {
    if (event.touches.length > 1) event.preventDefault();
  },
  { passive: false },
);

document.addEventListener("contextmenu", blockBrowserZoom);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") savePan(readPanRatioFromScene());
});

let activeScene: LobbyScene | null = null;

function readPanRatioFromScene(): number {
  return activeScene?.panRatioForPersistence ?? 0.28;
}

const container = document.querySelector<HTMLElement>("#game");
if (!container) throw new Error("The game surface element is missing.");

activeScene = new LobbyScene();

new Phaser.Game({
  type: Phaser.AUTO,
  parent: container,
  transparent: true,
  scene: [activeScene],
  scale: {
    mode: Phaser.Scale.RESIZE,
    width: window.innerWidth,
    height: window.innerHeight,
  },
  input: {
    activePointers: 1,
    touch: true,
    mouse: true,
    keyboard: false,
  },
  render: {
    antialias: true,
    roundPixels: false,
    powerPreference: "high-performance",
  },
});
