'use strict';

/**
 * Merakit panduan server lokal: isi (*.body.html) + gaya bersama menjadi satu berkas
 * HTML mandiri, siap dicetak ke PDF oleh Chromium.
 *
 * Gaya ditanam, bukan ditautkan, supaya berkas HTML-nya bisa dipindah dan dibuka
 * di mana saja tanpa kehilangan tata letak.
 */

const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, '..', 'docs', 'panduan-lokal');
const nama = process.argv[2];
if (!nama) throw new Error('Usage: node tools/build-panduan.js <deck|runbook>');

const body = fs.readFileSync(path.join(DIR, nama + '.body.html'), 'utf8');
const gaya = fs.readFileSync(path.join(DIR, 'gaya.css'), 'utf8');

const judul = (body.match(/<!--\s*judul:\s*(.+?)\s*-->/) || [])[1] || 'Panduan survey form Digital';
const halaman = (body.match(/<!--\s*halaman:\s*(.+?)\s*-->/) || [])[1] || 'A4 portrait';

const html = '<!doctype html>\n<html lang="id">\n<head>\n<meta charset="utf-8">\n' +
  '<title>' + judul + '</title>\n<style>\n' + gaya +
  '\n@page { size: ' + halaman + '; margin: 0; }\n</style>\n</head>\n<body>\n' +
  body + '\n</body>\n</html>\n';

const keluar = path.join(DIR, nama + '.html');
fs.writeFileSync(keluar, html);
console.log('ditulis: docs/panduan-lokal/' + nama + '.html  (' + html.length + ' karakter)');
console.log('judul  : ' + judul);
console.log('halaman: ' + halaman);
