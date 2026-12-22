#!/usr/bin/env python3
"""Build assets/js/sed-templates.js (used by line-checker.html) from published spectral templates.

Usage: python3 tools/build_sed_templates.py [CACHE_DIR]

Every template is averaged onto a logarithmic wavelength grid and smoothed to R = RESOLUTION, which
conserves line fluxes, then stored as log10(nu F_nu) relative to rest-frame 5500 Angstrom and thinned.
Standard library only. Downloads are kept in CACHE_DIR; delete it to refresh.
"""
import bisect
import json
import math
import struct
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from build_filter_curves import fetch

GALAXIES = "https://archive.stsci.edu/hlsps/galsedatlas/atlas/hlsp_galsedatlas_multi_multi_{}_multi_v1_spec.dat"
AGN = ("https://archive.stsci.edu/hlsps/agnsedatlas/templates_restframe/"
       "hlsp_agnsedatlas_multi_multi_{}_multi_v1_spec-rest.txt")
SELSING = "https://raw.githubusercontent.com/jselsing/QuasarComposite/master/Selsing2015.dat"
LRD = ("https://raw.githubusercontent.com/Zijian-astro/LRD-template-Zhang25/main/"
       "LRD_template_12grid/LRD_median_template_full.sed")
FSPS = "https://raw.githubusercontent.com/gbrammer/eazy-photoz/master/templates/sfhz/fsps_4590.fits"
IGM = "https://raw.githubusercontent.com/gbrammer/eazy-py/master/eazy/data/{}coeff.txt"
OUT = Path(__file__).resolve().parent.parent / "assets/js/sed-templates.js"

RESOLUTION = 300  # FWHM; narrow lines become about 1000 km/s wide
STEP = 1 / 1500  # grid step in ln(wavelength)
RANGE = (500.0, 300000.0)  # Angstrom
FLOOR = -6.0  # dex
TOLERANCE = 0.012  # dex, maximum thinning error


def read_fits(data):
	"""First binary table of a FITS file whose rows are two big-endian doubles."""
	offset = 0
	for _ in range(2):
		header = {}
		while "END" not in header:
			block = data[offset : offset + 2880].decode("latin1")
			offset += 2880
			for card in (block[i : i + 80] for i in range(0, 2880, 80)):
				header[card[:8].strip()] = card[10:].split("/")[0].strip()
	assert header["NAXIS1"] == "16" and header["TFIELDS"] == "2"
	return list(struct.iter_unpack(">dd", data[offset : offset + 16 * int(header["NAXIS2"])]))


def load(url, cache):
	"""[(rest wavelength in Angstrom, F_lambda in any unit), ...]"""
	data = fetch(url, cache)
	if url.endswith(".fits"):
		return read_fits(data)
	rows = {}
	for line in data.decode("utf-8", "replace").splitlines():
		if line.strip() and not line.lstrip().startswith("#"):
			wavelength, flux = map(float, line.split()[:2])
			if "agnsedatlas" in url:  # micron, L_nu
				wavelength *= 1e4
				flux /= wavelength**2
			if math.isfinite(flux):
				rows[wavelength] = flux
	return sorted(rows.items())


def cut(table, lo=0.0, hi=math.inf):
	return [(w, f) for w, f in table if lo <= w <= hi]


def mean(table, lo, hi):
	part = [f for _, f in cut(table, lo, hi)]
	return sum(part) / len(part)


def quasar(cache):
	"""X-shooter composite, continued in the infrared by PG 0052+251 scaled at 0.95-1.0 micron."""
	composite = cut(load(SELSING, cache), hi=10000)
	composite = [(w, f) for w, f in composite if f > 0]  # zeros mark masked pixels
	infrared = load(AGN.format("pg0052+251"), cache)
	scale = mean(composite, 9500, 10000) / mean(infrared, 9500, 10000)
	return composite + [(w, f * scale) for w, f in cut(infrared, lo=10000.1)]


# Cuts: a placeholder step around Lya in IRAS F16156+0146; noise at both ends of the LRD stack
# (blueward of Lya it also has the absorption of the IGM already in it).
TEMPLATES = {
	"burst": lambda cache: load(FSPS, cache),
	"sf": lambda cache: load(GALAXIES.format("ngc-3310"), cache),
	"dusty": lambda cache: load(GALAXIES.format("ic-4553"), cache),
	"ell": lambda cache: load(GALAXIES.format("ngc-3379"), cache),
	"qso1": quasar,
	"agn2": lambda cache: cut(load(AGN.format("iras-f16156+0146"), cache), lo=1270),
	"lrd": lambda cache: cut(load(LRD, cache), 1205, 13100),
}
URLS = [GALAXIES.format(n) for n in ("ngc-3310", "ic-4553", "ngc-3379")] \
       + [AGN.format(n) for n in ("pg0052+251", "iras-f16156+0146")] \
       + [SELSING, LRD, FSPS, IGM.format("LAF"), IGM.format("DLA")]


