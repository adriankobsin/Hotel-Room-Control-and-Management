// Fails if confidential tender material appears in files that would be published.
import {readdirSync,readFileSync,statSync} from 'node:fs';import {join} from 'node:path';
const bad=[/Attachment_A/i,/Tender\s*R\d/i,/Resorts World Sentosa[^\n]{0,40}(confidential|tender)/i,/\bRWS_GRMS\b/];
let fail=0;(function walk(d){for(const f of readdirSync(d)){if(['.git','node_modules','internal','tests','scripts'].includes(f))continue;const p=join(d,f);if(statSync(p).isDirectory())walk(p);else if(/\.(html|js|json|css|md)$/.test(f)){const t=readFileSync(p,'utf8');for(const r of bad)if(r.test(t)){console.error('CONFIDENTIAL PATTERN',r,p);fail=1}}}})('.');
process.exit(fail);
