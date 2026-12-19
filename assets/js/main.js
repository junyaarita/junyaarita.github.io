// Mobile menu toggle and active-section highlighting.
(function () {
	const toggle = document.querySelector('.nav-toggle');
	const nav = document.getElementById('nav-links');
	const links = Array.from(nav.querySelectorAll('a'));

	function setOpen(open) {
		nav.classList.toggle('open', open);
		toggle.setAttribute('aria-expanded', String(open));
		toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
	}

	toggle.addEventListener('click', () => setOpen(!nav.classList.contains('open')));
	links.forEach((a) => a.addEventListener('click', () => setOpen(false)));

	if (!('IntersectionObserver' in window)) return;

	// Only in-page links (#about, …) take part in scroll highlighting.
	const hashLinks = links.filter((a) => a.getAttribute('href').startsWith('#'));
	if (hashLinks.length === 0) return;
	const byId = new Map(hashLinks.map((a) => [a.getAttribute('href').slice(1), a]));
	const observer = new IntersectionObserver(
		(entries) => {
			entries.forEach((entry) => {
				if (!entry.isIntersecting) return;
				hashLinks.forEach((a) => a.classList.remove('active'));
				const link = byId.get(entry.target.id);
				if (link) link.classList.add('active');
			});
		},
		{ rootMargin: '-45% 0px -50% 0px' }
	);

	byId.forEach((_, id) => {
		const section = document.getElementById(id);
		if (section) observer.observe(section);
	});
})();
