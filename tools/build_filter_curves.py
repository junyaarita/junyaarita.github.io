#!/usr/bin/env python3
"""Build assets/js/filter-curves.js (used by line-checker.html) from published transmission tables.

Usage: python3 tools/build_filter_curves.py [CACHE_DIR]

Tables come from the SVO Filter Profile Service unless a spec says otherwise. Each curve is divided
by its peak and thinned so that linear interpolation reproduces the table to TOLERANCE of the peak.
Standard library only. Downloads are kept in CACHE_DIR; delete it to refresh.
"""
import io
import json
import math
import re
import sys
import tempfile
import urllib.parse
import urllib.request
import zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

SVO = "https://svo2.cab.inta-csic.es/theory/fps/getdata.php?format=ascii&id="
HSC_PDR3 = "https://hsc-release.mtk.nao.ac.jp/doc/wp-content/uploads/2021/08/hsc_responses_all_rev4.zip"
HSC_NB = "https://www.subarutelescope.org/Observing/Instruments/HSC/txt/wHSC-{}.txt"
FORS = "https://www.eso.org/sci/facilities/paranal/instruments/fors/inst/Filters/{}.txt"
OUT = Path(__file__).resolve().parent.parent / "assets/js/filter-curves.js"
TOLERANCE = 0.004  # maximum thinning error, in units of the peak
TRIM = 0.003  # drop the ends of a table below this fraction of the peak


def svo(prefix, names):
	return [(n.split("=")[0], SVO + prefix + n.split("=")[-1]) for n in names.split()]


def fors(names):
	return [(n.split("=")[0], FORS.format(n.split("=")[-1])) for n in names.split()]


HSC_BROAD = [(n, f"{HSC_PDR3}#hsc_{n}_v2018.dat") for n in ("g", "r2", "i2", "z", "y")]

# group id: [(filter name, source), ...]
GROUPS = {
	"hsc": HSC_BROAD,
	"hscmb": [("IB945", HSC_NB.format("IB945"))],
	"hscnb": [(n, HSC_NB.format(n)) for n in
	          "NB387 NB468 NB527 NB656 NB718 NB816 NB921 NB973 NB1010".split()],
	"hst": svo("HST/WFC3_UVIS2.", "F275W F336W F438W F606W F814W")
	       + svo("HST/WFC3_IR.", "F105W F125W F140W F160W"),
	"hstmb": svo("HST/WFC3_UVIS2.", "F390M F410M FQ422M F467M F547M F621M F689M F763M F845M")
	         + svo("HST/WFC3_IR.", "F098M F127M F139M F153M"),
	"hstnb": svo("HST/WFC3_IR.", "F126N F128N F130N F132N F164N F167N"),
	"nircam": svo("JWST/NIRCam2025.", "F070W F090W F115W F150W F200W F277W F356W F444W"),
	"nircammb": svo("JWST/NIRCam2025.",
	                "F140M F162M F182M F210M F250M F300M F335M F360M F410M F430M F460M F480M"),
	"nircamnb": svo("JWST/NIRCam2025.", "F164N F187N F212N F323N F405N F466N F470N"),
	"nirissmb": svo("JWST/NIRISS.", "F140M F158M F380M F430M F480M"),
	"lsst": svo("LSST/LSSTv19.", "u g r i z y"),
	"euclid": svo("Euclid/VIS.", "I_E=vis") + svo("Euclid/NISP.", "Y_E=Y J_E=J H_E=H"),
	"unions": svo("CFHT/Megaprime.", "u") + HSC_BROAD[:1] + svo("CFHT/Megaprime.", "r")
	          + svo("PAN-STARRS/PS1.", "i") + HSC_BROAD[3:4],
	"roman": svo("Roman/WFI.", "F062 F087 F106 F129 F158 F184 F213 F146"),
	"moircs": svo("Subaru/MOIRCS.", "Y J H Ks"),
	"gmos": svo("Gemini/GMOS-S.", "u") + svo("Gemini/GMOS-N.", "g r i z"),
	"f2": svo("Gemini/Flamingos2.", "Y J H Ks"),
	"fors2": fors("u_HIGH b_HIGH g_HIGH v_HIGH R_SPECIAL=M_SPECIAL_R I_BESS=M_BESS_I")
	         + svo("Paranal/FORS2.", "z_GUNN=Gunn_z"),
	"hawki": svo("Paranal/HAWKI.", "Y J H Ks"),
	"miri": svo("JWST/MIRI.", "F560W F770W F1000W F1130W F1280W F1500W F1800W F2100W F2550W"),
}
CCD_LIMIT = 11000.0  # Angstrom: ignore red leaks of the FORS2 glass beyond the CCD


