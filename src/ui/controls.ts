import type { Geometry } from '../simulation/types';

export interface ControlsHooks {
  onQChange: (q: number) => void;
  onBChange: (B: number) => void;
  onNChange: (N: number) => void;
  onSpeedChange: (speed: number) => void;
  onGeometryChange: (g: Geometry) => void;
  onPlayToggle: (playing: boolean) => void;
  onRespawn: () => void;
  onShowLinesChange: (show: boolean) => void;
}

export interface ControlsState {
  q: number;
  B: number;
  N: number;
  speed: number;
  geometry: Geometry;
  playing: boolean;
  showLines: boolean;
}

export interface ControlsRefs {
  setAliveCount(n: number): void;
}

export function bindControls(hooks: ControlsHooks, initial: ControlsState): ControlsRefs {
  const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

  const qSlider = $<HTMLInputElement>('qSlider');
  const bSlider = $<HTMLInputElement>('bSlider');
  const nSlider = $<HTMLInputElement>('nSlider');
  const speedSlider = $<HTMLInputElement>('speedSlider');
  const qValue = $('qValue');
  const bValue = $('bValue');
  const nValue = $('nValue');
  const speedValue = $('speedValue');
  const aliveValue = $('aliveValue');
  const playBtn = $<HTMLButtonElement>('playBtn');
  const respawnBtn = $<HTMLButtonElement>('respawnBtn');
  const geomTorus = $<HTMLButtonElement>('geomTorus');
  const geomCylinder = $<HTMLButtonElement>('geomCylinder');
  const geomValue = $('geomValue');
  const showLines = $<HTMLInputElement>('showLines');

  qSlider.value = String(initial.q);
  bSlider.value = String(initial.B);
  nSlider.value = String(initial.N);
  speedSlider.value = String(initial.speed);
  showLines.checked = initial.showLines;
  qValue.textContent = initial.q.toFixed(2);
  bValue.textContent = initial.B.toFixed(2);
  nValue.textContent = String(initial.N);
  speedValue.textContent = `${initial.speed.toFixed(2)}×`;
  aliveValue.textContent = String(initial.N);
  playBtn.textContent = initial.playing ? 'Pause' : 'Play';
  setGeometryButtons(initial.geometry);

  qSlider.addEventListener('input', () => {
    const v = parseFloat(qSlider.value);
    qValue.textContent = v.toFixed(2);
    hooks.onQChange(v);
  });
  bSlider.addEventListener('input', () => {
    const v = parseFloat(bSlider.value);
    bValue.textContent = v.toFixed(2);
    hooks.onBChange(v);
  });
  nSlider.addEventListener('input', () => {
    const v = parseInt(nSlider.value, 10);
    nValue.textContent = String(v);
    hooks.onNChange(v);
  });
  speedSlider.addEventListener('input', () => {
    const v = parseFloat(speedSlider.value);
    speedValue.textContent = `${v.toFixed(2)}×`;
    hooks.onSpeedChange(v);
  });

  let playing = initial.playing;
  playBtn.addEventListener('click', () => {
    playing = !playing;
    playBtn.textContent = playing ? 'Pause' : 'Play';
    hooks.onPlayToggle(playing);
  });
  respawnBtn.addEventListener('click', () => hooks.onRespawn());
  showLines.addEventListener('change', () => hooks.onShowLinesChange(showLines.checked));

  geomTorus.addEventListener('click', () => {
    setGeometryButtons('torus');
    hooks.onGeometryChange('torus');
  });
  geomCylinder.addEventListener('click', () => {
    setGeometryButtons('cylinder');
    hooks.onGeometryChange('cylinder');
  });

  function setGeometryButtons(g: Geometry): void {
    geomTorus.dataset.active = g === 'torus' ? 'true' : 'false';
    geomCylinder.dataset.active = g === 'cylinder' ? 'true' : 'false';
    geomValue.textContent = g === 'torus' ? 'Torus' : 'Cylinder';
  }

  return {
    setAliveCount(n: number) {
      aliveValue.textContent = String(n);
    },
  };
}
