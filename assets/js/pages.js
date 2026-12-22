// Pages shown as switch buttons at the top of every page.
// To add a page: create the .html file (copy research.html) and add one entry here.
// Optional drop-down menu:
//   "sections" jumps to the elements with those ids on that page,
//   "pages" links to sub-pages (their parent button stays highlighted).
window.SITE_PAGES = [
	{
		label: 'Home',
		href: 'index.html',
		sections: [
			{ label: 'About', id: 'about' },
			{ label: 'CV', id: 'cv' },
			{ label: 'Publications', id: 'publications' },
			{ label: 'Contact', id: 'contact' },
		],
	},
	{ label: 'Research', href: 'research.html' },
	{
		label: 'Misc.',
		href: 'misc.html',
		pages: [{ label: 'Emission-Line Checker', href: 'line-checker.html' }],
	},
];