def rebin(table):
	"""Mean F_lambda in cells of equal ln(wavelength)."""
	lo, hi = max(RANGE[0], table[0][0]), min(RANGE[1], table[-1][0])
	wavelengths = [w for w, _ in table]
	total = [0.0]
	for (w0, f0), (w1, f1) in zip(table, table[1:]):
		total.append(total[-1] + 0.5 * (f0 + f1) * (w1 - w0))

	def integral(w):
		i = min(max(bisect.bisect_right(wavelengths, w) - 1, 0), len(table) - 2)
		(w0, f0), (w1, f1) = table[i], table[i + 1]
		f = f0 + (f1 - f0) * (w - w0) / (w1 - w0)
		return total[i] + 0.5 * (f0 + f) * (w - w0)

	edges = [lo * math.exp(STEP * i) for i in range(int(math.log(hi / lo) / STEP) + 1)]
	sums = [integral(w) for w in edges]
	return [(math.sqrt(a * b), (t - s) / (b - a)) for a, b, s, t in zip(edges, edges[1:], sums, sums[1:])]


def smooth(grid):
	sigma = 1 / RESOLUTION / 2.3548 / STEP
	reach = math.ceil(4 * sigma)
	kernel = [math.exp(-0.5 * (k / sigma) ** 2) for k in range(-reach, reach + 1)]
	out = []
	for i, (w, _) in enumerate(grid):
		first, last = max(0, i - reach), min(len(grid) - 1, i + reach)
		weights = kernel[first - i + reach : last - i + reach + 1]
		out.append((w, sum(k * grid[j][1] for k, j in zip(weights, range(first, last + 1))) / sum(weights)))
	return out


def thin(points):
	"""Douglas-Peucker in ln(wavelength) and dex."""
	keep, stack = {0, len(points) - 1}, [(0, len(points) - 1)]
	while stack:
		lo, hi = stack.pop()
		(x0, y0), (x1, y1) = points[lo], points[hi]
		worst, index = 0.0, None
		for i in range(lo + 1, hi):
			error = abs(points[i][1] - y0 - (y1 - y0) * (points[i][0] - x0) / (x1 - x0))
			if error > worst:
				worst, index = error, i
		if worst > TOLERANCE:
			keep.add(index)
			stack += [(lo, index), (index, hi)]
	return [points[i] for i in sorted(keep)]


def build(table):
	grid = smooth(rebin(table))
	reference = min(grid, key=lambda p: abs(p[0] - 5500))
	reference = reference[0] * reference[1]
	points = [(math.log(w), max(FLOOR, math.log10(w * f / reference)) if f > 0 else FLOOR) for w, f in grid]
	flat = []
	for x, y in thin(points):
		flat += [float(f"{math.exp(x):.6g}"), round(y * 1000)]
	return [int(v) if v == int(v) else v for v in flat]


def igm(cache):
	"""Rows of [wavelength, LAF 1-3, DLA 1-2] for the Lyman series of Inoue et al. (2014)."""
	tables = [[line.split()[1:] for line in fetch(IGM.format(k), cache).decode().splitlines() if line.strip()]
	          for k in ("LAF", "DLA")]
	return [[float(v) for v in laf + dla[1:]] for laf, dla in zip(*tables)]


def main():
	cache = Path(sys.argv[1] if len(sys.argv) > 1 else tempfile.mkdtemp(prefix="sed-templates-"))
	cache.mkdir(parents=True, exist_ok=True)
	with ThreadPoolExecutor(5) as pool:
		list(pool.map(lambda url: fetch(url, cache), URLS))
	compact = lambda value: json.dumps(value, separators=(",", ":"))
	lines = [f'"{name}":{compact(build(make(cache)))}' for name, make in TEMPLATES.items()]
	OUT.write_text(
		"// Generated by tools/build_sed_templates.py. Do not edit by hand.\n"
		"// [rest wavelength in Angstrom, 1000 log10(nu F_nu), 0 at 5500 Angstrom, ...]\n"
		"window.SED_TEMPLATES={\n" + ",\n".join(lines) + "\n};\n"
		"// Lyman-series IGM coefficients (Inoue et al. 2014): [Angstrom, A_LAF 1-3, A_DLA 1-2]\n"
		f"window.IGM_LINES={compact(igm(cache))};\n", encoding="utf-8")
	print(f"{len(TEMPLATES)} templates, {OUT.stat().st_size / 1024:.0f} KB -> {OUT}")


if __name__ == "__main__":
	main()
