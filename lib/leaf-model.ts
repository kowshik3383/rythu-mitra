import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { decode } from 'jpeg-js';
import { loadTensorflowModel } from 'react-native-fast-tflite';
import evaluation from '../assets/model/evaluation.json';
import { isLeafLabel, type LeafLabel } from './remedies';
import type { Crop } from './types';

let loaded: ReturnType<typeof openModel> | undefined;

async function openModel() {
  const asset = Asset.fromModule(require('../assets/model/leaf-pilot.tflite'));
  await asset.downloadAsync();
  const model = await loadTensorflowModel({ url: asset.localUri ?? asset.uri }, []);
  const input = model.inputs[0];
  const output = model.outputs[0];
  if (input?.dataType !== 'float32' || input.shape.join(',') !== `1,${evaluation.height},${evaluation.width},3` ||
      output?.dataType !== 'float32' || output.shape.join(',') !== `1,${evaluation.labels.length}`) {
    throw new Error('Leaf model tensor metadata does not match the evaluation card');
  }
  return model;
}

async function tensor(uri: string) {
  const context = ImageManipulator.manipulate(uri);
  context.resize({ width: evaluation.width, height: evaluation.height });
  try {
    const image = await context.renderAsync();
    try {
      const resized = await image.saveAsync({ format: SaveFormat.JPEG, compress: 1 });
      const file = new File(resized.uri);
      try {
        const rgb = decode(await file.bytes(), { useTArray: true, formatAsRGBA: false, maxResolutionInMP: 1, maxMemoryUsageInMB: 8 });
        if (rgb.width !== evaluation.width || rgb.height !== evaluation.height) throw new Error('Unexpected JPEG dimensions');
        const input = new Float32Array(rgb.data.length);
        for (let index = 0; index < rgb.data.length; index++) input[index] = rgb.data[index] / 127.5 - 1;
        return input.buffer;
      } finally { file.delete(); }
    } finally { image.release(); }
  } finally { context.release(); }
}

export type Diagnosis = { label: LeafLabel; score: number };
export async function classifyLeaf(uri: string, crop: Crop): Promise<Diagnosis | null> {
  loaded ??= openModel().catch((error) => { loaded = undefined; throw error; });
  const [model, input] = await Promise.all([loaded, tensor(uri)]);
  const [output] = await model.run([input]);
  if (!output || output.byteLength !== evaluation.labels.length * 4) return null;
  const scores = new Float32Array(output);
  if (scores.some((score) => !Number.isFinite(score) || score < 0 || score > 1)) return null;
  const [winner, runnerUp] = Array.from(scores.keys()).sort((a, b) => scores[b] - scores[a]);
  const label = evaluation.labels[winner];
  const score = scores[winner];
  if (!isLeafLabel(label) || !label.startsWith(`${crop}_`) || score < evaluation.threshold || score - scores[runnerUp] < evaluation.margin) return null;
  return { label, score };
}
