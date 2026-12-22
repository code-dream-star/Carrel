<script setup lang="ts">
import type { CSSProperties } from 'vue'

type Flake = {
  left: number
  size: number
  duration: number
  delay: number
  drift: number
  opacity: number
}

type FlakeStyle = CSSProperties & {
  '--flake-drift': string
  '--flake-opacity': string
}

/** Deterministic pseudo-random generator keeps the snowfall identical between renders. */
function seeded(seed: number): number {
  const value = Math.sin(seed * 12.9898 + 78.233) * 43758.5453
  return value - Math.floor(value)
}

const flakes: Flake[] = Array.from({ length: 18 }, (_, index) => {
  const near = seeded(index + 1.7)
  return {
    left: seeded(index * 3.1 + 0.7) * 106 - 3,
    size: 2 + near * 4,
    duration: 18 + seeded(index * 5.3 + 2.1) * 18,
    delay: -seeded(index * 7.7 + 4.2) * 34,
    drift: (seeded(index * 9.1 + 5.3) - 0.5) * 220,
    opacity: 0.12 + near * 0.3,
  }
})

function flakeStyle(flake: Flake): FlakeStyle {
  return {
    left: `${flake.left.toFixed(2)}%`,
    width: `${flake.size.toFixed(2)}px`,
    height: `${flake.size.toFixed(2)}px`,
    animationDuration: `${flake.duration.toFixed(2)}s`,
    animationDelay: `${flake.delay.toFixed(2)}s`,
    '--flake-drift': `${flake.drift.toFixed(1)}px`,
    '--flake-opacity': flake.opacity.toFixed(2),
  }
}
</script>

<template>
  <div class="snowfall" aria-hidden="true">
    <span
      v-for="(flake, index) in flakes"
      :key="index"
      class="snowflake"
      :style="flakeStyle(flake)"
    />
  </div>
</template>

<style scoped>
.snowfall {
  position: fixed;
  inset: 0;
  z-index: 2;
  overflow: hidden;
  pointer-events: none;
}

.snowflake {
  position: absolute;
  top: -40px;
  border-radius: 50%;
  background: #fff;
  animation-name: snow-fall;
  animation-timing-function: linear;
  animation-iteration-count: infinite;
  will-change: transform, opacity;
}

@keyframes snow-fall {
  0% {
    opacity: 0;
    transform: translate3d(0, -12vh, 0);
  }

  9% {
    opacity: var(--flake-opacity);
  }

  86% {
    opacity: var(--flake-opacity);
  }

  100% {
    opacity: 0;
    transform: translate3d(var(--flake-drift), 112vh, 0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .snowfall {
    display: none;
  }
}
</style>
