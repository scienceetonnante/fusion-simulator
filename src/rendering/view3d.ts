import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Line2 } from 'three/examples/jsm/lines/Line2.js';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import type { SimState, SimParams } from '../simulation/types';
import { computeFieldLines } from './fieldLines';
import { TWO_PI } from '../simulation/geometry';

const POSITIVE_COLOR = new THREE.Color('#ff5577');
const NEGATIVE_COLOR = new THREE.Color('#5aa9ff');
const ARROW_COLOR = 0xffffff;
const VELOCITY_ARROW_SCALE = 2.2;

const HIDDEN_POSITION = new THREE.Vector3(1e6, 1e6, 1e6);

export class View3D {
  private host: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private chamberGroup: THREE.Group;
  private particles!: THREE.InstancedMesh;
  private trailMesh!: THREE.LineSegments;
  private fieldLinesGroup: THREE.Group;
  private fieldLineMaterials: LineMaterial[] = [];
  private arrowGroup: THREE.Group;
  private arrows: THREE.ArrowHelper[] = [];
  private arrowDir = new THREE.Vector3();
  private arrowPos = new THREE.Vector3();
  private params: SimParams;

  private trailLength = 0;
  private trailColors!: Float32Array;
  private trailPositions!: Float32Array;
  private dummy = new THREE.Object3D();

  constructor(host: HTMLElement, params: SimParams, state: SimState) {
    this.host = host;
    this.params = params;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(window.devicePixelRatio);
    this.renderer.setClearColor(0x0f1422, 1);
    host.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(45, 1, 0.01, 100);
    this.camera.position.set(2.2, 2.2, 1.6);
    this.camera.lookAt(0, 0, 0);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.target.set(0, 0, 0);

    this.scene.add(new THREE.AmbientLight(0xffffff, 0.55));
    const dir = new THREE.DirectionalLight(0xffffff, 0.7);
    dir.position.set(3, 4, 5);
    this.scene.add(dir);

    const axes = new THREE.AxesHelper(0.4);
    (axes.material as THREE.LineBasicMaterial).transparent = true;
    (axes.material as THREE.LineBasicMaterial).opacity = 0.35;
    this.scene.add(axes);

    this.chamberGroup = new THREE.Group();
    this.scene.add(this.chamberGroup);
    this.buildChamber();

    this.fieldLinesGroup = new THREE.Group();
    this.scene.add(this.fieldLinesGroup);
    this.rebuildFieldLines();

    this.arrowGroup = new THREE.Group();
    this.arrowGroup.visible = false;
    this.scene.add(this.arrowGroup);

    this.allocateForParticles(state);

    this.resize();
    window.addEventListener('resize', this.resize);
  }

  private clearGroup(g: THREE.Group): void {
    while (g.children.length > 0) {
      const child = g.children[0];
      g.remove(child);
      const mesh = child as THREE.Mesh | THREE.Line | THREE.LineSegments;
      mesh.geometry?.dispose();
      const mat = mesh.material as THREE.Material | THREE.Material[];
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else mat?.dispose();
    }
  }

