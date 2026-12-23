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

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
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
  private panRatio = readSavedPan();
  private pan = 0;
  private maxPan = 0;
  private dragStartX = 0;
  private panAtDragStart = 0;
  private isDragging = false;
  private didMove = false;
  private hint: HTMLElement | null = null;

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
    this.layers.push(
      { image: this.add.image(0, 0, "far-ridge").setOrigin(0, 1), factor: 0.16 },
      { image: this.add.image(0, 0, "mid-forest").setOrigin(0, 1), factor: 0.48 },
      { image: this.add.image(0, 0, "foreground-terrace").setOrigin(0, 1), factor: 1 },
    );

    this.hint = document.querySelector("#swipe-hint");
    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.beginDrag, this);
    this.input.on(Phaser.Input.Events.POINTER_MOVE, this.moveDrag, this);
    this.input.on(Phaser.Input.Events.POINTER_UP, this.endDrag, this);
    this.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.endDrag, this);
    this.scale.on("resize", this.layoutLayers, this);
    window.visualViewport?.addEventListener("resize", this.layoutLayers);
    window.addEventListener("resize", this.layoutLayers);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      window.visualViewport?.removeEventListener("resize", this.layoutLayers);
      window.removeEventListener("resize", this.layoutLayers);
      savePan(this.panRatio);
    });

    this.layoutLayers();
  }

  update(): void {
    for (const layer of this.layers) {
      layer.image.setX(-this.pan * layer.factor);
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
