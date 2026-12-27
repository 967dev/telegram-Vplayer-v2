const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

function mediaType(name) {
    if (/\.(mp4|webm|m4v)$/i.test(name)) return 'video';
    if (/\.(png|jpe?g|gif|webp|avif)$/i.test(name)) return 'image';
}

// References in workshop manifests are untrusted. Only use local media in the project.
async function media(root, name) {
    if (typeof name !== 'string' || !mediaType(name) || /[:\0]/.test(name)) return;
    const parts = name.split(/[\\/]/);
    if (parts.some(part => !part || part === '..')) return;
    const file = await fs.realpath(path.join(root, ...parts));
    const relative = path.relative(root, file);
    if (relative.startsWith('..') || path.isAbsolute(relative) || mediaType(file) !== mediaType(name)) return;
    if (!(await fs.stat(file)).isFile()) return;
    return { type: mediaType(file), url: pathToFileURL(file).href.replaceAll("'", '%27') };
}

async function readProject(root) {
    const manifest = path.join(root, 'project.json');
    const stat = await fs.lstat(manifest);
    if (!stat.isFile() || stat.size > 2 ** 20) return;
    const data = JSON.parse((await fs.readFile(manifest, 'utf8')).replace(/^\uFEFF/, ''));
    if (data.type && !/^(video|image)$/i.test(data.type)) return;
    const item = await media(root, data.file);
    if (!item) return;
    const preview = await media(root, data.preview).catch(() => null);
    item.title = typeof data.title === 'string' && data.title.trim() || path.basename(root);
    if (preview?.type === 'image') item.preview = preview.url;
    return item;
}

async function scanWallpapers(folder) {
    const root = await fs.realpath(folder);
    const entries = await fs.readdir(root, { withFileTypes: true });
    const single = entries.some(e => e.name.toLowerCase() === 'project.json');
    const dirs = single ? [root] : entries.filter(e => e.isDirectory()).map(e => path.join(root, e.name));
    const items = [];
    let skipped = 0;
    for (let i = 0; i < dirs.length; i += 8) {
        const batch = await Promise.all(dirs.slice(i, i + 8).map(dir => readProject(dir).catch(() => null)));
        for (const project of batch) {
            if (project) items.push(project);
            else skipped++;
        }
    }
    // A project preview alone should never be offered as a playable scene.
    if (!single) {
        for (const entry of entries) {
            if (!entry.isFile() || !mediaType(entry.name)) continue;
            const item = await media(root, entry.name).catch(() => null);
            if (item) items.push({ ...item, title: entry.name });
        }
    }
    items.sort((a, b) => a.title.localeCompare(b.title));
    return { items, skipped };
}

module.exports = { scanWallpapers };
