<script setup lang="ts">
import { useToolStorage } from '@/composables/useToolStorage'
import { useDebounceFn } from '@vueuse/core'
import { computed, onUnmounted, reactive } from 'vue'
import {
  compareSize,
  drawCompare,
  encodeSprite,
  imageSize,
  loadImage,
  type SpriteFormat,
  type SpriteSize,
} from './_sprite'

type SlotName = 'light' | 'dark'

interface LoadedImage {
  file: File
  url: string
  image: ImageBitmap | HTMLImageElement
  size: SpriteSize
}

const FORMATS: { label: string; value: SpriteFormat; ext: string }[] = [
  { label: 'PNG', value: 'image/png', ext: 'png' },
  { label: 'WebP', value: 'image/webp', ext: 'webp' },
  { label: 'JPEG', value: 'image/jpeg', ext: 'jpg' },
]

const angle = useToolStorage<number>(0, 'angle')
const format = useToolStorage<SpriteFormat>('image/png', 'format')
const quality = useToolStorage<number>(0.92, 'quality')

const state = reactive({
  light: null as LoadedImage | null,
  dark: null as LoadedImage | null,
  resultUrl: '',
  resultBlob: null as Blob | null,
  error: '',
  isRendering: false,
  dragging: '' as SlotName | '',
})

const slots = computed(() => [
  { key: 'light' as const, label: 'Light image', value: state.light },
  { key: 'dark' as const, label: 'Dark image', value: state.dark },
])

const isLossy = computed(() => format.value !== 'image/png')
const qualityPercent = computed(() => Math.round(quality.value * 100))
const emptyHint = computed(() => {
  if (state.isRendering) return 'Merging…'
  return 'Drop a light and a dark image to merge them'
})

const outputSize = computed(() => {
  const { light, dark } = state
  if (!light || !dark) return ''

  const size = compareSize(light.size, dark.size)
  return `${size.width}×${size.height}`
})

const hasSizeMismatch = computed(() => {
  const { light, dark } = state
  if (!light || !dark) return false

  return light.size.width !== dark.size.width || light.size.height !== dark.size.height
})

let renderToken = 0

function errorMessage(e: unknown) {
  return e instanceof Error ? e.message : String(e)
}

async function setImage(slot: SlotName, file: File) {
  state.error = ''

  if (!file.type.startsWith('image/')) {
    state.error = 'Please drop an image file.'
    return
  }

  let image: ImageBitmap | HTMLImageElement
  try {
    image = await loadImage(file)
  } catch (e) {
    state.error = errorMessage(e)
    return
  }

  releaseSlot(slot)
  state[slot] = { file, url: URL.createObjectURL(file), image, size: imageSize(image) }

  await render()
}

function releaseSlot(slot: SlotName) {
  const current = state[slot]
  if (!current) return

  URL.revokeObjectURL(current.url)
  if (current.image instanceof ImageBitmap) current.image.close()
  state[slot] = null
}

function onFileInput(slot: SlotName, e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''

  if (file) setImage(slot, file)
}

function onDrop(slot: SlotName, e: DragEvent) {
  e.preventDefault()
  state.dragging = ''

  const file = e.dataTransfer?.files?.[0]
  if (file) setImage(slot, file)
}

async function render() {
  const { light, dark } = state
  if (!light || !dark) return

  const token = ++renderToken
  state.isRendering = true
  state.error = ''

  try {
    const canvas = drawCompare(
      { image: light.image, ...light.size },
      { image: dark.image, ...dark.size },
      angle.value,
      format.value,
    )
    const blob = await encodeSprite(canvas, format.value, quality.value)

    // A newer render started while this one was encoding.
    if (token !== renderToken) return

    if (state.resultUrl) URL.revokeObjectURL(state.resultUrl)
    state.resultUrl = URL.createObjectURL(blob)
    state.resultBlob = blob
  } catch (e) {
    if (token !== renderToken) return
    state.error = errorMessage(e)
  } finally {
    if (token === renderToken) state.isRendering = false
  }
}

const renderDebounced = useDebounceFn(render, 80)

function setAngle(value: number) {
  if (!Number.isFinite(value)) return

  angle.value = Math.round((((value % 360) + 360) % 360) * 100) / 100
  renderDebounced()
}

function onAngleSlide(e: Event) {
  setAngle(Number((e.target as HTMLInputElement).value))
}

function onAngleTyped(e: Event) {
  const input = e.target as HTMLInputElement
  if (input.value.trim() === '') {
    input.value = String(angle.value)
    return
  }

  setAngle(Number(input.value))
  input.value = String(angle.value)
}

function applyFormat(e: Event) {
  format.value = (e.target as HTMLSelectElement).value as SpriteFormat
  render()
}

function applyQuality(e: Event) {
  quality.value = Number((e.target as HTMLInputElement).value)
  render()
}

function download() {
  if (!state.resultBlob || !state.resultUrl) return

  const ext = FORMATS.find((n) => n.value === format.value)?.ext ?? 'png'
  const link = document.createElement('a')
  link.href = state.resultUrl
  link.download = `light-dark-compare.${ext}`
  link.click()
}

