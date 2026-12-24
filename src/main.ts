import Phaser from "phaser";
import farRidgeUrl from "./assets/landscape-far.webp";
import midForestUrl from "./assets/landscape-middle.webp";
import nearRidgeUrl from "./assets/landscape-near.webp";
import plaqueUrl from "../bar.png";
import "./style.css";

const savedPanKey = "cloud-veil-lobby-pan-v2";
const landscapeWidth = 8000;
const landscapeHeight = 3428;
const landscapeRatio = landscapeWidth / landscapeHeight;
let loadingFailed = false;
let lobbyReady = false;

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

type StructureLayer = "middle" | "near";

type StructureDefinition = {
  id: string;
  title: string;
  description: string;
  layer: StructureLayer;
  sourceX: number;
  sourceY: number;
  sourceWidth: number;
  sourceHeight: number;
  hitArea: { x: number; y: number; width: number; height: number };
  factor: number;
};

type StructureSite = {
  zone: Phaser.GameObjects.Zone;
  definition: StructureDefinition;
};

const structureDefinitions: readonly StructureDefinition[] = [
  {
    id: "windward-hall",
    title: "Windward Hall",
    description: "A ridge hall watches the western approach through the cloud sea. Its sect functions will be opened in a later stage.",
    layer: "near",
    sourceX: 0,
    sourceY: 1040,
    sourceWidth: 1550,
    sourceHeight: 1340,
    hitArea: { x: 0.08, y: 0.12, width: 0.68, height: 0.58 },
    factor: 1,
  },
  {
    id: "cloudstep-pavilion",
    title: "Cloudstep Pavilion",
    description: "This pavilion rests on a floating crag above the lower sect grounds. Its cultivation features are still being prepared.",
    layer: "middle",
    sourceX: 1710,
    sourceY: 620,
    sourceWidth: 810,
    sourceHeight: 1050,
    hitArea: { x: 0.14, y: 0.08, width: 0.7, height: 0.56 },
    factor: 0.995,
  },
  {
    id: "central-sect-palace",
    title: "Cloud Veil Palace",
    description: "The main palace crowns the central massif, linked to the lower halls by carved stone terraces. Its sect systems are still being prepared.",
    layer: "near",
    sourceX: 2520,
    sourceY: 840,
    sourceWidth: 2940,
    sourceHeight: 1920,
    hitArea: { x: 0.12, y: 0.16, width: 0.76, height: 0.62 },
    factor: 1,
  },
  {
    id: "azure-peak-shrine",
    title: "Azure Peak Shrine",
    description: "A solitary shrine overlooks a waterfall cut into the blue-gray cliffs. Its site features are not open yet.",
    layer: "middle",
    sourceX: 7000,
    sourceY: 850,
    sourceWidth: 1000,
    sourceHeight: 1350,
    hitArea: { x: 0.28, y: 0.1, width: 0.64, height: 0.48 },
    factor: 0.995,
  },
];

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

  drawSoftBlob(256, 126, 224, 82, "rgba(103, 105, 101, 0.08)", "rgba(125, 126, 119, 0.03)");
  drawSoftBlob(236, 88, 182, 58, "rgba(250, 246, 232, 0.27)", "rgba(238, 233, 219, 0.13)");
  drawSoftBlob(97, 113, 90, 67, "rgba(247, 243, 230, 0.29)", "rgba(222, 220, 207, 0.15)");
  drawSoftBlob(184, 91, 94, 72, "rgba(249, 246, 235, 0.30)", "rgba(225, 222, 209, 0.16)");
  drawSoftBlob(292, 103, 100, 72, "rgba(245, 242, 229, 0.28)", "rgba(222, 220, 207, 0.14)");
  drawSoftBlob(405, 119, 84, 62, "rgba(240, 237, 223, 0.24)", "rgba(216, 214, 201, 0.12)");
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
  private accessibleStructureButtons: HTMLButtonElement[] = [];
  private panRatio = readSavedPan();
  private pan = 0;
  private maxPan = 0;
  private alignmentPan = 0;
  private worldWidth = 0;
  private worldHeight = 0;
  private dragStartX = 0;
  private dragStartY = 0;
  private panAtDragStart = 0;
  private activePointerId: number | null = null;
  private isDragging = false;
  private didMove = false;
  private gestureCancelled = false;
  private hint: HTMLElement | null = null;
  private gameSurface: HTMLElement | null = null;
  private structurePanel: HTMLElement | null = null;
  private structurePanelTitle: HTMLElement | null = null;
  private structurePanelDescription: HTMLElement | null = null;
  private structureCloseButton: HTMLButtonElement | null = null;
  private birdFlock: Phaser.GameObjects.Container | null = null;
  private peakPlaque: Phaser.GameObjects.Image | null = null;
  private ambientTime = 0;
  private reduceMotion = false;

  constructor() {
    super("lobby");
  }

  get panRatioForPersistence(): number {
    return this.panRatio;
  }

  preload(): void {
    this.load.on(Phaser.Loader.Events.PROGRESS, this.updateLoadingProgress, this);
    this.load.once(Phaser.Loader.Events.COMPLETE, this.finishAssetLoading, this);
    this.load.once(Phaser.Loader.Events.FILE_LOAD_ERROR, this.handleAssetLoadError, this);
    this.load.image("far-ridge", farRidgeUrl);
    this.load.image("mid-forest", midForestUrl);
    this.load.image("near-ridge", nearRidgeUrl);
    this.load.image("peak-plaque", plaqueUrl);
  }

  private updateLoadingProgress(progress: number): void {
    setAssetLoadingProgress(progress);
  }

  private finishAssetLoading(): void {
    if (this.hasAssetLoadError) return;
    setAssetLoadingProgress(1);
    const message = document.querySelector<HTMLElement>("#asset-loading-message");
    if (message) message.textContent = "Mountain layers ready";
  }

  private hasAssetLoadError = false;

  private handleAssetLoadError(): void {
    this.hasAssetLoadError = true;
    showAssetLoadingError();
  }

  create(): void {
    if (this.hasAssetLoadError || loadingFailed) return;

    createCloudTexture(this);
    this.reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    this.gameSurface = document.querySelector<HTMLElement>("#game");
    this.structurePanel = document.querySelector<HTMLElement>("#structure-panel");
    this.structurePanelTitle = document.querySelector<HTMLElement>("#structure-panel-title");
    this.structurePanelDescription = document.querySelector<HTMLElement>("#structure-panel-description");
    this.structureCloseButton = document.querySelector<HTMLButtonElement>("#structure-panel-close");
    if (!this.gameSurface || !this.structurePanel || !this.structurePanelTitle || !this.structurePanelDescription || !this.structureCloseButton) {
      throw new Error("The structure detail controls are missing from the lobby.");
    }
    this.accessibleStructureButtons = Array.from(document.querySelectorAll<HTMLButtonElement>("[data-structure-id]"));
    if (this.accessibleStructureButtons.length !== structureDefinitions.length) {
      throw new Error("The accessible structure list does not match the mountain sites.");
    }
    this.structureCloseButton.addEventListener("click", this.closeStructurePanel);
    for (const button of this.accessibleStructureButtons) {
      button.addEventListener("click", this.openStructureFromButton);
    }
    document.addEventListener("keydown", this.handleStructureKeydown);

    const farRidge = this.add.image(0, 0, "far-ridge").setOrigin(0, 1).setDepth(0);
    this.layers.push({ image: farRidge, factor: 0.99 });

    const midForest = this.add.image(0, 0, "mid-forest").setOrigin(0, 1).setDepth(2);
    this.layers.push({ image: midForest, factor: 0.995 });
    this.createStructureSites("middle", 3);

    const nearRidge = this.add.image(0, 0, "near-ridge").setOrigin(0, 1).setDepth(4);
    this.layers.push({ image: nearRidge, factor: 1 });
    this.createStructureSites("near", 5);
    this.peakPlaque = this.add.image(0, 0, "peak-plaque")
      .setDisplaySize(108, 26)
      .setAngle(90)
      .setDepth(6);

    this.createClouds();
    this.createBirdFlock();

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
      this.detachStructureUi();
      savePan(this.panRatio);
    });

    this.layoutLayers();
    lobbyReady = true;
    hideAssetLoading();
  }

  update(_time: number, delta: number): void {
    for (const layer of this.layers) {
      layer.image.setX(this.layerOffset(layer.factor));
    }

    const width = this.scale.width;
    for (const site of this.structureSites) {
      const worldX = this.worldWidth * site.definition.sourceX / landscapeWidth;
      site.zone.setX(worldX + this.layerOffset(site.definition.factor));
    }
    this.positionPeakPlaque();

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
      wings.lineStyle(1.7, 0x55574e, 0.78);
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

  private createStructureSites(layer: StructureLayer, depth: number): void {
    for (const definition of structureDefinitions) {
      if (definition.layer !== layer) continue;

      const zone = this.add.zone(0, 0, definition.sourceWidth, definition.sourceHeight).setOrigin(0, 1).setDepth(depth);
      const hitArea = new Phaser.Geom.Rectangle(
        definition.sourceWidth * definition.hitArea.x,
        definition.sourceHeight * definition.hitArea.y,
        definition.sourceWidth * definition.hitArea.width,
        definition.sourceHeight * definition.hitArea.height,
      );
      zone.setInteractive({
        hitArea,
        hitAreaCallback: Phaser.Geom.Rectangle.Contains,
        useHandCursor: true,
      });
      zone.on("pointerup", () => {
        if (this.didMove || this.gestureCancelled) return;
        this.showStructure(definition);
      });
      zone.on("pointerover", () => this.gameSurface?.classList.add("is-site-hovered"));
      zone.on("pointerout", () => this.gameSurface?.classList.remove("is-site-hovered"));
      this.structureSites.push({ zone, definition });
    }
  }

  private showStructure(definition: StructureDefinition): void {
    if (!this.structurePanel || !this.structurePanelTitle || !this.structurePanelDescription || !this.structureCloseButton) return;

    this.structurePanelTitle.textContent = definition.title;
    this.structurePanelDescription.textContent = definition.description;
    this.structurePanel.hidden = false;
    this.structureCloseButton.focus({ preventScroll: true });
  }

  private openStructureFromButton = (event: MouseEvent): void => {
    const button = event.currentTarget as HTMLButtonElement;
    const definition = structureDefinitions.find((site) => site.id === button.dataset.structureId);
    if (definition) this.showStructure(definition);
  };

  private closeStructurePanel = (): void => {
    if (!this.structurePanel) return;
    this.structurePanel.hidden = true;
    this.gameSurface?.focus({ preventScroll: true });
  };

  private handleStructureKeydown = (event: KeyboardEvent): void => {
    if (event.key === "Escape" && this.structurePanel && !this.structurePanel.hidden) {
      this.closeStructurePanel();
    }
  };

  private detachStructureUi(): void {
    this.structureCloseButton?.removeEventListener("click", this.closeStructurePanel);
    for (const button of this.accessibleStructureButtons) {
      button.removeEventListener("click", this.openStructureFromButton);
    }
    document.removeEventListener("keydown", this.handleStructureKeydown);
    this.gameSurface?.classList.remove("is-site-hovered");
  }

  private layerOffset(factor: number): number {
    return -this.alignmentPan - (this.pan - this.alignmentPan) * factor;
  }

  private positionPeakPlaque(): void {
    if (!this.peakPlaque || this.worldWidth <= 0 || this.worldHeight <= 0) return;

    const sourceX = 2780;
    const sourceY = 900;
    this.peakPlaque.setPosition(
      this.worldWidth * sourceX / landscapeWidth + this.layerOffset(1),
      this.scale.height - this.worldHeight + this.worldHeight * sourceY / landscapeHeight,
    );
  }

  private layoutAmbient(width: number, height: number): void {
    for (const cloud of this.clouds) {
      const cloudWidth = width * cloud.widthRatio;
      cloud.image
        .setDisplaySize(cloudWidth, cloudWidth * (220 / 512))
        .setPosition(width * cloud.worldXRatio - this.pan * cloud.factor, height * cloud.yRatio);
    }

    this.birdFlock?.setPosition(width * 0.68 - this.pan * 0.16, height * 0.34);
  }

  private layoutLayers = (): void => {
    const width = this.scale.width;
    const height = this.scale.height;
    if (width <= 0 || height <= 0 || this.layers.length !== 3) return;

    this.worldWidth = Math.max(width * 3.6, height * landscapeRatio);
    this.worldHeight = this.worldWidth / landscapeRatio;
    this.maxPan = Math.max(0, this.worldWidth - width);
    this.pan = this.panRatio * this.maxPan;
    this.alignmentPan = this.pan;

    for (const layer of this.layers) {
      layer.image
        .setDisplaySize(this.worldWidth, this.worldHeight)
        .setPosition(this.layerOffset(layer.factor), height);
    }

    for (const site of this.structureSites) {
      const leftRatio = site.definition.sourceX / landscapeWidth;
      const topRatio = site.definition.sourceY / landscapeHeight;
      const widthRatio = site.definition.sourceWidth / landscapeWidth;
      const heightRatio = site.definition.sourceHeight / landscapeHeight;
      site.zone
        .setDisplaySize(this.worldWidth * widthRatio, this.worldHeight * heightRatio)
        .setPosition(
          this.worldWidth * leftRatio + this.layerOffset(site.definition.factor),
          height - this.worldHeight + this.worldHeight * (topRatio + heightRatio),
        );
    }

    this.positionPeakPlaque();

    this.layoutAmbient(width, height);
  }

  private beginDrag(pointer: Phaser.Input.Pointer): void {
    if (this.activePointerId !== null) return;
    this.activePointerId = pointer.id;
    this.isDragging = false;
    this.didMove = false;
    this.gestureCancelled = false;
    this.dragStartX = pointer.x;
    this.dragStartY = pointer.y;
    this.panAtDragStart = this.pan;
  }

  private moveDrag(pointer: Phaser.Input.Pointer): void {
    if (this.activePointerId !== pointer.id || !pointer.isDown || this.gestureCancelled) return;

    const deltaX = pointer.x - this.dragStartX;
    const deltaY = pointer.y - this.dragStartY;
    if (!this.isDragging) {
      if (Math.hypot(deltaX, deltaY) < 8) return;
      this.didMove = true;
      if (Math.abs(deltaX) <= Math.abs(deltaY)) {
        this.gestureCancelled = true;
        return;
      }
      this.isDragging = true;
      this.hint?.classList.add("is-hidden");
    }

    this.pan = clamp(this.panAtDragStart - deltaX, 0, this.maxPan);
    this.panRatio = this.maxPan > 0 ? this.pan / this.maxPan : 0;
  }

  private endDrag(pointer: Phaser.Input.Pointer): void {
    if (this.activePointerId !== pointer.id) return;
    if (this.isDragging) savePan(this.panRatio);
    this.isDragging = false;
    this.activePointerId = null;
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

function setAssetLoadingProgress(progress: number): void {
  if (loadingFailed) return;

  const percent = Math.round(clamp(progress, 0, 1) * 100);
  const progressBar = document.querySelector<HTMLElement>("#asset-loading-progress");
  const fill = document.querySelector<HTMLElement>("#asset-loading-fill");
  const percentLabel = document.querySelector<HTMLElement>("#asset-loading-percent");

  progressBar?.setAttribute("aria-valuenow", String(percent));
  progressBar?.removeAttribute("aria-valuetext");
  if (fill) fill.style.transform = `scaleX(${percent / 100})`;
  if (percentLabel) percentLabel.textContent = `${percent}%`;
}

function showAssetLoadingError(): void {
  loadingFailed = true;
  const overlay = document.querySelector<HTMLElement>("#asset-loading");
  const message = document.querySelector<HTMLElement>("#asset-loading-message");
  const progressBar = document.querySelector<HTMLElement>("#asset-loading-progress");
  const percentLabel = document.querySelector<HTMLElement>("#asset-loading-percent");
  const retryButton = document.querySelector<HTMLButtonElement>("#asset-loading-retry");

  if (overlay) {
    overlay.hidden = false;
    overlay.classList.remove("is-ready");
    overlay.removeAttribute("aria-hidden");
  }
  if (message) message.textContent = "The mountain scene could not load. Check your connection and retry.";
  progressBar?.setAttribute("aria-valuetext", "Loading failed");
  if (percentLabel) percentLabel.textContent = "LOAD INTERRUPTED";
  if (retryButton) retryButton.hidden = false;
}

function hideAssetLoading(): void {
  const overlay = document.querySelector<HTMLElement>("#asset-loading");
  if (!overlay) return;

  overlay.classList.add("is-ready");
  overlay.setAttribute("aria-hidden", "true");
  window.setTimeout(() => {
    overlay.hidden = true;
  }, 240);
}

document.querySelector<HTMLButtonElement>("#asset-loading-retry")?.addEventListener("click", () => {
  window.location.reload();
});

window.addEventListener("error", () => {
  if (!lobbyReady) showAssetLoadingError();
});
window.addEventListener("unhandledrejection", () => {
  if (!lobbyReady) showAssetLoadingError();
});

function readPanRatioFromScene(): number {
  return activeScene?.panRatioForPersistence ?? 0.28;
}

try {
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
} catch (error) {
  showAssetLoadingError();
  console.error("Lobby startup failed.", error);
}
