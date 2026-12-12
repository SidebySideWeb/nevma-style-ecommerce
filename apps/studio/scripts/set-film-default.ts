/**
 * One-shot: attach the shared edition film to siteSettings.pieceDefaults.filmDefault.
 * Run: npx sanity exec scripts/set-film-default.ts --with-user-token
 */
import { getCliClient } from 'sanity/cli';

const VIDEO_ID = 'file-e9e6319e571c14ee50e7e896f05eb224bab89472-mp4';
const CAPTIONS_ID = 'file-4278eb8a2563dc805555e0314fac1c2eaea779d0-vtt';

const client = getCliClient({ apiVersion: '2026-10-01' });

const filmDefault = {
  eyebrow: 'The art of the edition',
  title: 'One number, written by hand',
  text: '',
  caption: '[Film · muted, captions on]',
  video: {
    _type: 'file',
    asset: { _type: 'reference', _ref: VIDEO_ID },
  },
  captionsVtt: {
    _type: 'file',
    asset: { _type: 'reference', _ref: CAPTIONS_ID },
  },
};

await client
  .patch('siteSettings')
  .setIfMissing({ pieceDefaults: {} })
  .set({ 'pieceDefaults.filmDefault': filmDefault })
  .commit();

const check = await client.fetch(
  `*[_id == "siteSettings"][0].pieceDefaults.filmDefault{
    eyebrow, title, caption,
    "videoUrl": video.asset->url,
    "captionsUrl": captionsVtt.asset->url
  }`,
);
console.log(JSON.stringify(check, null, 2));