onUnmounted(() => {
  releaseSlot('light')
  releaseSlot('dark')
  if (state.resultUrl) URL.revokeObjectURL(state.resultUrl)
})
</script>

<template>
  <div class="flex h-full">
    <div class="w-64 border-(0 r solid gray-2) flex flex-col p-4 gap-4 shrink-0 overflow-auto">
      <div v-for="slot in slots" :key="slot.key" class="text-sm text-gray-5">
        <div class="mb-2 font-medium">{{ slot.label }}</div>

        <label
          class="flex flex-col items-center justify-center h-24 p-1 border-(2 dashed gray-3) rounded-lg cursor-pointer overflow-hidden transition-colors hover:border-blue-4"
          :class="{ 'border-blue-5 bg-blue-1': state.dragging === slot.key }"
          @dragover.prevent="state.dragging = slot.key"
          @dragleave.prevent="state.dragging = ''"
          @drop="onDrop(slot.key, $event)"
        >
          <img
            v-if="slot.value"
            :src="slot.value.url"
            :alt="slot.label"
            class="max-h-full max-w-full object-contain"
          />
          <template v-else>
            <div class="i-carbon:image text-2xl text-gray-4 mb-1" />
            <span class="text-xs text-gray-4">Drop or click</span>
          </template>
          <input
            type="file"
            accept="image/*"
            class="hidden"
            @change="onFileInput(slot.key, $event)"
          />
        </label>

        <div v-if="slot.value" class="mt-1 text-xs text-gray-4 truncate">
          {{ slot.value.file.name }} · {{ slot.value.size.width }}×{{ slot.value.size.height }}
        </div>
      </div>

      <div class="text-sm text-gray-5">
        <div class="mb-1 flex items-center justify-between">
          <span>Split angle</span>
          <span class="flex items-center gap-1">
            <input
              type="number"
              class="angle-input"
              min="0"
              max="359"
              step="1"
              :value="angle"
              @change="onAngleTyped"
              @keyup.enter="onAngleTyped"
            />
            <span class="text-xs text-gray-4">°</span>
          </span>
        </div>
        <input
          type="range"
          min="0"
          max="359"
          step="1"
          :value="angle"
          class="w-full"
          @input="onAngleSlide"
        />
        <div class="flex justify-between text-xs text-gray-4">
          <span>Light</span>
          <span>Dark</span>
        </div>
      </div>

      <p v-if="outputSize" class="text-xs text-gray-4">
        Output {{ outputSize }}
        <span v-if="hasSizeMismatch"> · sizes differ, both are fitted and centered</span>
      </p>

      <div class="text-sm text-gray-5">
        <div class="mb-1">Format</div>
        <select
          :value="format"
          class="w-full px-2 py-1 border-(1 solid gray-3) rounded text-sm bg-white"
          @change="applyFormat"
        >
          <option v-for="item in FORMATS" :key="item.value" :value="item.value">
            {{ item.label }}
          </option>
        </select>
      </div>

      <div v-if="isLossy" class="text-sm text-gray-5">
        <div class="mb-1">Quality {{ qualityPercent }}%</div>
        <input
          type="range"
          min="0.1"
          max="1"
          step="0.01"
          :value="quality"
          class="w-full"
          @change="applyQuality"
        />
      </div>

      <button class="download" :disabled="!state.resultBlob" @click="download">
        <i class="i-carbon:download mr-1"></i>
        Download
      </button>

      <p class="text-xs text-gray-4">
        Images stay in this tab; only the settings above are remembered.
      </p>
    </div>

    <div class="flex-1 flex flex-col overflow-hidden">
      <div v-if="state.error" class="p-3 text-red-5 text-sm bg-red-1 border-(0 b solid red-2)">
        {{ state.error }}
      </div>

      <div v-if="state.resultUrl" class="preview flex-1 overflow-auto p-4 flex items-center justify-center">
        <img :src="state.resultUrl" alt="Merged image" class="max-w-full max-h-full object-contain" />
      </div>

      <div
        v-else
        class="flex flex-col items-center justify-center h-full text-gray-4 text-sm gap-2"
      >
        <div class="i-carbon:contrast text-4xl" />
        <p>{{ emptyHint }}</p>
      </div>
    </div>
  </div>
</template>

<style lang="less" scoped>
.preview {
  background-image: repeating-conic-gradient(#f6f6f6 0 25%, #fff 0 50%);
  background-size: 16px 16px;
}

.angle-input {
  --uno: w-14 px-1 py-0.5 text-xs text-right rounded font-mono;
  --uno: border-(1 solid gray-3) bg-white;
}

.download {
  --uno: flex items-center justify-center w-full px-2 py-2 rounded;
  --uno: bg-blue-5 c-white border-0 cursor-pointer text-sm;

  &:hover:not(:disabled) {
    --uno: bg-blue-6;
  }

  &:disabled {
    --uno: bg-gray-3 cursor-not-allowed;
  }
}
</style>
