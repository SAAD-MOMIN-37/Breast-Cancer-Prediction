import modelJson from '../model/model.json'
import dataset from '../model/dataset.json'
import type { EnsembleModel } from '../model/ensemble'

export type Label = 'Benign' | 'Malignant'
export interface Case { label: Label; id: number; values: number[] }

export const model = modelJson as unknown as EnsembleModel
export const { stats, cases } = dataset as {
  stats: { min: number[]; max: number[]; mean: number[]; benign: number[]; malignant: number[] }
  cases: Case[]
}

export const MEASURES = ['Radius', 'Texture', 'Perimeter', 'Area', 'Smoothness', 'Compactness', 'Concavity', 'Concave points', 'Symmetry', 'Fractal dimension']
export const GROUPS = [
  { key: 'mean', name: 'Average', hint: 'Average of each measurement across every nucleus in the image.' },
  { key: 'se', name: 'Variation', hint: 'Standard error: how much each measurement varies between nuclei.' },
  { key: 'worst', name: 'Largest', hint: 'Mean of the three largest values found in the image.' },
] as const

/** 0–1 position of feature i within the dataset's range. */
export const norm = (values: number[], i: number) =>
  Math.min(1, Math.max(0, (values[i] - stats.min[i]) / (stats.max[i] - stats.min[i])))

/** A round step (1, 2 or 5 times a power of ten) giving about 100 steps across feature i's range. */
export function stepFor(i: number) {
  const raw = (stats.max[i] - stats.min[i]) / 100
  const p = 10 ** Math.floor(Math.log10(raw))
  const m = raw / p
  return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p
}
/** Digits after the decimal point that a step needs. */
export const decimalsFor = (step: number) => Math.max(0, -Math.floor(Math.log10(step) + 1e-9))
