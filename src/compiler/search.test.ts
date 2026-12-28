import test from 'node:test';
import assert from 'node:assert/strict';
import {
  findMatchesInText,
  replaceAllInText,
  replaceSingleMatch,
  searchProject,
} from './search';
import { ProjectFile } from './types';

test('findMatchesInText reports accurate 1-indexed line and column positions', () => {
  const text = `fun main() {\n    val btn = 1\n    val BTN = btn + 2\n}`;
  const insensitive = findMatchesInText(text, 'btn');
  assert.equal(insensitive.length, 3);
  assert.equal(insensitive[0].line, 2);
  assert.equal(insensitive[0].column, 9);
  assert.equal(insensitive[1].line, 3);

  const sensitive = findMatchesInText(text, 'btn', { caseSensitive: true });
  assert.equal(sensitive.length, 2);
});

test('searchProject groups matches across files and respects wholeWord', () => {
  const files: ProjectFile[] = [
    {
      path: 'app/src/main/java/com/example/MainActivity.kt',
      language: 'kotlin',
      content: 'val counter = 0\nval counterLabel = "ok"',
    },
    {
      path: 'app/src/main/res/layout/activity_main.xml',
      language: 'xml',
      content: '<TextView android:id="@+id/counter" />',
    },
  ];
  const groups = searchProject(files, 'counter', { wholeWord: true });
  assert.equal(groups.length, 2);
  assert.equal(groups[0].matches.length, 1);
  assert.equal(groups[1].matches.length, 1);
});

test('replaceAllInText and replaceSingleMatch update source accurately', () => {
  const source = 'val oldName = oldName + 1';
  const all = replaceAllInText(source, 'oldName', 'newName');
  assert.equal(all.count, 2);
  assert.equal(all.content, 'val newName = newName + 1');

  const matches = findMatchesInText(source, 'oldName');
  const single = replaceSingleMatch(source, matches[1], 'secondName');
  assert.equal(single, 'val oldName = secondName + 1');
});
