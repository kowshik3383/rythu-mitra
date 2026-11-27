"""Train a reproducible research pilot using the two archives listed in MODEL_CARD.md."""
import argparse
from collections import Counter
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path

import libarchive
import numpy as np
from PIL import Image, ImageOps
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
import tensorflow as tf

CLASSES = {
    'Alternaria Leaf Spot': 'cotton_alternaria', 'Bacterial Blight': 'cotton_blight',
    'Fusarium Wilt': 'cotton_fusarium', 'Healthy Leaf': 'cotton_healthy',
    'Verticillium Wilt': 'cotton_verticillium', 'cercospora': 'chilli_cercospora',
    'healthy': 'chilli_healthy', 'powdery mildew': 'chilli_mildew',
}
OUT_OF_SCOPE = {'murda complex(mites,trips)', 'nutritional'}
SIDE = 96
SEED = 113
MARGIN = 0.15


def read_images(archives):
    seen = set()
    perceptual = []
    labels = []
    pixels = []
    dropped = Counter()
    for archive in archives:
        with libarchive.file_reader(str(archive)) as entries:
            for entry in entries:
                parts = Path(entry.pathname).parts
                if not entry.isfile or len(parts) < 2 or Path(parts[-1]).suffix.lower() not in {'.png', '.jpg', '.jpeg'}:
                    continue
                folder = parts[-2]
                label = CLASSES.get(folder, 'chilli_other' if folder in OUT_OF_SCOPE else None)
                if label is None:
                    raise ValueError(f'Unknown label folder {folder}')
                raw = b''.join(entry.get_blocks())
                fingerprint = sha256(raw).digest()
                image = ImageOps.exif_transpose(Image.open(BytesIO(raw))).convert('RGB')
                small = np.asarray(image.convert('L').resize((9, 8), Image.Resampling.BILINEAR))
                signature = int.from_bytes(np.packbits(small[:, 1:] > small[:, :-1]).tobytes(), 'big')
                if fingerprint in seen or any((other ^ signature).bit_count() <= 4 for other in perceptual):
                    dropped[label] += 1
                    continue
                seen.add(fingerprint)
                perceptual.append(signature)
                stretched = image.resize((SIDE, SIDE), Image.Resampling.BILINEAR)
                jpeg = BytesIO()
                stretched.save(jpeg, format='JPEG', quality=100)
                pixels.append(np.asarray(Image.open(jpeg), dtype=np.uint8))
                labels.append(label)
    return np.array(pixels), np.array(labels), dropped


def summary(probabilities, labels, classes, threshold):
    order = np.argsort(probabilities, axis=1)
    ranked = np.take_along_axis(probabilities, order, axis=1)
    names = classes[order[:, -1]]
    known = labels != 'chilli_other'
    accepted = (ranked[:, -1] >= threshold) & ((ranked[:, -1] - ranked[:, -2]) >= MARGIN)
    accepted &= names != 'chilli_other'
    accepted &= np.char.partition(names, '_')[:, 0] == np.char.partition(labels, '_')[:, 0]
    correct = names == labels
    return {
        'known_n': int(known.sum()), 'top1_correct': int((correct & known).sum()), 'top1_accuracy': float(correct[known].mean()),
        'accepted_known': int((known & accepted).sum()), 'correct_accepted': int((correct & accepted).sum()),
        'out_of_scope_n': int((~known).sum()), 'accepted_out_of_scope': int((~known & accepted).sum()),
        'per_class': {label: {'n': int((labels == label).sum()), 'correct': int(((labels == label) & correct).sum()),
                              'accepted_correct': int(((labels == label) & correct & accepted).sum())} for label in sorted(set(labels[known]))},
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--cotton', required=True, type=Path)
    parser.add_argument('--chilli', required=True, type=Path)
    parser.add_argument('--weights', required=True, type=Path)
    parser.add_argument('--output', required=True, type=Path)
    args = parser.parse_args()
    tf.keras.utils.set_random_seed(SEED)
    pictures, labels, dropped = read_images([args.cotton, args.chilli])
    known = np.flatnonzero(labels != 'chilli_other')
    other = np.flatnonzero(labels == 'chilli_other')
    train, remaining = train_test_split(known, test_size=0.30, random_state=SEED, stratify=labels[known])
    validation, test = train_test_split(remaining, test_size=0.50, random_state=SEED, stratify=labels[remaining])
    other_train, other_remaining = train_test_split(other, test_size=0.40, random_state=SEED)
    other_validation, other_test = train_test_split(other_remaining, test_size=0.50, random_state=SEED)
    train = np.r_[train, other_train]
    validation = np.r_[validation, other_validation]
    test = np.r_[test, other_test]
    backbone = tf.keras.applications.MobileNetV2(input_shape=(SIDE, SIDE, 3), alpha=0.35, include_top=False, pooling='avg', weights=None)
    backbone.load_weights(args.weights)
    normalized = pictures.astype(np.float32) / 127.5 - 1
    embeddings = np.concatenate([backbone(batch, training=False).numpy() for batch in np.array_split(normalized[train], 36)])
    classifier = LogisticRegression(C=3, max_iter=1000, class_weight='balanced', random_state=SEED).fit(embeddings, labels[train])
    head = tf.keras.layers.Dense(len(classifier.classes_), activation='softmax')
    model = tf.keras.Sequential([tf.keras.Input(shape=(SIDE, SIDE, 3)), backbone, head])
    head.set_weights([classifier.coef_.T.astype(np.float32), classifier.intercept_.astype(np.float32)])
    converter = tf.lite.TFLiteConverter.from_keras_model(model)
    converter.optimizations = [tf.lite.Optimize.DEFAULT]
    exported = converter.convert()
    interpreter = tf.lite.Interpreter(model_content=exported, num_threads=2)
    interpreter.allocate_tensors()
    input_index = interpreter.get_input_details()[0]['index']
    output_index = interpreter.get_output_details()[0]['index']

    def predict(indices):
        results = []
        for index in indices:
            interpreter.set_tensor(input_index, normalized[index:index + 1])
            interpreter.invoke()
            results.append(interpreter.get_tensor(output_index)[0])
        return np.stack(results)

    val_results = predict(validation)
    for candidate in [0.75, 0.80, 0.85, 0.90, 0.93, 0.95, 0.97, 0.99, 0.995]:
        stats = summary(val_results, labels[validation], classifier.classes_, candidate)
        accepted = stats['accepted_known'] + stats['accepted_out_of_scope']
        print(f'Validation threshold {candidate}: {stats}', flush=True)
        if accepted and stats['correct_accepted'] / accepted >= 0.90 and stats['accepted_out_of_scope'] <= 0.15 * stats['out_of_scope_n']:
            break
    else:
        raise ValueError('No threshold passed the validation targets')
    args.output.mkdir(parents=True, exist_ok=True)
    (args.output / 'leaf-pilot.tflite').write_bytes(exported)
    report = {
        'labels': classifier.classes_.tolist(), 'width': SIDE, 'height': SIDE, 'threshold': candidate, 'margin': MARGIN,
        'model_sha256': sha256(exported).hexdigest(), 'dropped_near_or_exact_duplicates': dict(dropped),
        'training_n': len(train), 'validation': stats,
        'test': summary(predict(test), labels[test], classifier.classes_, candidate),
    }
    (args.output / 'evaluation.json').write_text(json.dumps(report, indent=2) + '\n')
    print(json.dumps(report, indent=2))


if __name__ == '__main__':
    main()
