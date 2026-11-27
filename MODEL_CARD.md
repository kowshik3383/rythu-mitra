# Leaf scan pilot model

**Pilot in progress.** `assets/model/leaf-pilot.tflite` is a MobileNetV2 image classifier with a multinomial logistic regression head. It runs on Android CPU, from a bundled asset, without sending images or calling an API. The label set contains **six diseases across two crops**, plus one healthy-appearance label per crop and a chilli out-of-scope reject class.

| Crop | Disease labels |
| --- | --- |
| Chilli | Cercospora leaf spot, powdery mildew |
| Cotton | Alternaria leaf spot, bacterial blight, Fusarium wilt, Verticillium wilt |

## Training and phone preprocessing

Read the selected crop and one photo. Decode with EXIF orientation applied. Stretch the full image to **96 × 96**, using bilinear filtering, with no aspect padding, crop or letterbox. Encode/decode the resized RGB image as JPEG at maximum quality. Drop alpha, keep RGB in channel order, and convert interleaved channel values to float32 using **`value / 127.5 - 1`**. TFLite input is NHWC `[1, 96, 96, 3]` and output is `[1, 9]` float32 softmax scores. The ordered labels are in `assets/model/evaluation.json`. Pillow is used on desktop and Expo ImageManipulator plus `jpeg-js` on device. Native bilinear downsampling and JPEG quantization may differ slightly from Pillow. Check orientation and actual predictions on the Android pilot devices.

Accept only when the global winner belongs to the selected crop and is an in-scope label, its score is at least **0.80**, and it leads the second score by at least **0.15**. Otherwise the app abstains with photo tips. Output “confidence” is a model score. Wilts in particular can require examination of the whole plant. The app gives limited next steps and refers users to an extension officer for confirmation. Ask an extension officer to review the Telugu guidance before field use.

## Sources and reproduction

- Cotton archive · Ripon et al. (2025), *Cotton Leaf Image Dataset for Disease Classification*, Mendeley Data V1, CC BY 4.0. Used the original 58.1 MB archive, excluding the supplied augmented dataset. SHA-256 `f1c666c029d7284e86f79597154bfb5270efd79d4fd352a7b2803ccdd1bbc4c3`. [Dataset record](https://data.mendeley.com/datasets/t9hgvk2h9p/1)
- Chilli archive · Aishwarya M. P. and Padmanabha Reddy (2024), *chilli dataset*, V2, CC BY 4.0. Used healthy, cercospora and powdery mildew folders as supported labels. Nutritional and murda-complex images form the out-of-scope class. The download uses RAR format. SHA-256 `ec311a5b7acda4e384adaa710a074e0e6fdfab58baa248953a624d0189f9f21f`. [Dataset record](https://data.mendeley.com/datasets/tf9dtfz9m6/2) · [Archive](https://data.mendeley.com/public-files/datasets/tf9dtfz9m6/files/71452a49-947d-4b1f-a898-d51c8e351a53/file_downloaded)
- Frozen backbone · Keras MobileNetV2 ImageNet weights, alpha 0.35, 96 × 96, no classification head. SHA-256 `0fafa66a891086408fdeb082ae06e6600daf3266cc642e4f5154d5ba3babe3d1`. [Keras MobileNet source](https://github.com/keras-team/keras/blob/master/keras/src/applications/mobilenet_v2.py) · [Weights](https://storage.googleapis.com/tensorflow/keras-applications/mobilenet_v2/mobilenet_v2_weights_tf_dim_ordering_tf_kernels_0.35_96_no_top.h5)
- Guidance references · Use source descriptions to guide confirmation and basic observation. [NIPHM chilli IPM](https://niphm.gov.in/IPMPackages/Chillies-Capsicum-R.pdf) · [NIPHM cotton IPM](https://niphm.gov.in/IPMPackages/Cotton.pdf)

The project bundles transformed model weights and evaluation counts. The source images stay in the original datasets. The [CC BY 4.0 terms](https://creativecommons.org/licenses/by/4.0/) apply to the attributed datasets. To reproduce on Python 3.12 with system `libarchive`, install `tensorflow-cpu==2.21.0`, `numpy==2.3.5`, `scikit-learn==1.8.0`, `Pillow==13.0.0` and `libarchive-c==5.3`. Download the exact archive and H5 files above, then run:

```sh
python scripts/train_leaf_model.py \
  --cotton cotton.zip --chilli chilli.rar --weights mobilenet.h5 --output assets/model
```

## Evaluation results

The training script drops exact duplicates and images within four bits of a previous 64-bit difference hash before splitting. It uses a seeded 70/15/15 image-level split for known classes and a 60/20/20 split for the chilli out-of-scope examples. The model had 1,056 training images including reject examples. The threshold was selected on the validation split under a precision and abstention requirement. Results below come from running the exported TFLite file. Dataset scores do not establish field performance.

| Metric | Validation | Separate test |
| --- | --- | --- |
| In-scope top-1 accuracy before abstention | **89.0%** (178/200) | **87.0%** (174/200) |
| In-scope images given a result | 172/200 | 171/200 |
| Out-of-scope images incorrectly given a result | 4/42 | 4/42 |
| Correct among all results shown | 162/176 (92.0%) | 160/175 (91.4%) |

The split has no reliable farm or plant identifiers. Some images may show the same plants or acquisition conditions despite duplicate filtering. The out-of-scope set covers two chilli symptom folders only. Other crops, unsuitable photos and unfamiliar diseases can still receive a confident label. The chilli healthy class had only 4/11 correct in the separate test. Review class-level counts in `evaluation.json` and complete independent field testing before release. Avoid making treatment decisions on the basis of one image.
