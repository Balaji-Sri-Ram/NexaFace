"""
Threshold calibration & validation script for SFace cosine similarity.

Usage:
    python calibrate.py --dataset-dir ./validation_faces

Expected dataset structure:
    validation_faces/
        person_1/
            img1.jpg
            img2.jpg
        person_2/
            img1.jpg
            img2.jpg

Computes genuine (same-person) and impostor (different-person) cosine similarity
distributions using YuNet + SFace, evaluates candidate thresholds from 0.20 to 0.70,
and reports FAR (False Acceptance Rate) and FRR (False Rejection Rate).
"""

import argparse
import glob
import os
from itertools import combinations
from typing import Dict, List, Tuple

import cv2
import numpy as np

from services.face_service import FaceService


def load_embeddings(service: FaceService, dataset_dir: str) -> Dict[str, List[List[float]]]:
    person_embs: Dict[str, List[List[float]]] = {}
    for person in sorted(os.listdir(dataset_dir)):
        p_dir = os.path.join(dataset_dir, person)
        if not os.path.isdir(p_dir):
            continue
        embs: List[List[float]] = []
        for path in sorted(glob.glob(os.path.join(p_dir, "*"))):
            img = cv2.imread(path)
            if img is None:
                continue
            det = service.detect_single_face(img, min_face_size=50, min_blur_var=15.0)
            if det["status"] == "ok":
                embs.append(service.extract_embedding(img, det["_face_row"]))
        if embs:
            person_embs[person] = embs
    return person_embs


def evaluate_thresholds(
    genuine: List[float], impostor: List[float]
) -> Tuple[float, float, float]:
    best_thresh = 0.363
    best_eer_diff = 1.0
    best_far = 0.0
    best_frr = 0.0

    print("\nThreshold |   FAR (%)   |   FRR (%)")
    print("-" * 38)
    for t in np.arange(0.20, 0.71, 0.05):
        far = sum(1 for s in impostor if s >= t) / max(1, len(impostor))
        frr = sum(1 for s in genuine if s < t) / max(1, len(genuine))
        print(f"  {t:0.3f}   |   {far * 100:6.2f}%   |   {frr * 100:6.2f}%")
        diff = abs(far - frr)
        if diff < best_eer_diff:
            best_eer_diff = diff
            best_thresh = float(round(t, 3))
            best_far = far
            best_frr = frr

    return best_thresh, best_far, best_frr


def main():
    parser = argparse.ArgumentParser(description="Calibrate SFace cosine threshold.")
    parser.add_argument("--dataset-dir", type=str, default="", help="Folder of person subdirs")
    args = parser.parse_args()

    service = FaceService()
    if not args.dataset_dir or not os.path.isdir(args.dataset_dir):
        print("No --dataset-dir provided or directory not found.")
        print("OpenCV Zoo SFace official LFW-calibrated cosine threshold: 0.363")
        print("To calibrate on your organization's webcam dataset, run:")
        print("  python calibrate.py --dataset-dir <path_to_labeled_face_folders>")
        return

    person_embs = load_embeddings(service, args.dataset_dir)
    genuine: List[float] = []
    impostor: List[float] = []

    people = list(person_embs.keys())
    for p in people:
        for a, b in combinations(person_embs[p], 2):
            genuine.append(service.cosine_similarity(a, b))

    for p1, p2 in combinations(people, 2):
        for a in person_embs[p1]:
            for b in person_embs[p2]:
                impostor.append(service.cosine_similarity(a, b))

    print(f"Loaded {len(people)} identities | Genuine pairs: {len(genuine)} | Impostor pairs: {len(impostor)}")
    if not genuine or not impostor:
        print("Need at least 2 identities with >=2 valid face images each.")
        return

    best_t, far, frr = evaluate_thresholds(genuine, impostor)
    print(f"\nRecommended EER threshold: {best_t} (FAR={far*100:.2f}%, FRR={frr*100:.2f}%)")


if __name__ == "__main__":
    main()
