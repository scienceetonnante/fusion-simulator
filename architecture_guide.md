# Project Architecture for Interactive Simulations

## Overview

Pragmatic architecture for building embeddable interactive simulations (physics, biology, economics, agent-based models) using TypeScript and Vite for maintainable, type-safe development.

## Core Principles

1. **Separation of Concerns**: Independent simulation logic, visualization, and user interaction
2. **Domain Clarity**: Code reads like the domain (equations, biological rules, economic models)
3. **Type Safety**: Catch domain calculation errors at compile time
4. **Embeddability**: Simple single-file embedding for end users
5. **Pragmatic Complexity**: Add structure only when it improves maintainability

## Technology Stack

- **TypeScript**: Type-safe development, better IDE support
- **Vite**: Fast dev server, optimized builds, minimal config
- **HTML5 Canvas/WebGL**: High-performance rendering (or SVG for graphs)
- **Modern CSS**: Simple styling
- **No heavy frameworks**: Stay lean and focused

## Three-Layer Architecture

### Layer 1: Simulation (Domain Logic)

**Responsibilities**:
- State representation
- Time evolution (ODEs, update rules, transitions)
- Domain-specific calculations

**Rules**:
- No DOM manipulation
- No rendering code
- No UI dependencies
- Pure functions where possible
- Easily testable in isolation


### Layer 2: Rendering (Visualization)

**Responsibilities**:
- Draw entities (particles, agents, graphs, fields)
- Visual styling
- Camera/viewport management
- Animation coordination

**Rules**:
- Reads state only (never modifies)
- Handles Canvas/WebGL/SVG details
- Manages visual performance
- Independent of computation method


### Layer 3: UI/Controls (Interaction)

**Responsibilities**:
- Parameter controls (sliders, buttons, presets)
- Play/pause/reset functionality
- Event handling

**Rules**:
- Modifies simulation parameters
- Triggers renderer updates
- Handles DOM events only
- Manages control state


## Project Structure

```
project-root/
├── src/
│   ├── simulation/
│   ├── rendering/
│   ├── ui/
│   ├── base.css      # Global styles shared with other projects, do not modify.
│   ├── styles.css    # Project-specific styles 
│   ├── main.ts       # Application orchestration
│   └── types.ts      # Shared type definitions
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
└── README.md
```

## Essential Configuration

**package.json scripts**:
- `dev`: Development with hot reload
- `build`: TypeScript compile + optimized bundle
- `preview`: Test production build

**vite.config.ts**: Configure library mode for UMD/ES output

IMPORTANT : use relative path for the config (base: './') because the build will be deployed on another website.

**tsconfig.json**: Strict mode enabled, ES2020+ target

## Development Workflow

```bash
npm install          # Setup
npm run dev          # Development (localhost:5173)
npm run build        # Production build → dist/
npm run preview      # Test production build
```

## Build Output

Within `dist`

Users embed with a single script tag—they never see TypeScript/Vite.

## Communication Between Layers

**Main orchestration** (main.ts):
- Instantiates all three layers
- Runs animation loop: `simulation.step()` → `renderer.render()`
- Connects controls to parameter updates
- Exports factory function for embedding

**Type-safe interfaces**:
- `Simulation`: exposes `state`, `step(dt)`, `reset(params)`
- `Renderer`: exposes `render(state)`, `resize(w, h)`
- `Controls`: exposes event callbacks for parameter changes

## Type Safety for Domain Logic

Use TypeScript to:
- Distinguish vector dimensions (2D vs 3D)
- Prevent unit mixing (meters vs pixels)
- Document physics/biology concepts in types
- Catch calculation errors at compile time

Avoid `any` types in domain logic.

## Common Pitfalls to Avoid

- ❌ Over-abstraction before it's needed
- ❌ Rendering code inside simulation logic
- ❌ Hidden mutable state
- ❌ Using `any` to bypass type checking
- ❌ Premature optimization (profile first)
- ❌ Complex build configurations

## Testing Strategy

- **Simulation**: Unit tests for accuracy, conservation laws, boundary conditions
- **Rendering**: Visual regression, performance benchmarks
- **Integration**: End-to-end user workflows

Use Vitest or similar for TypeScript testing.

## Performance

**Profile before optimizing**:
- Most simulations are rendering-bound, not compute-bound
- Use `performance.now()` to measure bottlenecks
- Common wins: object pooling, spatial hashing, TypedArrays, requestAnimationFrame

## When to Refactor

- Single file exceeds ~300 lines
- Copying code between simulations
- Bug fixes touch unrelated code
- Adding features requires understanding everything

## Distribution & Embedding

Build produces single JS + CSS files. Users include via:
- `<script src="your-simulation.umd.js">` (UMD)
- `import { create } from 'your-simulation.js'` (ES module)

Factory function: `YourSimulation.create(containerId, params)`

---

*Start with this structure. The TypeScript compiler catches domain errors. Vite handles the build. Users get simple embedding. Refactor only when complexity justifies it.*