def fetch(url, cache):
	path = cache / re.sub(r"[^\w.+-]", "_", url.split("://")[1])
	if not path.exists():
		with urllib.request.urlopen(url, timeout=60) as response:
			path.write_bytes(response.read())
	return path.read_bytes()


def load(source, cache):
	url, _, member = source.partition("#")
	data = fetch(url, cache)
	if member:
		data = zipfile.ZipFile(io.BytesIO(data)).read(member)
	rows = {}
	for line in data.decode("utf-8", "replace").splitlines():
		parts = line.split("#")[0].replace(",", " ").split()
		try:
			rows[float(parts[0])] = max(0.0, float(parts[1]))
		except (IndexError, ValueError):
			continue
	table = sorted(rows.items())
	if "/fors/" in url:  # nm; some tables are in percent, some are fractions
		scale = 100 if max(t for _, t in table) > 2 else 1
		table = [(w * 10, t / scale) for w, t in table if w * 10 <= CCD_LIMIT]
	if len(table) < 10:
		raise ValueError(f"no usable table in {source}")
	return table


def pivot(table):
	num = den = 0.0
	for (w0, t0), (w1, t1) in zip(table, table[1:]):
		num += 0.5 * (t0 * w0 + t1 * w1) * (w1 - w0)
		den += 0.5 * (t0 / w0 + t1 / w1) * (w1 - w0)
	return math.sqrt(num / den)


def thin(points):
	"""Douglas-Peucker with the error measured vertically, as linear interpolation sees it."""
	keep, stack = {0, len(points) - 1}, [(0, len(points) - 1)]
	while stack:
		lo, hi = stack.pop()
		(w0, t0), (w1, t1) = points[lo], points[hi]
		worst, index = 0.0, None
		for i in range(lo + 1, hi):
			error = abs(points[i][1] - (t0 + (t1 - t0) * (points[i][0] - w0) / (w1 - w0)))
			if error > worst:
				worst, index = error, i
		if worst > TOLERANCE:
			keep.add(index)
			stack += [(lo, index), (index, hi)]
	return [points[i] for i in sorted(keep)]


def build(table):
	peak = max(t for _, t in table)
	inside = [i for i, (_, t) in enumerate(table) if t >= TRIM * peak]
	first, last = max(inside[0] - 1, 0), min(inside[-1] + 1, len(table) - 1)
	points = thin([(w, t / peak) for w, t in table[first : last + 1]])
	flat = []
	for w, t in points:
		flat += [round(w, 1), round(t * 1000)]
	return {"pivot": round(pivot(table), 1), "peak": float(f"{peak:.3g}"),
	        "curve": [int(v) if v == int(v) else v for v in flat]}


def main():
	cache = Path(sys.argv[1] if len(sys.argv) > 1 else tempfile.mkdtemp(prefix="filter-curves-"))
	cache.mkdir(parents=True, exist_ok=True)
	urls = {source.partition("#")[0] for filters in GROUPS.values() for _, source in filters}
	with ThreadPoolExecutor(6) as pool:
		list(pool.map(lambda url: fetch(url, cache), urls))
	lines = []
	for group, filters in GROUPS.items():
		entries = [json.dumps({"name": name, **build(load(source, cache))}, separators=(",", ":"))
		           for name, source in filters]
		lines.append(f'"{group}":[\n' + ",\n".join(entries) + "\n]")
	OUT.write_text(
		"// Generated by tools/build_filter_curves.py. Do not edit by hand.\n"
		"// curve: [wavelength in Angstrom, transmission in 1/1000 of the peak, ...]; peak: tabulated maximum.\n"
		"window.FILTER_CURVES={\n" + ",\n".join(lines) + "\n};\n", encoding="utf-8")
	print(f"{sum(map(len, GROUPS.values()))} filters, {OUT.stat().st_size / 1024:.0f} KB -> {OUT}")


if __name__ == "__main__":
	main()
