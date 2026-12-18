"""The teacher: V-JEPA 2 ViT-L with fine-tuned top blocks on three crops (KOICA notebook sections 9 and 13).

Weights load from a KOICA fold file (`top.*` and `cls.*` keys in safetensors). One clip of 10 frames per second
(frames 0, 3, ..., 27), as in the multi-person runs."""
import math
from pathlib import Path

import numpy as np
import torch
from torch import nn

from .config import CHEAT_IDX, CLASSES, NORMAL_IDX, STREAMS, TEACHER_REPO, TEACHER_REVISION, TEACHER_TOP_BLOCKS


def cheat_prob(logits: torch.Tensor) -> torch.Tensor:
    z = torch.logsumexp(logits[:, list(CHEAT_IDX)], 1) - torch.logsumexp(logits[:, list(NORMAL_IDX)], 1)
    return torch.sigmoid(z)


def grid_pos(h: torch.Tensor, n_t: int, grid: int) -> torch.Tensor | None:
    """Token positions of a crop smaller than the pretrained grid, mapped into that grid (KOICA `grid_pos`)."""
    g = int(round(math.sqrt(h.shape[1] // n_t)))
    if g == grid:
        return None
    assert n_t * g * g == h.shape[1] and g < grid, (h.shape, grid)
    t, r, c = torch.meshgrid(torch.arange(n_t), torch.arange(g), torch.arange(g), indexing="ij")
    return (t * grid * grid + r * grid + c).flatten().to(h.device).unsqueeze(0).expand(h.shape[0], -1)


class _Top(nn.Module):
    # attribute names match the KOICA FTTop so the saved `top.*` keys load unchanged
    def __init__(self, blocks, norm, pooler):
        super().__init__()
        self.blocks, self.norm, self.pooler = nn.ModuleList(blocks), norm, pooler


class Teacher:
    def __init__(self, weights: str | Path | None = None, device: str = "cpu", tiny: bool = False,
                 sizes: dict[str, int] = STREAMS):
        from transformers import VJEPA2Config, VJEPA2ForVideoClassification

        if tiny:  # random mini model with the same structure, for tests without the 1.3 GB download
            torch.manual_seed(0)
            m = VJEPA2ForVideoClassification(VJEPA2Config(
                hidden_size=64, num_hidden_layers=4, num_attention_heads=4, crop_size=64, frames_per_clip=16,
                num_pooler_layers=1, pred_hidden_size=32, pred_num_hidden_layers=1, pred_num_attention_heads=4))
        else:
            m = VJEPA2ForVideoClassification.from_pretrained(TEACHER_REPO, revision=TEACHER_REVISION, attn_implementation="sdpa")
        assert m.config.patch_size == 16 and m.config.tubelet_size == 2
        self.device = device
        self.dtype = torch.float16 if device.startswith("cuda") else torch.float32
        self.sizes, self.grid = dict(sizes), m.config.crop_size // m.config.patch_size
        assert all(s // 16 <= self.grid for s in self.sizes.values())
        enc, n = m.vjepa2.encoder, m.config.num_hidden_layers
        k = min(TEACHER_TOP_BLOCKS, n // 2)
        self.embed = enc.embeddings.to(device, self.dtype).eval()
        self.frozen = nn.ModuleList(enc.layer[: n - k]).to(device, self.dtype).eval()
        self.top = _Top(enc.layer[n - k:], enc.layernorm, m.pooler).to(device, self.dtype).eval()
        self.cls = nn.Linear(len(self.sizes) * m.config.hidden_size, len(CLASSES)).to(device, self.dtype).eval()
        self.mean = torch.tensor([0.485, 0.456, 0.406], device=device).view(1, 1, 3, 1, 1) * 255
        self.std = torch.tensor([0.229, 0.224, 0.225], device=device).view(1, 1, 3, 1, 1) * 255
        if weights is not None:
            self.load(weights)

    def load(self, path: str | Path) -> None:
        from safetensors.torch import load_file

        sd = load_file(str(path))
        self.top.load_state_dict({k[4:]: v for k, v in sd.items() if k.startswith("top.")})
        self.cls.load_state_dict({k[4:]: v for k, v in sd.items() if k.startswith("cls.")})

    def state_dict(self) -> dict[str, torch.Tensor]:
        return {**{f"top.{k}": v for k, v in self.top.state_dict().items()},
                **{f"cls.{k}": v for k, v in self.cls.state_dict().items()}}

    @torch.no_grad()
    def _embed_stream(self, x: torch.Tensor) -> torch.Tensor:
        # x: (persons, frames, n, n, 3) uint8 RGB
        x = x.to(self.device).float().permute(0, 1, 4, 2, 3)
        h = self.embed(((x - self.mean) / self.std).to(self.dtype))
        pos = grid_pos(h, x.shape[1] // 2, self.grid)
        for blk in list(self.frozen) + list(self.top.blocks):
            h = blk(h, pos)[0]
        return self.top.pooler(self.top.norm(h))

    @torch.no_grad()
    def logits(self, streams: list[np.ndarray]) -> torch.Tensor:
        """streams: one uint8 array (persons, 10, n, n, 3) per crop in `sizes` order. Returns (persons, 9) logits."""
        embs = [self._embed_stream(torch.from_numpy(np.asarray(s))) for s in streams]
        return self.cls(torch.cat(embs, -1)).float().cpu()