  private buildChamber(): void {
    this.clearGroup(this.chamberGroup);

    const baseColor = 0x4a6fa5;
    const wireColor = 0x6b86b8;

    if (this.params.geometry === 'cylinder') {
      const Lz = TWO_PI * this.params.L;
      const geo = new THREE.CylinderGeometry(this.params.R, this.params.R, Lz, 48, 1, true);
      // CylinderGeometry default axis is Y → rotate so axis is Z.
      geo.rotateX(Math.PI / 2);
      const mat = new THREE.MeshPhongMaterial({
        color: baseColor,
        transparent: true,
        opacity: 0.10,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      this.chamberGroup.add(new THREE.Mesh(geo, mat));
      const wf = new THREE.LineSegments(
        new THREE.WireframeGeometry(geo),
        new THREE.LineBasicMaterial({ color: wireColor, transparent: true, opacity: 0.18 }),
      );
      this.chamberGroup.add(wf);
    } else {
      const geo = new THREE.TorusGeometry(this.params.L, this.params.R, 32, 96);
      const mat = new THREE.MeshPhongMaterial({
        color: baseColor,
        transparent: true,
        opacity: 0.10,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      this.chamberGroup.add(new THREE.Mesh(geo, mat));
      const wf = new THREE.LineSegments(
        new THREE.WireframeGeometry(geo),
        new THREE.LineBasicMaterial({ color: wireColor, transparent: true, opacity: 0.18 }),
      );
      this.chamberGroup.add(wf);
    }
  }

  rebuildFieldLines(): void {
    this.clearGroup(this.fieldLinesGroup);
    const lines = computeFieldLines({
      L: this.params.L,
      R: this.params.R,
      B0: this.params.B0,
      q: this.params.q,
      geometry: this.params.geometry,
    });
    this.fieldLineMaterials = [];
    const color = new THREE.Color();
    const w = this.host.clientWidth || 1;
    const h = this.host.clientHeight || 1;
    for (let i = 0; i < lines.length; i++) {
      const geo = new LineGeometry();
      geo.setPositions(lines[i]);
      // Spread distinct hues around the wheel so each line reads separately.
      color.setHSL(i / lines.length, 0.7, 0.6);
      const mat = new LineMaterial({
        color: color.getHex(),
        linewidth: 2.5, // in pixels (resolution-dependent)
        transparent: true,
        opacity: 0.85,
      });
      mat.resolution.set(w, h);
      this.fieldLineMaterials.push(mat);
      this.fieldLinesGroup.add(new Line2(geo, mat));
    }
  }

  setFieldLinesVisible(visible: boolean): void {
    this.fieldLinesGroup.visible = visible;
  }

  private allocateForParticles(state: SimState): void {
    if (this.particles) {
      this.scene.remove(this.particles);
      this.particles.geometry.dispose();
      (this.particles.material as THREE.Material).dispose();
    }
    if (this.trailMesh) {
      this.scene.remove(this.trailMesh);
      this.trailMesh.geometry.dispose();
      (this.trailMesh.material as THREE.Material).dispose();
    }

    this.trailLength = state.trailLength;

    const sphereGeo = new THREE.SphereGeometry(0.012, 10, 8);
    const sphereMat = new THREE.MeshBasicMaterial({ vertexColors: false });
    this.particles = new THREE.InstancedMesh(sphereGeo, sphereMat, state.N);
    this.particles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const colorAttr = new THREE.InstancedBufferAttribute(new Float32Array(state.N * 3), 3);
    colorAttr.setUsage(THREE.StaticDrawUsage);
    this.particles.instanceColor = colorAttr;
    const tmpCol = new THREE.Color();
    for (let i = 0; i < state.N; i++) {
      tmpCol.copy(state.charges[i] > 0 ? POSITIVE_COLOR : NEGATIVE_COLOR);
      this.particles.setColorAt(i, tmpCol);
    }
    this.particles.instanceColor!.needsUpdate = true;
    this.scene.add(this.particles);

    const segPerParticle = this.trailLength - 1;
    const totalVerts = state.N * segPerParticle * 2;
    this.trailPositions = new Float32Array(totalVerts * 3);
    this.trailColors = new Float32Array(totalVerts * 3);

    for (let i = 0; i < state.N; i++) {
      const charge = state.charges[i];
      const col = charge > 0 ? POSITIVE_COLOR : NEGATIVE_COLOR;
      for (let k = 0; k < segPerParticle; k++) {
        const fadeOld = k / (segPerParticle - 1);
        const fadeNew = (k + 1) / (segPerParticle - 1);
        const writeBase = ((i * segPerParticle) + k) * 2 * 3;
        this.trailColors[writeBase] = col.r * fadeOld;
        this.trailColors[writeBase + 1] = col.g * fadeOld;
        this.trailColors[writeBase + 2] = col.b * fadeOld;
        this.trailColors[writeBase + 3] = col.r * fadeNew;
        this.trailColors[writeBase + 4] = col.g * fadeNew;
        this.trailColors[writeBase + 5] = col.b * fadeNew;
      }
    }

    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute('position', new THREE.BufferAttribute(this.trailPositions, 3));
    trailGeo.setAttribute('color', new THREE.BufferAttribute(this.trailColors, 3));
    const trailMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    this.trailMesh = new THREE.LineSegments(trailGeo, trailMat);
    this.scene.add(this.trailMesh);

    this.allocateArrows(state.N);
  }

  // One ArrowHelper per slot, reused across frames. Only updated while paused.
  private allocateArrows(N: number): void {
    this.clearGroup(this.arrowGroup);
    this.arrows = [];
    for (let i = 0; i < N; i++) {
      const arrow = new THREE.ArrowHelper(
        new THREE.Vector3(0, 0, 1),
        new THREE.Vector3(0, 0, 0),
        VELOCITY_ARROW_SCALE,
        ARROW_COLOR,
      );
      arrow.visible = false;
      this.arrows.push(arrow);
      this.arrowGroup.add(arrow);
    }
  }

  onParamsChanged(): void {
    this.buildChamber();
    this.rebuildFieldLines();
  }

  onParticleCountChanged(state: SimState): void {
    this.allocateForParticles(state);
  }

  render(state: SimState, paused = false): void {
    const positions = state.positions;
    const alive = state.alive;

    for (let i = 0; i < state.N; i++) {
      if (alive[i]) {
        const ix = 3 * i;
        this.dummy.position.set(positions[ix], positions[ix + 1], positions[ix + 2]);
        this.dummy.scale.setScalar(1);
      } else {
        this.dummy.position.copy(HIDDEN_POSITION);
        this.dummy.scale.setScalar(0);
      }
      this.dummy.updateMatrix();
      this.particles.setMatrixAt(i, this.dummy.matrix);
    }
    this.particles.instanceMatrix.needsUpdate = true;

    const trailLen = this.trailLength;
    const segPerParticle = trailLen - 1;
    const tp = state.trailPositions;
    const out = this.trailPositions;
    const isCylinder = this.params.geometry === 'cylinder';
    const Lz = TWO_PI * this.params.L;
    const halfLz = Lz / 2;

    for (let i = 0; i < state.N; i++) {
      const tBase = i * trailLen * 3;
      const oBase = i * segPerParticle * 2 * 3;
      // Dead particles: collapse all segments to a single point so nothing renders.
      if (!alive[i]) {
        for (let k = 0; k < segPerParticle; k++) {
          const o = oBase + k * 2 * 3;
          out[o] = HIDDEN_POSITION.x; out[o + 1] = HIDDEN_POSITION.y; out[o + 2] = HIDDEN_POSITION.z;
          out[o + 3] = HIDDEN_POSITION.x; out[o + 4] = HIDDEN_POSITION.y; out[o + 5] = HIDDEN_POSITION.z;
        }
        continue;
      }
      for (let k = 0; k < segPerParticle; k++) {
        const inA = tBase + k * 3;
        const inB = tBase + (k + 1) * 3;
        const o = oBase + k * 2 * 3;
        // Detect a periodic-z jump in cylinder mode and degenerate the segment.
        const dz = tp[inB + 2] - tp[inA + 2];
        if (isCylinder && Math.abs(dz) > halfLz) {
          out[o] = tp[inB]; out[o + 1] = tp[inB + 1]; out[o + 2] = tp[inB + 2];
          out[o + 3] = tp[inB]; out[o + 4] = tp[inB + 1]; out[o + 5] = tp[inB + 2];
        } else {
          out[o] = tp[inA]; out[o + 1] = tp[inA + 1]; out[o + 2] = tp[inA + 2];
          out[o + 3] = tp[inB]; out[o + 4] = tp[inB + 1]; out[o + 5] = tp[inB + 2];
        }
      }
    }
    (this.trailMesh.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;

    // Velocity arrows: shown only while paused, hidden during playback.
    this.arrowGroup.visible = paused;
    if (paused) {
      const vel = state.velocities;
      for (let i = 0; i < state.N; i++) {
        const arrow = this.arrows[i];
        if (!arrow) continue;
        const ix = 3 * i;
        const speed = Math.hypot(vel[ix], vel[ix + 1], vel[ix + 2]);
        if (!alive[i] || speed < 1e-9) {
          arrow.visible = false;
          continue;
        }
        arrow.visible = true;
        this.arrowPos.set(positions[ix], positions[ix + 1], positions[ix + 2]);
        this.arrowDir.set(vel[ix] / speed, vel[ix + 1] / speed, vel[ix + 2] / speed);
        arrow.position.copy(this.arrowPos);
        arrow.setDirection(this.arrowDir);
        arrow.setLength(speed * VELOCITY_ARROW_SCALE);
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  resize = (): void => {
    const w = this.host.clientWidth;
    const h = this.host.clientHeight;
    if (w === 0 || h === 0) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    for (const mat of this.fieldLineMaterials) mat.resolution.set(w, h);
  };
}
