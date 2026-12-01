import test from 'node:test';
import assert from 'node:assert/strict';
import {
  categorizeFile,
  evaluatePasswordStrength,
  extractFileExtension,
  formatBytes,
} from './fileUtils';

test('extractFileExtension normalizes extensions properly', () => {
  assert.equal(extractFileExtension('rapport.PDF'), 'pdf');
  assert.equal(extractFileExtension('archive.tar.gz'), 'gz');
  assert.equal(extractFileExtension('README'), 'aucune');
});

test('categorizeFile maps every supported format into its vault category', () => {
  assert.equal(categorizeFile('photo.jpg'), 'images');
  assert.equal(categorizeFile('logo.svg'), 'images');
  assert.equal(categorizeFile('facture.pdf'), 'pdf');
  assert.equal(categorizeFile('contrat.docx'), 'office');
  assert.equal(categorizeFile('budget.xlsx'), 'office');
  assert.equal(categorizeFile('slides.pptx'), 'office');
  assert.equal(categorizeFile('notes.txt'), 'office');
  assert.equal(categorizeFile('sauvegarde.7z'), 'archives');
  assert.equal(categorizeFile('video.mp4'), 'others');
  assert.equal(categorizeFile('audio.mp3'), 'others');
  assert.equal(categorizeFile('binaire.exe'), 'others');
});

test('formatBytes formats French sizes accurately', () => {
  assert.equal(formatBytes(512), '512 o');
  assert.match(formatBytes(2048), /2,00 Ko/);
  assert.match(formatBytes(5 * 1024 * 1024), /5,00 Mo/);
});

test('evaluatePasswordStrength penalizes default 0000 and rewards strong passwords', () => {
  const weakDefault = evaluatePasswordStrength('0000');
  assert.equal(weakDefault.score, 0);
  assert.equal(weakDefault.label, 'Très faible');

  const strong = evaluatePasswordStrength('Coffre#Securise!2026');
  assert.equal(strong.score, 4);
  assert.equal(strong.label, 'Excellent');
  assert.equal(strong.checks.minLength, true);
  assert.equal(strong.checks.hasSpecial, true);
});
