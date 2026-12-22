// Pages shown as switch buttons at the top of every page.
// To add a page: create the .html file (copy research.html) and add one entry here.
// "sections" is optional: it adds a drop-down menu that jumps to the elements with those ids.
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
];
