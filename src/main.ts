import type { SimParams, Geometry } from './simulation/types';
import { Simulation } from './simulation/simulation';
import { View3D } from './rendering/view3d';
import { ViewTop } from './rendering/viewTop';
import { ViewPoloidal } from './rendering/viewPoloidal';
import { bindControls } from './ui/controls';

const params: SimParams = {
  L: 1.0,
  R: 0.3,
  B0: 1.0,
  q: 2.0,
  N: 100,
  dt: 0.02,
  substeps: 4,
  vThermal: 0.08,
  geometry: 'torus',
};

const sim = new Simulation(params);

const host3d = document.getElementById('view3d') as HTMLElement;
const canvasTop = document.getElementById('viewTop') as HTMLCanvasElement;
const canvasPol = document.getElementById('viewPoloidal') as HTMLCanvasElement;
const viewTopPanel = canvasTop.parentElement as HTMLElement;
const topTitle = document.getElementById('topTitle')!;
const poloidalTitle = document.getElementById('poloidalTitle')!;
const poloidalLegend = document.getElementById('poloidalLegend')!;

const view3d = new View3D(host3d, params, sim.state);
const viewTop = new ViewTop(canvasTop, params);
const viewPol = new ViewPoloidal(canvasPol, params);

let playing = true;
let showLines = true;
let speed = 1.0;
let substepAccumulator = 0;

const refs = bindControls(
  {
    onQChange: (q) => {
      params.q = q;
      sim.params.q = q;
      view3d.onParamsChanged();
      viewPol.onParamsChanged();
    },
    onBChange: (B) => {
      params.B0 = B;
      sim.params.B0 = B;
      view3d.onParamsChanged();
      viewPol.onParamsChanged();
    },
    onNChange: (N) => {
      params.N = N;
      sim.params.N = N;
      sim.reset();
      view3d.onParticleCountChanged(sim.state);
      refs.setAliveCount(sim.state.aliveCount);
    },
    onSpeedChange: (s) => { speed = s; },
    onGeometryChange: (g) => {
      params.geometry = g;
      sim.params.geometry = g;
      sim.onGeometryChanged();
      applyGeometryUI(g);
      view3d.onParticleCountChanged(sim.state);
      view3d.onParamsChanged();
      viewPol.onParamsChanged();
      refs.setAliveCount(sim.state.aliveCount);
      // Allow CSS aspect-ratio change to settle, then resize.
      requestAnimationFrame(() => {
        view3d.resize();
        viewTop.resize();
        viewPol.resize();
      });
    },
    onPlayToggle: (p) => { playing = p; },
    onRespawn: () => {
      // Reset every particle, which also clears all trajectory trails
      // (seedSlot fills each trail with the fresh spawn point).
      sim.reset();
      refs.setAliveCount(sim.state.aliveCount);
    },
    onShowLinesChange: (show) => {
      showLines = show;
      view3d.setFieldLinesVisible(show);
    },
  },
  { q: params.q, B: params.B0, N: params.N, speed, geometry: params.geometry, playing, showLines },
);

view3d.setFieldLinesVisible(showLines);
applyGeometryUI(params.geometry);

requestAnimationFrame(() => {
  view3d.resize();
  viewTop.resize();
  viewPol.resize();
});

function applyGeometryUI(g: Geometry): void {
  viewTopPanel.classList.toggle('is-cylinder', g === 'cylinder');
  if (g === 'cylinder') {
    topTitle.textContent = 'Side view (along z)';
    poloidalTitle.textContent = 'Cross-section';
    poloidalLegend.textContent = 'Color = |B|. Uniform when q = 0.';
  } else {
    topTitle.textContent = 'Top view';
    poloidalTitle.textContent = 'Poloidal slice (φ = 0)';
    poloidalLegend.textContent = 'Color = |B|. Inboard side (left) is stronger.';
  }
}

function frame(): void {
  if (playing) {
    substepAccumulator += params.substeps * speed;
    const n = Math.floor(substepAccumulator);
    substepAccumulator -= n;
    if (n > 0) {
      sim.step(n);
      refs.setAliveCount(sim.state.aliveCount);
    }
  }
  view3d.render(sim.state, !playing);
  viewTop.render(sim.state, !playing);
  viewPol.render(sim.state, !playing);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
