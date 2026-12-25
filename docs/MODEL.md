# Model card

[Back to README](../README.md) · [Architecture](ARCHITECTURE.md) · [Safety](SAFETY.md) · [Design](DESIGN.md) · [API](API.md) · [Development](DEVELOPMENT.md)

## Summary

| | |
|---|---|
| Task | Classify an H&E stained breast biopsy image into 8 tumour types, and so into benign or malignant |
| Architecture | EfficientNet-B0 (`efficientnet_b0.ra_in1k` from timm), ImageNet pretrained, fine-tuned |
| Input | 224 × 224 RGB, ImageNet normalisation; five crops per image at inference |
| Outputs | `probs` (8 class probabilities), `cam` (8 × 7 × 7 activation maps), `feat` (1,280 pooled features) |
| Format | ONNX, fp16 weights, 8 MB |
| Intended use | Learning and demonstration of explainable, privacy-preserving medical image AI |
| Not for | Diagnosis, screening, treatment decisions, or any photo that is not a lab microscope slide |

## Data

**BreakHis** (Spanhol et al., 2016, CC BY 4.0): 7,909 images of breast tumour tissue from 82 patients, captured at
40×, 100×, 200× and 400×, 700 × 460 px PNG.

| Benign | Malignant |
|---|---|
| Adenosis | Ductal carcinoma |
| Fibroadenoma | Lobular carcinoma |
| Phyllodes tumour | Mucinous carcinoma |
| Tubular adenoma | Papillary carcinoma |

### Patient-wise split (seed 37)

| Split | Patients | Images |
|---|---|---|
| Train | 52 | 4,904 |
| Validation | 12 | 1,142 |
| Test | 17 | 1,863 |

No patient appears in more than one split. The test patients were used only for the final numbers below and for the
sample images shown in the app.

## Training recipe

| Setting | Value |
|---|---|
| Epochs | 18 |
| Batch size | 48 |
| Optimiser | AdamW, learning rate 6e-4, weight decay 0.05 |
| Schedule | One-cycle, 12% warm-up |
| Loss | Cross-entropy with label smoothing 0.1 |
| Regularisation | Dropout 0.3, stochastic depth 0.1 |
| Class balance | Weighted random sampler |
| Augmentation | Random resized crop (25 to 100% area), horizontal and vertical flips, 90° rotations, colour jitter for stain and scanner variation |
| Checkpoint | Best validation score: patient-level balanced type accuracy + image-level balanced type accuracy + binary balanced accuracy |
| Hardware | One NVIDIA RTX 3050 laptop GPU, PyTorch with CUDA 12.8 |

A 288 px variant was also trained and compared. The 224 px model was kept as the best overall, and it is also the
smaller and faster of the two in the browser.

### Inference

1. Resize the image so its short side is 280 px.
2. Cut five 224 px crops: centre and four corners.
3. Run all five, average the eight probabilities.
4. P(malignant) is the sum of the four malignant types. The verdict is malignant above 0.5.
5. The heat map is the activation map of the top type from each crop, placed back where the crop came from.

The browser and the Python service use the same ONNX file and the same steps.

## Results on the 17 test patients

### Image level (1,863 images)

| Metric | Value |
|---|---|
| Benign vs malignant accuracy | 94.9% |
| Balanced accuracy | 95.5% |
| Sensitivity (malignant caught) | 94.1% |
| Specificity (benign cleared) | 97.0% |
| ROC AUC | 0.987 |
| Tumour type accuracy | 46.2% |
| Tumour type balanced accuracy | 35.6% |
| Tumour type macro F1 | 0.34 |

### Patient level (average of each patient's images)

| Metric | Value |
|---|---|
| Benign vs malignant | 17 of 17 correct |
| Tumour type | 9 of 17 correct (52.9%) |

The closest call was a papillary carcinoma patient read at 52.1% malignant.

### By magnification

| Magnification | Binary accuracy | Type accuracy |
|---|---|---|
| 40× | 95.9% | 54.3% |
| 100× | 96.3% | 42.9% |
| 200× | 96.5% | 46.3% |
| 400× | 90.3% | 40.4% |

## Limitations

- **Small patient count.** 82 patients in total and 17 in the test set. A different split would move these numbers,
  especially for tumour type.
- **Tumour type is unreliable.** The benign/malignant call is strong; the exact type is right less than half the time
  per image. The app presents type as "most likely", never as a finding.
- **One source.** All images come from one lab and scanner. Other stains, scanners or preparation will be worse, and
  the colour check may refuse them.
- **Image patches, not whole slides.** Pathologists read whole slides with clinical context. This model sees one field of view.
- **Not validated clinically.** No prospective study, no regulatory review.

## Reproducing

Scripts are in [`training/`](../training). The full sequence is in [DEVELOPMENT.md](DEVELOPMENT.md#retrain-the-model).
