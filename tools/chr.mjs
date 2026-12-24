import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune } from '@gltf-transform/functions';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const keep = new Set(['idle', 'walk', 'sprint', 'drive', 'attack-melee-right', 'holding-right', 'holding-right-shoot', 'emote-yes', 'fall']);
const doc = await io.read(process.argv[2]);
for (const a of doc.getRoot().listAnimations()) if (!keep.has(a.getName())) a.dispose();
await doc.transform(prune());
await io.write(process.argv[3], doc);
