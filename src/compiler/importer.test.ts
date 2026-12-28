import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mergeImportedFiles,
  parseProjectImportBundle,
  resolveImportedFilePath,
} from './importer';

test('resolveImportedFilePath places Kotlin, Java, XML, Manifest, and Gradle files accurately', () => {
  const kt = resolveImportedFilePath(
    'ProfileActivity.kt',
    'package com.myorg.profile\nclass ProfileActivity {}',
    'com.example.counter'
  );
  assert.equal(kt.path, 'app/src/main/java/com/myorg/profile/ProfileActivity.kt');
  assert.equal(kt.language, 'kotlin');

  const manifest = resolveImportedFilePath('AndroidManifest.xml', '<manifest/>', 'com.example.counter');
  assert.equal(manifest.path, 'app/src/main/AndroidManifest.xml');

  const strings = resolveImportedFilePath(
    'strings.xml',
    '<resources><string name="hi">Hi</string></resources>',
    'com.example.counter'
  );
  assert.equal(strings.path, 'app/src/main/res/values/strings.xml');

  const menu = resolveImportedFilePath('tabs.xml', '<menu></menu>', 'com.example.counter');
  assert.equal(menu.path, 'app/src/main/res/menu/tabs.xml');

  const layout = resolveImportedFilePath(
    'activity_profile.xml',
    '<LinearLayout></LinearLayout>',
    'com.example.counter'
  );
  assert.equal(layout.path, 'app/src/main/res/layout/activity_profile.xml');

  const javaNoPkg = resolveImportedFilePath('Helper.java', 'public class Helper {}', 'com.example.app');
  assert.equal(javaNoPkg.path, 'app/src/main/java/com/example/app/Helper.java');
  assert.equal(javaNoPkg.language, 'java');
});

test('parseProjectImportBundle restores valid exported JSON project bundles and rejects invalid JSON', () => {
  const bundle = JSON.stringify({
    appName: 'RestoredApp',
    packageName: 'com.restored.demo',
    files: [
      {
        path: 'app/src/main/java/com/restored/demo/MainActivity.kt',
        content: 'package com.restored.demo\nclass MainActivity {}',
        language: 'kotlin',
      },
    ],
  });
  const parsed = parseProjectImportBundle('restored-android-project.json', bundle);
  assert.ok(parsed);
  assert.equal(parsed.appName, 'RestoredApp');
  assert.equal(parsed.files.length, 1);

  assert.equal(parseProjectImportBundle('bad.json', '{not valid'), null);
  assert.equal(parseProjectImportBundle('notes.txt', bundle), null);
});

test('mergeImportedFiles replaces existing matching paths and appends new files', () => {
  const existing = [
    { path: 'app/src/main/res/values/strings.xml', content: 'old', language: 'xml' as const },
  ];
  const merged = mergeImportedFiles(existing, [
    { path: 'app/src/main/res/values/strings.xml', content: 'new', language: 'xml' as const },
    { path: 'app/src/main/res/layout/extra.xml', content: '<LinearLayout/>', language: 'xml' as const },
  ]);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].content, 'new');
  assert.equal(merged[1].path, 'app/src/main/res/layout/extra.xml');
});
