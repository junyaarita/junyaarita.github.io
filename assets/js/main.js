// Page switch buttons and their drop-down menus, built from the list in pages.js.
(function () {
	const nav = document.getElementById('page-nav');
	if (!nav || !window.SITE_PAGES) return;

	// "/", "/index.html" and "/research" (no extension) should all match their page.
	const pageName = (path) => path.split('/').pop().replace(/\.html$/, '') || 'index';
	const current = pageName(window.location.pathname);

	function createLink(label, href) {
		const link = document.createElement('a');
		link.textContent = label;
		link.href = href;
		return link;
	}

	const list = document.createElement('ul');
	list.className = 'page-tabs';
	nav.appendChild(list);

	window.SITE_PAGES.forEach(({ label, href, sections }) => {
		const isCurrent = pageName(href) === current;
		const item = document.createElement('li');
		const tab = document.createElement('span');
		tab.className = 'page-tab';
		const link = createLink(label, isCurrent ? '#top' : href);
		if (isCurrent) {
			tab.classList.add('current');
			link.setAttribute('aria-current', 'page');
		}
		tab.appendChild(link);
		item.appendChild(tab);
		list.appendChild(item);
		if (sections) addMenu(item, tab, label, isCurrent ? '' : href, sections, isCurrent);
	});

	// With many pages the row scrolls sideways; keep the current button in view.
	const active = list.querySelector('.current');
	if (active) {
		const row = list.getBoundingClientRect();
		const box = active.getBoundingClientRect();
		list.scrollLeft = box.left - row.left - (row.width - box.width) / 2;
	}

	function addMenu(item, tab, label, base, sections, isCurrent) {
		const toggle = document.createElement('button');
		toggle.type = 'button';
		toggle.className = 'menu-toggle';
		toggle.setAttribute('aria-label', `${label} sections`);
		toggle.setAttribute('aria-expanded', 'false');
		tab.appendChild(toggle);

		const menu = document.createElement('ul');
		menu.className = 'page-menu';
		const links = sections.map((section) => {
			const link = createLink(section.label, `${base}#${section.id}`);
			const entry = document.createElement('li');
			entry.appendChild(link);
			menu.appendChild(entry);
			return link;
		});
		item.appendChild(menu);

		let closeTimer;
		function setOpen(open) {
			clearTimeout(closeTimer);
			item.classList.toggle('open', open);
			toggle.setAttribute('aria-expanded', String(open));
			if (open) {
				const room = document.documentElement.clientWidth - menu.offsetWidth - 8;
				menu.style.left = `${Math.max(8, Math.min(tab.getBoundingClientRect().left, room))}px`;
			}
		}

		// Mouse: open on hover. Touch and keyboard: use the arrow button.
		item.addEventListener('pointerenter', (e) => {
			if (e.pointerType === 'mouse') setOpen(true);
		});
		item.addEventListener('pointerleave', (e) => {
			if (e.pointerType === 'mouse') closeTimer = setTimeout(() => setOpen(false), 150);
		});
		toggle.addEventListener('click', () => setOpen(!item.classList.contains('open')));
		menu.addEventListener('click', () => setOpen(false));
		item.addEventListener('focusout', (e) => {
			if (e.relatedTarget && !item.contains(e.relatedTarget)) setOpen(false);
		});
		document.addEventListener('pointerdown', (e) => {
			if (!item.contains(e.target)) setOpen(false);
		});
		document.addEventListener('keydown', (e) => {
			if (e.key !== 'Escape' || !item.classList.contains('open')) return;
			if (menu.contains(document.activeElement)) toggle.focus();
			setOpen(false);
		});

		window.addEventListener('resize', () => {
			if (item.classList.contains('open')) setOpen(true); // realign with the button
		});

		if (isCurrent) highlightSections(links);
	}

	// Mark the section being read in the menu of the current page.
	function highlightSections(links) {
		if (!('IntersectionObserver' in window)) return;
		const byId = new Map(links.map((a) => [a.hash.slice(1), a]));
		const observer = new IntersectionObserver(
			(entries) => {
				entries.forEach((entry) => {
					byId.get(entry.target.id).classList.toggle('active', entry.isIntersecting);
				});
			},
			{ rootMargin: '-45% 0px -55% 0px' }
		);
		byId.forEach((_, id) => {
			const section = document.getElementById(id);
			if (section) observer.observe(section);
		});
	}
})();
