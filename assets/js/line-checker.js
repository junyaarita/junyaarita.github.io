// Emission-Line Checker (line-checker.html). Filter curves come from filter-curves.js.
// Wavelengths are in microns unless a name says otherwise.
(function () {
	'use strict';

	const C_UM_GHZ = 299792.458;
	const byGHz = (lo, hi) => [C_UM_GHZ / hi, C_UM_GHZ / lo];

	// ---------- Data ----------

	// Vacuum rest wavelengths. Resonance doublets: 2:1 weighted mean; [O II]: 1:1 mean.
	const LINES = [
		{ id: 'lya', name: 'Lyα', tag: '1216 Å', um: 0.121567, color: '#dc2626' },
		{ id: 'nv', name: 'N V', tag: '1240 Å', um: 0.124014, color: '#ea580c' },
		{ id: 'siiv', name: 'Si IV', tag: '1397 Å', um: 0.139676, color: '#b45309' },
		{ id: 'civ', name: 'C IV', tag: '1549 Å', um: 0.154906, color: '#65a30d' },
		{ id: 'heii', name: 'He II', tag: '1640 Å', um: 0.164042, color: '#059669' },
		{ id: 'ciii', name: 'C III]', tag: '1909 Å', um: 0.190873, color: '#0891b2' },
		{ id: 'mgii', name: 'Mg II', tag: '2799 Å', um: 0.279875, color: '#2563eb' },
		{ id: 'oii', name: '[O II]', tag: '3728 Å', um: 0.372848, color: '#4f46e5' },
		{ id: 'neiii', name: '[Ne III]', tag: '3870 Å', um: 0.386986, color: '#7c3aed' },
		{ id: 'hb', name: 'Hβ', tag: '4863 Å', um: 0.486269, color: '#c026d3' },
		{ id: 'oiii', name: '[O III]', tag: '5008 Å', um: 0.500824, color: '#db2777' },
		{ id: 'ha', name: 'Hα', tag: '6565 Å', um: 0.656461, color: '#be123c' },
		{ id: 'nii', name: '[N II]', tag: '6585 Å', um: 0.658527, color: '#a16207' },
		{ id: 'sii', name: '[S II]', tag: '6718 Å', um: 0.671829, color: '#15803d' },
		{ id: 'pab', name: 'Paβ', tag: '1.282 µm', um: 1.28216, color: '#0369a1' },
		{ id: 'paa', name: 'Paα', tag: '1.876 µm', um: 1.87561, color: '#86198f' },
		{ id: 'oi63', name: '[O I]', tag: '63 µm', um: 63.184, color: '#b91c1c' },
		{ id: 'oiii88', name: '[O III]', tag: '88 µm', um: 88.356, color: '#0f766e' },
		{ id: 'cii158', name: '[C II]', tag: '158 µm', um: 157.741, color: '#c2410c' },
		{ id: 'nii205', name: '[N II]', tag: '205 µm', um: 205.178, color: '#4d7c0f' },
		{ id: 'co10', name: 'CO(1–0)', tag: '2.60 mm', um: 2600.758, color: '#1d4ed8' },
		{ id: 'co32', name: 'CO(3–2)', tag: '0.867 mm', um: 866.963, color: '#6d28d9' },
		{ id: 'co65', name: 'CO(6–5)', tag: '0.434 mm', um: 433.556, color: '#a21caf' },
		{ id: 'co76', name: 'CO(7–6)', tag: '0.372 mm', um: 371.65, color: '#be185d' },
	];

	const LINE_PRESETS = [
		{ label: 'Rest UV', ids: ['lya', 'nv', 'siiv', 'civ', 'heii', 'ciii', 'mgii'] },
		{ label: 'Rest optical', ids: ['oii', 'neiii', 'hb', 'oiii', 'ha', 'nii', 'sii'] },
		{ label: 'Paschen', ids: ['pab', 'paa'] },
		{ label: 'Far-IR / mm', ids: ['oi63', 'oiii88', 'cii158', 'nii205', 'co10', 'co32', 'co65', 'co76'] },
		{ label: 'All', ids: LINES.map((line) => line.id) },
		{ label: 'Clear', ids: [] },
	];

	// Filters of each group are in filter-curves.js under the same id.
	// "kind" says what the tabulated transmission includes.
	const GROUPS = [
		{ id: 'hsc', label: 'Subaru HSC', color: '#dc2626', kind: 'total response with atmosphere (airmass 1.2)' },
		{ id: 'hscmb', label: 'HSC IB', color: '#be123c', type: 'IB', kind: 'filter only, area-weighted mean' },
		{ id: 'hscnb', label: 'HSC NB', color: '#991b1b', type: 'NB', kind: 'filter only, area-weighted mean' },
		{ id: 'nircam', label: 'JWST NIRCam', color: '#7c3aed', kind: 'telescope and instrument (2025 update)' },
		{ id: 'nircammb', label: 'NIRCam MB', color: '#a855f7', type: 'MB', kind: 'telescope and instrument (2025 update)' },
		{ id: 'nircamnb', label: 'NIRCam NB', color: '#9333ea', type: 'NB', kind: 'telescope and instrument (2025 update)' },
		{ id: 'nirissmb', label: 'NIRISS MB', color: '#86198f', type: 'MB', kind: 'as tabulated by SVO' },
		{ id: 'miri', label: 'JWST MIRI', color: '#db2777', kind: 'instrument, without the telescope' },
		{ id: 'hst', label: 'HST WFC3', color: '#2563eb', kind: 'total throughput (UVIS2 and IR)' },
		{ id: 'hstmb', label: 'WFC3 MB', color: '#1e40af', type: 'MB', kind: 'total throughput (UVIS2 and IR)' },
		{ id: 'hstnb', label: 'WFC3/IR NB', color: '#0284c7', type: 'NB', kind: 'total throughput' },
		{ id: 'lsst', label: 'Rubin LSST', color: '#059669', kind: 'total throughput with atmosphere (v1.9, airmass 1.2)' },
		{ id: 'euclid', label: 'Euclid', color: '#4f46e5', kind: 'total throughput' },
		{ id: 'roman', label: 'Roman WFI', color: '#c026d3', kind: 'effective area' },
		{ id: 'unions', label: 'UNIONS', color: '#0369a1', kind: 'CFHT MegaCam u, r; Subaru HSC g, z; Pan-STARRS i' },
		{ id: 'moircs', label: 'Subaru MOIRCS', color: '#b45309', kind: 'as tabulated by SVO' },
		{ id: 'gmos', label: 'Gemini GMOS', color: '#0f766e', kind: 'filter only (u from GMOS-S, others GMOS-N); the red end of z is set by the detector, not shown' },
		{ id: 'f2', label: 'FLAMINGOS-2', color: '#0d9488', kind: 'filter and optics, without the detector' },
		{ id: 'fors2', label: 'VLT FORS2', color: '#9a3412', kind: 'filter only, below 1.1 µm; z_GUNN includes detector and atmosphere' },
		{ id: 'hawki', label: 'VLT HAWK-I', color: '#c2410c', kind: 'as tabulated by SVO' },
	];

	// Nominal wavelength coverage.
	const INSTRUMENTS = [
		['JWST/NIRCam', 0.6, 5.0], ['JWST/NIRSpec', 0.6, 5.3], ['JWST/NIRISS', 0.6, 5.0], ['JWST/MIRI', 4.9, 28.8],
		['HST/WFC3', 0.2, 1.7], ['HST/ACS', 0.115, 1.1], ['HST/STIS', 0.115, 1.03], ['HST/COS', 0.08, 0.32],
		['Subaru/HSC', 0.38, 1.1], ['Subaru/PFS', 0.38, 1.26], ['Subaru/FOCAS', 0.37, 1.0], ['Subaru/MOIRCS', 0.9, 2.5], ['Subaru/IRCS', 0.9, 5.6],
		['Keck/LRIS', 0.32, 1.0], ['Keck/DEIMOS', 0.4, 1.0], ['Keck/HIRES', 0.3, 1.0], ['Keck/KCWI', 0.35, 1.05],
		['Keck/MOSFIRE', 0.97, 2.45], ['Keck/NIRSPEC', 0.95, 5.5], ['Keck/NIRES', 0.94, 2.45],
		['Gemini/GMOS', 0.36, 1.03], ['Gemini/GNIRS', 0.8, 5.4], ['Gemini/IGRINS-2 (H)', 1.49, 1.8], ['Gemini/IGRINS-2 (K)', 1.96, 2.46],
		['Gemini/MAROON-X', 0.5, 0.9], ['Gemini/GHOST', 0.38, 1.0], ['Gemini/FLAMINGOS-2', 0.9, 2.5],
		['VLT/FORS2', 0.33, 1.1], ['VLT/KMOS', 0.8, 2.5], ['VLT/FLAMES-GIRAFFE', 0.37, 0.95], ['VLT/UVES', 0.3, 1.1],
		['VLT/SPHERE', 0.5, 2.32], ['VLT/X-shooter', 0.3, 2.5], ['VLT/CRIRES+', 0.95, 5.3], ['VLT/HAWK-I', 0.85, 2.5],
		['VLT/ERIS', 1.0, 5.0], ['VLT/MUSE', 0.465, 0.93], ['VLT/ESPRESSO', 0.38, 0.788],
		['Rubin/LSSTCam', 0.32, 1.05], ['Euclid', 0.53, 2.02], ['Roman/WFI', 0.48, 2.3],
		['ALMA Band 1', ...byGHz(35, 50)], ['ALMA Band 3', ...byGHz(84, 116)], ['ALMA Band 4', ...byGHz(125, 163)],
		['ALMA Band 5', ...byGHz(158, 211)], ['ALMA Band 6', ...byGHz(211, 275)], ['ALMA Band 7', ...byGHz(275, 373)],
		['ALMA Band 8', ...byGHz(385, 500)], ['ALMA Band 9', ...byGHz(602, 720)], ['ALMA Band 10', ...byGHz(787, 950)],
	];

	// Rest-frame spectra are in sed-templates.js under the same id.
	const SEDS = [
		{ id: 'burst', label: 'Young starburst', color: '#0284c7', dash: '', labelAt: 0.4, source: 'FSPS stellar and nebular model, 20 Myr old and metal-poor, after the z = 8.5 galaxy ID 4590 (EAZY)' },
		{ id: 'sf', label: 'Star-forming', color: '#15803d', dash: '', labelAt: 0.5, source: 'NGC 3310 (Brown et al. 2014)' },
		{ id: 'dusty', label: 'Dusty starburst', color: '#9a3412', dash: '2 3', labelAt: 0.86, source: 'Arp 220 (Brown et al. 2014)' },
		{ id: 'ell', label: 'Quiescent', color: '#b45309', dash: '7 4', labelAt: 0.6, source: 'NGC 3379 (Brown et al. 2014)' },
		{ id: 'qso1', label: 'Type 1 quasar', color: '#1f2937', dash: '', labelAt: 0.7, source: 'X-shooter composite (Selsing et al. 2016); PG 0052+251 beyond 1 µm (Brown et al. 2019)' },
		{ id: 'agn2', label: 'Type 2 quasar', color: '#db2777', dash: '10 3 2 3', labelAt: 0.79, source: 'IRAS F16156+0146 (Brown et al. 2019); no line data below 0.28 µm' },
		{ id: 'lrd', label: 'Little Red Dot', color: '#dc2626', dash: '', labelAt: 0.55, source: 'median of 44 JWST/NIRSpec prism spectra (Zhang et al. 2025)' },
	];
	const SED_AXIS = { nufnu: [-2.2, 2.2], fnu: [-2.6, 3.0] };

	const LIMITS = [0.05, 30];
	const MIN_SPAN_DEX = 0.01;
	const SLIDER_SPAN_DEX = 0.05;
	const MIN_TRANSMISSION = 0.1;

	// ---------- Filter curves ----------

	GROUPS.forEach((group) => {
		group.filters = window.FILTER_CURVES[group.id].map(({ name, curve }) => {
			const um = [];
			const t = [];
			for (let i = 0; i < curve.length; i += 2) {
				um.push(curve[i] / 1e4);
				t.push(curve[i + 1] / 1000);
			}
			const filter = { name, um, t };
			[filter.lo, filter.hi] = halfPeakEdges(filter);
			return filter;
		});
	});

	function halfPeakEdges({ um, t }) {
		const first = t.findIndex((v) => v >= 0.5);
		const last = t.length - 1 - [...t].reverse().findIndex((v) => v >= 0.5);
		const cross = (out, inside) => um[out] + ((0.5 - t[out]) * (um[inside] - um[out])) / (t[inside] - t[out]);
		return [
			first > 0 ? cross(first - 1, first) : um[0],
			last < t.length - 1 ? cross(last + 1, last) : um[last],
		];
	}

	function transmission({ um, t }, x) {
		if (x < um[0] || x > um[um.length - 1]) return 0;
		let lo = 0;
		let hi = um.length - 1;
		while (hi - lo > 1) {
			const mid = (lo + hi) >> 1;
			if (um[mid] <= x) lo = mid;
			else hi = mid;
		}
		return t[lo] + ((t[hi] - t[lo]) * (x - um[lo])) / (um[hi] - um[lo]);
	}

	// ---------- State (also kept in the URL so that a setup can be shared) ----------

	const state = {
		z: 6.5,
		lines: new Set(['lya', 'ciii', 'mgii', 'oiii', 'ha']),
		groups: new Set(['hsc', 'hscnb', 'nircam']),
		seds: new Set(['qso1']),
		range: [0.3, 5.5],
		mode: 'nufnu',
		igm: true,
	};

	function readHash() {
		const params = new URLSearchParams(window.location.hash.slice(1));
		const number = (key) => (params.has(key) ? parseFloat(params.get(key)) : NaN);
		const readSet = (key, items) => {
			if (!params.has(key)) return;
			const wanted = params.get(key).split(',');
			state[key] = new Set(items.map((item) => item.id).filter((id) => wanted.includes(id)));
		};
		if (number('z') >= 0) state.z = Math.min(30, number('z'));
		readSet('lines', LINES);
		readSet('groups', GROUPS);
		readSet('seds', SEDS);
		const range = (params.get('range') || '').split(',').map(Number);
		if (range.length === 2 && range[0] > 0 && range[1] > range[0]) state.range = clampRange(...range).map(tidy);
		if (params.get('mode') in SED_AXIS) state.mode = params.get('mode');
		if (params.has('igm')) state.igm = params.get('igm') !== '0';
	}

	function makeHash() {
		return `#${[
			`z=${round(state.z, 3)}`,
			`lines=${[...state.lines].join(',')}`,
			`groups=${[...state.groups].join(',')}`,
			`seds=${[...state.seds].join(',')}`,
			`range=${state.range.join(',')}`,
			`mode=${state.mode}`,
			`igm=${Number(state.igm)}`,
		].join('&')}`;
	}

	let hashTimer;
	function saveHash() {
		clearTimeout(hashTimer);
		hashTimer = setTimeout(() => window.history.replaceState(null, '', makeHash()), 300);
	}

	// ---------- Helpers ----------

	const $ = (id) => document.getElementById(id);
	const tidy = (v) => Number(v.toPrecision(4));
	const round = (v, digits) => Number(v.toFixed(digits));
	const log = Math.log10;

	function formatWavelength(um) {
		if (um < 1) return `${(um * 1000).toFixed(1)} nm`;
		if (um < 100) return `${um.toFixed(3)} µm`;
		if (um < 1000) return `${um.toFixed(1)} µm`;
		return `${(um / 1000).toFixed(3)} mm`;
	}

	function formatFrequency(um) {
		const ghz = C_UM_GHZ / um;
		return ghz >= 1000 ? `${(ghz / 1000).toFixed(ghz >= 1e5 ? 1 : 3)} THz` : `${ghz.toFixed(2)} GHz`;
	}

	function observedLines() {
		return LINES.filter((line) => state.lines.has(line.id)).map((line) => ({ line, obs: line.um * (1 + state.z) }));
	}

	function clampRange(lo, hi) {
		const [min, max] = LIMITS.map(log);
		let l = log(lo);
		let h = log(hi);
		if (h - l < MIN_SPAN_DEX) {
			const center = (l + h) / 2;
			l = center - MIN_SPAN_DEX / 2;
			h = center + MIN_SPAN_DEX / 2;
		}
		if (h - l > max - min) return [...LIMITS];
		if (l < min) [l, h] = [min, h + min - l];
		if (h > max) [l, h] = [l - (h - max), max];
		return [10 ** l, 10 ** h];
	}

	// ---------- Spectra ----------

	SEDS.forEach((sed) => {
		const table = window.SED_TEMPLATES[sed.id];
		sed.points = [];
		for (let i = 0; i < table.length; i += 2) sed.points.push([table[i] / 1e4, table[i + 1] / 1000]);
	});

	// Mean optical depth of the IGM toward redshift z (Inoue et al. 2014, eqs. 20-29).
	const LYMAN_LIMIT = 0.09118;
	function igmTau(obs, z) {
		const s = 1 + z;
		let tau = 0;
		for (const [angstrom, laf1, laf2, laf3, dla1, dla2] of window.IGM_LINES) {
			const x = (obs * 1e4) / angstrom;
			if (x >= s) break; // the series is sorted from Lyα to shorter wavelengths
			tau += x < 2.2 ? laf1 * x ** 1.2 : x < 5.7 ? laf2 * x ** 3.7 : laf3 * x ** 5.5;
			tau += x < 3 ? dla1 * x ** 2 : dla2 * x ** 3;
		}
		const x = obs / LYMAN_LIMIT;
		if (x >= s) return tau;
		// Lyman continuum of the Lyα forest
		if (z < 1.2) tau += 0.3248 * (x ** 1.2 - s ** -0.9 * x ** 2.1);
		else if (z < 4.7) {
			tau += 0.02545 * s ** 1.6 * x ** 2.1;
			tau += x < 2.2 ? 0.3248 * x ** 1.2 - 0.2496 * x ** 2.1 : -0.02545 * x ** 3.7;
		} else {
			tau += 5.221e-4 * s ** 3.4 * x ** 2.1;
			if (x < 2.2) tau += 0.3248 * x ** 1.2 - 0.0314 * x ** 2.1;
			else if (x < 5.7) tau += 0.2182 * x ** 2.1 - 0.02545 * x ** 3.7;
			else tau -= 5.221e-4 * x ** 5.5;
		}
		// Lyman continuum of damped systems
		if (z < 2) return tau + 0.2113 * s ** 2 - 0.07661 * s ** 2.3 * x ** -0.3 - 0.1347 * x ** 2;
		tau += 0.04696 * s ** 3 - 0.01779 * s ** 3.3 * x ** -0.3;
		return tau + (x < 3 ? 0.634 - 0.1347 * x ** 2 - 0.2905 * x ** -0.3 : -0.02916 * x ** 3);
	}

	// Both sides of the Lyman edges, so that the steps of the IGM absorption are drawn sharp.
	const IGM_EDGES = [0.121567, 0.102572, 0.0972537, LYMAN_LIMIT].flatMap((um) => [um * (1 - 1e-6), um * (1 + 1e-6)]);

	// [observed wavelength, log10 flux] of every vertex between the observed wavelengths lo and hi.
	function sedCurve(sed, lo, hi) {
		const s = 1 + state.z;
		const { points } = sed;
		const at = (um) => {
			const i = points.findIndex((p) => p[0] >= um);
			const [[x0, y0], [x1, y1]] = [points[i - 1], points[i]];
			return y0 + ((y1 - y0) * log(um / x0)) / log(x1 / x0);
		};
		const extra = [lo / s, hi / s, ...(state.igm ? IGM_EDGES : [])]
			.filter((um) => um > points[0][0] && um <= points[points.length - 1][0] && um >= lo / s && um <= hi / s)
			.map((um) => [um, at(um)]);
		return points.filter(([um]) => um * s > lo && um * s < hi).concat(extra).sort((p, q) => p[0] - q[0])
			.map(([um, value]) => {
				let v = value;
				if (state.mode === 'fnu') v += log(um / 0.55);
				if (state.igm && um < 0.121567) v -= igmTau(um * s, state.z) / Math.LN10;
				return [um * s, v];
			});
	}

	// ---------- Chart ----------

	const svg = $('filterChart');
	const box = { width: 760, height: 340, left: 48, right: 16, top: 70, bottom: 40 };
	const plotWidth = () => box.width - box.left - box.right;
	const xOf = (um) => box.left + (log(um / state.range[0]) / log(state.range[1] / state.range[0])) * plotWidth();

	function axisTicks() {
		const [lo, hi] = state.range;
		if (hi / lo < 3.5) {
			const raw = (hi - lo) / 6;
			const magnitude = 10 ** Math.floor(log(raw));
			const step = magnitude * [1, 2, 2.5, 5, 10].find((m) => m * magnitude >= raw);
			const ticks = [];
			for (let n = Math.ceil(lo / step - 1e-9); n * step <= hi + 1e-12; n++) ticks.push(Number((n * step).toPrecision(5)));
			return ticks;
		}
		const all = [-2, -1, 0, 1].flatMap((k) => [1, 1.5, 2, 3, 5, 7].map((m) => ({ m, um: Number((m * 10 ** k).toPrecision(3)) })))
			.filter(({ um }) => um >= lo && um <= hi);
		const limit = box.width < 480 ? 6 : 9;
		const pick = [[1, 1.5, 2, 3, 5, 7], [1, 2, 5], [1, 3]].map((ms) => all.filter(({ m }) => ms.includes(m)));
		return (pick.find((ticks) => ticks.length <= limit) || pick[2]).map(({ um }) => um);
	}

	function text(x, y, content, { color, anchor = 'middle', cls = '', rotate } = {}) {
		const turn = rotate ? ` transform="rotate(${rotate} ${x.toFixed(1)} ${y.toFixed(1)})"` : '';
		const style = color ? ` style="--c:${color}"` : '';
		return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${anchor}" class="${cls}"${style}${turn}>${content}</text>`;
	}

	function drawChart() {
		const width = svg.clientWidth;
		if (width > 0) box.width = Math.max(320, width);
		const small = box.width < 520;
		const seds = SEDS.filter((sed) => state.seds.has(sed.id));
		box.height = small ? 270 : 360;
		box.right = seds.length ? 44 : 16;
		svg.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);

		const bottom = box.height - box.bottom;
		const right = box.width - box.right;
		const height = bottom - box.top;
		const yOf = (t) => bottom - t * height;
		let out = `<defs><clipPath id="plotClip"><rect x="${box.left}" y="${box.top - 2}" width="${plotWidth()}" height="${height + 3}"/></clipPath></defs>`;

		// Axes
		[0, 0.25, 0.5, 0.75, 1].forEach((t) => {
			out += `<line class="grid" x1="${box.left}" x2="${right}" y1="${yOf(t)}" y2="${yOf(t)}"/>`;
			out += text(box.left - 6, yOf(t) + 4, t, { anchor: 'end' });
		});
		axisTicks().forEach((um) => {
			out += `<line class="grid" x1="${xOf(um)}" x2="${xOf(um)}" y1="${box.top}" y2="${bottom}"/>`;
			out += text(xOf(um), bottom + 16, um);
		});
		out += text(10, box.top + height / 2, 'Transmission / peak', { rotate: -90 });
		out += text(box.left + plotWidth() / 2, box.height - 6, 'Observed wavelength (µm)');

		out += drawFilters(yOf);
		if (seds.length) out += drawSeds(seds, bottom, right, height);
		out += drawLines(bottom, right);
		svg.innerHTML = out;
		svg.setAttribute('aria-valuenow', round(state.z, 3));
		svg.setAttribute('aria-valuetext', `z = ${round(state.z, 3)}`);
	}

	function drawFilters(yOf) {
		const [lo, hi] = state.range;
		const vertical = [];
		let shapes = '';
		let labels = '';
		let row = 0;
		GROUPS.filter((group) => state.groups.has(group.id)).forEach((group) => {
			const labelY = box.top + 13 + (row % 3) * 13;
			if (!group.type) row++;
			group.filters.forEach((filter) => {
				const last = filter.um.length - 1;
				if (filter.um[last] < lo || filter.um[0] > hi) return;
				let path = `M${xOf(filter.um[0]).toFixed(1)} ${yOf(0).toFixed(1)}`;
				filter.um.forEach((um, i) => {
					path += `L${xOf(um).toFixed(1)} ${yOf(filter.t[i]).toFixed(1)}`;
				});
				path += `L${xOf(filter.um[last]).toFixed(1)} ${yOf(0).toFixed(1)}`;
				const cls = group.type === 'NB' ? 'nb' : group.type ? 'mb' : filter.hi / filter.lo > 2 ? 'wide' : 'bb';
				shapes += `<path class="filter ${cls}" style="--c:${group.color}" d="${path}"><title>${group.label} ${filter.name}: ${filter.lo.toFixed(4)}–${filter.hi.toFixed(4)} µm at half peak</title></path>`;
				const center = Math.sqrt(filter.lo * filter.hi);
				if (center < lo || center > hi) return;
				if (group.type) vertical.push({ x: xOf(center), name: filter.name, color: group.color });
				else if (xOf(filter.hi) - xOf(filter.lo) > filter.name.length * 5) {
					labels += text(xOf(center), labelY, filter.name, { color: group.color, cls: 'halo colored strong' });
				}
			});
		});
		// Narrow and medium bands: vertical names, pushed apart when they would overlap.
		let previous = -Infinity;
		vertical.sort((p, q) => p.x - q.x).forEach((label, i) => {
			const x = Math.min(Math.max(label.x + 3, previous + 11), box.width - box.right - 3);
			previous = x;
			labels += text(x, yOf(0) - 6 - (i % 3) * 40, label.name, { color: label.color, anchor: 'start', cls: 'halo colored strong tiny', rotate: -90 });
		});
		return `<g clip-path="url(#plotClip)">${shapes}</g>${labels}`;
	}

	function drawSeds(seds, bottom, right, height) {
		const [min, max] = SED_AXIS[state.mode];
		const yOf = (v) => box.top + ((max - v) / (max - min)) * height;
		let out = '';
		for (let v = Math.ceil(min); v <= max; v++) out += text(right + 5, yOf(v) + 4, v > 0 ? `+${v}` : v, { anchor: 'start', cls: 'soft' });
		out += text(box.width - 6, box.top + height / 2, state.mode === 'fnu' ? 'log Fν (relative)' : 'log νFν (relative)', { rotate: 90, cls: 'soft' });
		const placed = [];
		let names = ''; // above all curves
		seds.forEach((sed) => {
			// Far below the axis is enough; the clip path hides it.
			const points = sedCurve(sed, ...state.range).map(([um, v]) => ({ x: xOf(um), y: yOf(Math.max(v, min - 1)) }));
			const path = points.map(({ x, y }, i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
			if (!path) return;
			out += `<g clip-path="url(#plotClip)" style="--c:${sed.color}"><path class="sed-halo" d="${path}"/><path class="sed" d="${path}" stroke-dasharray="${sed.dash}"><title>${sed.label}: ${sed.source}</title></path></g>`;
			const target = box.left + sed.labelAt * plotWidth();
			const visible = points.filter((p) => p.y > box.top + 14 && p.y < bottom - 4);
			if (!visible.length) return;
			// As close to the preferred place as possible without covering another label.
			const spots = visible
				.map((p) => ({ x: Math.min(Math.max(p.x, box.left + 40), right - 40), y: p.y - 9 }))
				.sort((p, q) => Math.abs(p.x - target) - Math.abs(q.x - target));
			const spot = spots.find((p) => placed.every((q) => Math.abs(p.x - q.x) > 88 || Math.abs(p.y - q.y) > 13)) || spots[0];
			placed.push(spot);
			names += text(spot.x, spot.y, sed.label, { color: sed.color, cls: 'halo colored strong' });
		});
		return out + names;
	}

	function drawLines(bottom, right) {
		const rows = [-Infinity, -Infinity, -Infinity, -Infinity];
		let out = '';
		observedLines()
			.filter(({ obs }) => obs >= state.range[0] && obs <= state.range[1])
			.sort((p, q) => p.obs - q.obs)
			.forEach(({ line, obs }) => {
				const x = xOf(obs);
				const half = line.name.length * 3.7 + 6;
				let row = rows.findIndex((end) => end < x - half);
				if (row < 0) row = rows.indexOf(Math.min(...rows));
				rows[row] = x + half;
				out += `<g style="--c:${line.color}"><line class="marker" x1="${x}" x2="${x}" y1="${box.top}" y2="${bottom}"/><circle class="marker-dot" cx="${x}" cy="${box.top}" r="5"/></g>`;
				out += text(Math.min(Math.max(x, half), right - half + 20), box.top - 12 - row * 14, line.name, { color: line.color, cls: 'halo colored strong big' });
			});
		return out;
	}

	// ---------- Results ----------

	function drawResults() {
		const selected = observedLines();
		if (!selected.length) {
			$('results').innerHTML = '<p class="muted">No line is selected. Choose at least one emission line.</p>';
			return;
		}
		const groups = GROUPS.filter((group) => state.groups.has(group.id));
		$('results').innerHTML = `<div class="line-cards">${selected.map(({ line, obs }) => {
			const hits = groups
				.flatMap((group) => group.filters.map((filter) => ({ group, filter, t: transmission(filter, obs) })))
				.filter((hit) => hit.t >= MIN_TRANSMISSION)
				.sort((p, q) => q.t - p.t);
			const instruments = INSTRUMENTS.filter(([, lo, hi]) => obs >= lo && obs <= hi).map(([name]) => name);
			const zAt = (um) => Math.max(0, um / line.um - 1).toFixed(2);
			return `<article class="line-card" style="--c:${line.color}">
				<h3><span class="dot"></span>${line.name} <small>${line.tag}</small></h3>
				<p class="observed">${formatWavelength(obs)} <small>${formatFrequency(obs)}</small></p>
				<h4>Filters shown</h4>
				${hits.length ? `<ul class="hits">${hits.map(({ group, filter, t }) => `<li style="--c:${group.color}"><span class="dot"></span><span>${group.label} <b>${filter.name}</b></span><span class="meter"><i style="width:${(t * 100).toFixed(0)}%"></i></span><span class="value">${(t * 100).toFixed(0)}%</span><span class="window">z ${zAt(filter.lo)}–${zAt(filter.hi)}</span></li>`).join('')}</ul>` : `<p class="muted">${obs > LIMITS[1] ? 'Beyond the filters in this tool.' : 'None of the selected filters.'}</p>`}
				<details><summary>Instruments (${instruments.length})</summary><p>${instruments.join(', ') || 'None in this list.'}</p></details>
			</article>`;
		}).join('')}</div>`;
	}

	// ---------- Controls ----------

	const zInput = $('zInput');
	const zRange = $('zRange');
	const rangeInputs = [$('rangeMin'), $('rangeMax')];

	function update() {
		if (document.activeElement !== zInput) zInput.value = round(state.z, 3);
		zRange.value = state.z;
		rangeInputs.forEach((input, i) => {
			if (document.activeElement !== input) input.value = state.range[i];
		});
		drawRangeSlider();
		const press = (selector, isOn) => document.querySelectorAll(selector).forEach((button) => {
			button.setAttribute('aria-pressed', String(isOn(button.dataset)));
		});
		press('#lineChips button', ({ id }) => state.lines.has(id));
		press('#groupChips button', ({ id }) => state.groups.has(id));
		press('#sedChips button', ({ id }) => state.seds.has(id));
		press('[data-mode]', ({ mode }) => state.mode === mode);
		press('[data-toggle]', ({ toggle }) => state[toggle]);
		press('[data-range]', ({ range }) => range.split(',').every((v, i) => Math.abs(v - state.range[i]) < 1e-6));
		drawChart();
		drawResults();
	}

	function change(values) {
		Object.assign(state, values);
		update();
		saveHash();
	}

	const setZ = (z) => change({ z: round(Math.min(30, Math.max(0, z)), 3) });
	const setRange = (lo, hi) => change({ range: clampRange(lo, hi).map(tidy) });

	function zoom(factor, center) {
		setRange(center * (state.range[0] / center) ** factor, center * (state.range[1] / center) ** factor);
	}

	function rangeAroundLines() {
		const obs = observedLines().map((item) => item.obs).filter((um) => um >= LIMITS[0] && um <= LIMITS[1]);
		if (!obs.length) return state.range; // only far-infrared or millimeter lines, which have no filters here
		const [l, h] = [log(Math.min(...obs)), log(Math.max(...obs))];
		const half = Math.max(h - l, 0.45) * 0.72;
		return clampRange(10 ** ((l + h) / 2 - half), 10 ** ((l + h) / 2 + half)).map(tidy);
	}

	// Keep the range unless none of the newly selected lines would be visible.
	function setLines(lines) {
		state.lines = lines;
		const visible = observedLines().some(({ obs }) => obs >= state.range[0] && obs <= state.range[1]);
		change(visible || !lines.size ? {} : { range: rangeAroundLines() });
	}

	function toggled(set, id) {
		const next = new Set(set);
		if (!next.delete(id)) next.add(id);
		return next;
	}

	function onClick(id, handler) {
		$(id).addEventListener('click', (e) => {
			const button = e.target.closest('button');
			if (button) handler(button.dataset);
		});
	}

	const chip = (item, detail = '') => `<button type="button" data-id="${item.id}" style="--c:${item.color}"><span class="dot"></span>${item.name || item.label}${detail}</button>`;
	$('lineChips').innerHTML = LINES.map((line) => chip(line, ` <small>${line.tag}</small>`)).join('');
	$('groupChips').innerHTML = GROUPS.map((group) => chip(group)).join('');
	$('sedChips').innerHTML = SEDS.map((sed) => chip(sed)).join('');
	$('linePresets').innerHTML = LINE_PRESETS.map((preset, i) => `<button type="button" data-preset="${i}">${preset.label}</button>`).join('');
	$('sedSources').innerHTML = `<table>${SEDS.map((sed) => `<tr><th scope="row">${sed.label}</th><td>${sed.source}</td><td class="nowrap">${sed.points[0][0].toPrecision(2)}–${sed.points[sed.points.length - 1][0].toPrecision(2)} µm</td></tr>`).join('')}</table>`;
	$('curveKinds').innerHTML = `<table>${GROUPS.map((group) => `<tr><th scope="row">${group.label}</th><td>${group.kind}</td></tr>`).join('')}</table>`;

	onClick('lineChips', ({ id }) => setLines(toggled(state.lines, id)));
	onClick('linePresets', ({ preset }) => setLines(new Set(LINE_PRESETS[preset].ids)));
	onClick('groupChips', ({ id }) => change({ groups: toggled(state.groups, id) }));
	onClick('sedChips', ({ id }) => change({ seds: toggled(state.seds, id) }));
	onClick('sedOptions', ({ mode, toggle }) => {
		if (mode) change({ mode });
		else change({ [toggle]: !state[toggle] });
	});
	onClick('rangeButtons', (data) => {
		if (data.range) setRange(...data.range.split(',').map(Number));
		else setRange(...rangeAroundLines());
	});

	zInput.addEventListener('input', () => {
		const z = parseFloat(zInput.value);
		if (z >= 0 && z <= 30) setZ(z);
	});
	zInput.addEventListener('blur', update);
	zRange.addEventListener('input', () => setZ(Number(zRange.value)));
	rangeInputs.forEach((input) => {
		input.addEventListener('input', () => {
			const [lo, hi] = rangeInputs.map((el) => parseFloat(el.value));
			if (lo >= LIMITS[0] && hi <= LIMITS[1] && lo < hi) setRange(lo, hi);
		});
		input.addEventListener('blur', update);
	});

	$('copyLink').addEventListener('click', async (e) => {
		const button = e.currentTarget;
		const label = button.textContent;
		window.history.replaceState(null, '', makeHash());
		try {
			await navigator.clipboard.writeText(window.location.href);
			button.textContent = 'Copied';
		} catch {
			button.textContent = 'Copy the address bar instead';
		}
		setTimeout(() => {
			button.textContent = label;
		}, 1800);
	});

	// Two-handle slider on a logarithmic scale; dragging the bar between the handles shifts the range.
	const slider = $('rangeSlider');
	const sliderBar = $('rangeBar');
	const handles = [$('rangeSliderMin'), $('rangeSliderMax')];
	const limitDex = log(LIMITS[1] / LIMITS[0]);
	const toSlider = (um) => log(um / LIMITS[0]) / limitDex;
	const fromSlider = (position) => Number((LIMITS[0] * 10 ** (position * limitDex)).toPrecision(3));

	$('rangeTicks').innerHTML = [0.05, 0.1, 0.3, 1, 3, 10, 30].map((um) => `<span style="--at:${toSlider(um)}">${um}</span>`).join('');

	function drawRangeSlider() {
		handles.forEach((handle, i) => {
			if (fromSlider(Number(handle.value)) !== state.range[i]) handle.value = toSlider(state.range[i]);
			handle.setAttribute('aria-valuetext', `${state.range[i]} µm`);
		});
		slider.style.setProperty('--lo', toSlider(state.range[0]));
		slider.style.setProperty('--hi', toSlider(state.range[1]));
		// Keep the handle that can still move on top when both sit at the right end.
		handles[0].style.zIndex = toSlider(state.range[0]) > 0.5 ? 2 : '';
	}

	handles.forEach((handle, i) => handle.addEventListener('input', () => {
		const gap = 10 ** SLIDER_SPAN_DEX;
		const um = fromSlider(Number(handle.value));
		if (i === 0) setRange(Math.min(um, state.range[1] / gap), state.range[1]);
		else setRange(state.range[0], Math.max(um, state.range[0] * gap));
	}));

	let barDrag = null;
	sliderBar.addEventListener('pointerdown', (e) => {
		if (e.button !== 0) return;
		barDrag = { id: e.pointerId, x: e.clientX, range: state.range };
		sliderBar.setPointerCapture(e.pointerId);
	});
	sliderBar.addEventListener('pointermove', (e) => {
		if (!barDrag || e.pointerId !== barDrag.id) return;
		const shift = 10 ** (((e.clientX - barDrag.x) / $('rangeTicks').clientWidth) * limitDex);
		setRange(barDrag.range[0] * shift, barDrag.range[1] * shift);
	});
	['pointerup', 'pointercancel'].forEach((type) => sliderBar.addEventListener(type, () => {
		barDrag = null;
	}));

	// Drag the chart to change z: the lines follow the pointer.
	let drag = null;
	const chartX = (e) => ((e.clientX - svg.getBoundingClientRect().left) * box.width) / svg.getBoundingClientRect().width;
	svg.addEventListener('pointerdown', (e) => {
		if (e.button !== 0) return;
		drag = { id: e.pointerId, x: chartX(e), z: state.z };
		svg.setPointerCapture(e.pointerId);
		svg.classList.add('dragging');
	});
	svg.addEventListener('pointermove', (e) => {
		if (!drag || e.pointerId !== drag.id) return;
		const ratio = (state.range[1] / state.range[0]) ** ((chartX(e) - drag.x) / plotWidth());
		setZ((1 + drag.z) * ratio - 1);
	});
	['pointerup', 'pointercancel'].forEach((type) => svg.addEventListener(type, () => {
		drag = null;
		svg.classList.remove('dragging');
	}));
	svg.addEventListener('keydown', (e) => {
		const direction = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
		if (!direction) return;
		e.preventDefault();
		setZ(state.z + direction * (e.shiftKey ? 0.1 : 0.01));
	});
	svg.addEventListener('wheel', (e) => {
		if (!e.ctrlKey && !e.metaKey) return;
		e.preventDefault();
		const at = Math.min(1, Math.max(0, (chartX(e) - box.left) / plotWidth()));
		zoom(e.deltaY < 0 ? 0.85 : 1 / 0.85, state.range[0] * (state.range[1] / state.range[0]) ** at);
	}, { passive: false });

	let chartWidth = 0;
	new ResizeObserver(() => {
		if (svg.clientWidth === chartWidth) return;
		chartWidth = svg.clientWidth;
		window.requestAnimationFrame(drawChart);
	}).observe(svg);
	window.addEventListener('hashchange', () => {
		readHash();
		update();
	});

	readHash();
	update();
})();
