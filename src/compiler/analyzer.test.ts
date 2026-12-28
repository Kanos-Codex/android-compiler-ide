import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeProject,
  applyQuickFix,
  buildResourceIndex,
} from './analyzer';
import { generateProjectFromTemplate, PROJECT_TEMPLATES } from './templates';
import { runAndroidBuild, parseLayoutXml } from './builder';

test('Empty Activity template generates clean zero-error Kotlin and Java projects', () => {
  const ktProject = generateProjectFromTemplate('empty-activity', {
    appName: 'MyCounter',
    packageName: 'com.acme.counter',
    language: 'kotlin',
  });
  assert.equal(ktProject.files.some((f) => f.path.endsWith('MainActivity.kt')), true);
  const ktBuild = runAndroidBuild(ktProject.files);
  assert.equal(ktBuild.errorCount, 0, `Expected 0 errors, got: ${ktBuild.diagnostics.map((d) => `${d.code}:${d.message}`).join(', ')}`);
  assert.equal(ktBuild.success, true);

  const javaProject = generateProjectFromTemplate('empty-activity', {
    appName: 'MyCounter',
    packageName: 'com.acme.counter',
    language: 'java',
  });
  assert.equal(javaProject.files.some((f) => f.path.endsWith('MainActivity.java')), true);
  const javaBuild = runAndroidBuild(javaProject.files);
  assert.equal(javaBuild.errorCount, 0, `Expected 0 errors in Java, got: ${javaBuild.diagnostics.map((d) => `${d.code}:${d.message}`).join(', ')}`);
});

test('Bottom Navigation and Master-Detail templates compile cleanly with expected structure', () => {
  assert.equal(PROJECT_TEMPLATES.some((t) => t.id === 'empty-activity'), true);
  assert.equal(PROJECT_TEMPLATES.some((t) => t.id === 'bottom-navigation'), true);
  assert.equal(PROJECT_TEMPLATES.some((t) => t.id === 'master-detail'), true);

  const bottomNav = generateProjectFromTemplate('bottom-navigation', {
    appName: 'NavApp',
    packageName: 'com.demo.nav',
    language: 'kotlin',
  });
  assert.equal(bottomNav.files.some((f) => f.path.endsWith('bottom_nav_menu.xml')), true);
  assert.equal(bottomNav.files.some((f) => f.path.endsWith('HomeFragment.kt')), true);
  assert.equal(bottomNav.files.some((f) => f.path.endsWith('DashboardFragment.kt')), true);
  assert.equal(bottomNav.files.some((f) => f.path.endsWith('NotificationsFragment.kt')), true);
  const bnBuild = runAndroidBuild(bottomNav.files);
  assert.equal(bnBuild.errorCount, 0, `BottomNav errors: ${bnBuild.diagnostics.map((d) => `${d.filePath}:${d.code}:${d.message}`).join('; ')}`);

  const md = generateProjectFromTemplate('master-detail', {
    appName: 'Catalog',
    packageName: 'com.demo.catalog',
    language: 'kotlin',
  });
  assert.equal(md.files.some((f) => f.path.endsWith('ItemListActivity.kt')), true);
  assert.equal(md.files.some((f) => f.path.endsWith('ItemDetailActivity.kt')), true);
  const mdBuild = runAndroidBuild(md.files);
  assert.equal(mdBuild.errorCount, 0, `MasterDetail errors: ${mdBuild.diagnostics.map((d) => `${d.filePath}:${d.code}:${d.message}`).join('; ')}`);
  assert.equal(mdBuild.warningCount, 0, `MasterDetail warnings: ${mdBuild.diagnostics.map((d) => `${d.filePath}:${d.code}:${d.message}`).join('; ')}`);
});

test('Error demo detects unresolved reference, missing import, missing XML layout_width, val reassignment, and manifest exported', () => {
  const demo = generateProjectFromTemplate('error-demo');
  const { diagnostics } = analyzeProject(demo.files);
  const codes = new Set(diagnostics.map((d) => d.code));

  assert.equal(codes.has('MISSING_IMPORT'), true);
  assert.equal(codes.has('UNRESOLVED_RESOURCE'), true);
  assert.equal(codes.has('UNRESOLVED_REFERENCE'), true);
  assert.equal(codes.has('VAL_REASSIGNMENT'), true);
  assert.equal(codes.has('MISSING_SUPER_CALL'), true);
  assert.equal(codes.has('MISSING_LAYOUT_ATTR'), true);
  assert.equal(codes.has('MANIFEST_MISSING_EXPORTED'), true);
  assert.equal(codes.has('INVALID_COLOR'), true);
});

test('Quick fix patches missing XML layout_width and resolves error immediately', () => {
  const demo = generateProjectFromTemplate('error-demo');
  const before = analyzeProject(demo.files).diagnostics.find((d) => d.code === 'MISSING_LAYOUT_ATTR');
  assert.ok(before, 'Expected MISSING_LAYOUT_ATTR diagnostic');
  assert.ok(before.quickFixes.length > 0, 'Expected quick fix for missing layout_width');

  const patchedFiles = applyQuickFix(demo.files, before.filePath, before.quickFixes[0]);
  const afterMissing = analyzeProject(patchedFiles).diagnostics.filter((d) => d.code === 'MISSING_LAYOUT_ATTR');
  assert.equal(afterMissing.length, 0);
});

test('Cross-file quick fix adds missing string resource to strings.xml', () => {
  const demo = generateProjectFromTemplate('error-demo');
  const missingStr = analyzeProject(demo.files).diagnostics.find(
    (d) => d.code === 'UNRESOLVED_RESOURCE' && d.message.includes('@string/missing_title')
  );
  assert.ok(missingStr);
  const addFix = missingStr.quickFixes.find((q) => q.label.includes('strings.xml'));
  assert.ok(addFix);

  const patched = applyQuickFix(demo.files, missingStr.filePath, addFix);
  const idx = buildResourceIndex(patched);
  assert.equal(idx.strings.has('missing_title'), true);
});

test('XML layout parser builds nested tree cleanly', () => {
  const proj = generateProjectFromTemplate('empty-activity');
  const layout = proj.files.find((f) => f.path.endsWith('activity_main.xml'));
  assert.ok(layout);
  const tree = parseLayoutXml(layout.content);
  assert.ok(tree);
  assert.equal(tree.tag, 'LinearLayout');
  assert.equal(tree.children.length >= 4, true);
});
