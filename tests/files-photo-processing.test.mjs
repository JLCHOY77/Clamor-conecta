import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile, rm } from 'node:fs/promises';
import { build } from 'esbuild';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sharp from 'sharp';

test('fotos: validación, recodificación y límite de almacenamiento', async t => {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const target = new URL(`.files-photo-${process.pid}.mjs`, import.meta.url);
  const built = await build({ entryPoints: [root + 'lib/server/photo-processing.ts'], bundle: true, write: false, format: 'esm', platform: 'node', packages: 'external' });
  await writeFile(target, built.outputFiles[0].text);
  t.after(() => rm(target, { force: true }));
  const { processPhoto, MAX_PHOTO_INPUT, MAX_PHOTO_STORED } = await import(pathToFileURL(fileURLToPath(target)).href);

  await t.test('admite los tres formatos reales y guarda una imagen decodificable', async () => {
    for (const [ext, mime] of [['jpg', 'image/jpeg'], ['png', 'image/png'], ['webp', 'image/webp']]) {
      const source = await readFile(new URL(`fixtures/valid.${ext}`, import.meta.url));
      const result = await processPhoto(source);
      assert.equal(result.contentType, mime);
      assert.ok(result.bytes.length <= MAX_PHOTO_STORED);
      assert.ok((await sharp(result.bytes).metadata()).width > 0);
    }
  });
  await t.test('elimina metadatos EXIF en lugar de conservar datos de cámara', async () => {
    const source = await sharp({create:{width:60,height:40,channels:3,background:'#bb2222'}}).jpeg().withExif({IFD0:{Copyright:'private metadata'}}).toBuffer();
    assert.ok((await sharp(source).metadata()).exif);
    const result = await processPhoto(source);
    assert.equal((await sharp(result.bytes).metadata()).exif, undefined);
  });
  await t.test('rechaza falsos, truncados, animados, tamaño y dimensiones excesivas', async () => {
    const original = await readFile(new URL('fixtures/valid.jpg', import.meta.url));
    for (const source of [Buffer.from('not an image'), original.subarray(0,20), Buffer.alloc(MAX_PHOTO_INPUT+1), Buffer.alloc(0)]) {
      await assert.rejects(processPhoto(source));
    }
    const wide = await sharp({create:{width:4097,height:2,channels:3,background:'#ffffff'}}).png().toBuffer();
    await assert.rejects(processPhoto(wide));
    const gif = await sharp({create:{width:1,height:1,channels:3,background:'#ffffff'}}).gif().toBuffer();
    await assert.rejects(processPhoto(gif));
  });
  await t.test('reduce imagen compleja hasta el máximo de 400 KiB', async () => {
    let seed=42;
    const noise=Buffer.alloc(1500*1500*3);
    for(let i=0;i<noise.length;i++){seed=(seed*1664525+1013904223)>>>0;noise[i]=seed>>>24;}
    const source=await sharp(noise,{raw:{width:1500,height:1500,channels:3}}).jpeg({quality:95}).toBuffer();
    assert.ok(source.length>MAX_PHOTO_STORED);
    const result=await processPhoto(source);
    assert.ok(result.bytes.length<=MAX_PHOTO_STORED);
    const meta=await sharp(result.bytes).metadata();
    assert.ok(meta.width<=1500&&meta.width>0);
  });
});
