import test from 'node:test';
import assert from 'node:assert/strict';
import { formatCode } from './formatter';

test('formats unindented Kotlin code with 4-space brace indentation', () => {
  const messy = `package com.example.app

class MainActivity {
fun onCreate() {
val label = "{not a brace}"
if (label.isNotEmpty()) {
println(label)
}
}
}`;
  const formatted = formatCode(messy, 'kotlin');
  assert.equal(
    formatted,
    `package com.example.app

class MainActivity {
    fun onCreate() {
        val label = "{not a brace}"
        if (label.isNotEmpty()) {
            println(label)
        }
    }
}
`
  );
});

test('formats minified and messy Android XML layouts cleanly', () => {
  const messy = `<?xml version="1.0" encoding="utf-8"?><LinearLayout xmlns:android="http://schemas.android.com/apk/res/android" android:layout_width="match_parent" android:layout_height="match_parent"><TextView android:id="@+id/tv_hi" android:layout_width="wrap_content" android:layout_height="wrap_content" android:text="Hello" /></LinearLayout>`;
  const formatted = formatCode(messy, 'xml');
  assert.equal(
    formatted,
    `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android" android:layout_width="match_parent" android:layout_height="match_parent">
    <TextView android:id="@+id/tv_hi" android:layout_width="wrap_content" android:layout_height="wrap_content" android:text="Hello" />
</LinearLayout>
`
  );
});

test('keeps multi-line XML attributes indented under opening tag', () => {
  const xml = `<LinearLayout
android:layout_width="match_parent"
android:layout_height="match_parent">
<TextView
android:layout_width="wrap_content"
android:layout_height="wrap_content" />
</LinearLayout>`;
  const formatted = formatCode(xml, 'xml');
  assert.equal(
    formatted,
    `<LinearLayout
    android:layout_width="match_parent"
    android:layout_height="match_parent">
    <TextView
        android:layout_width="wrap_content"
        android:layout_height="wrap_content" />
</LinearLayout>
`
  );
});
