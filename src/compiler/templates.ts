import {
  FileLanguage,
  GeneratedProject,
  ProjectFile,
  ProjectTemplate,
  TemplateId,
  TemplateLanguage,
} from './types';

export const PROJECT_TEMPLATES: ProjectTemplate[] = [
  {
    id: 'empty-activity',
    name: 'Empty Activity',
    tagline: 'Single-screen starter layout',
    description:
      'Clean Android project with a single AppCompatActivity, Constraint/Linear XML layout, interactive counter action, and Gradle Kotlin DSL config.',
    category: 'Starter',
    supportedLanguages: ['kotlin', 'java'],
    defaultLanguage: 'kotlin',
    defaultAppName: 'CounterApp',
    defaultPackage: 'com.example.counter',
    minSdk: 24,
    fileCount: 6,
    highlights: ['MainActivity', 'Interactive XML layout', 'Resource table'],
  },
  {
    id: 'bottom-navigation',
    name: 'Bottom Navigation',
    tagline: 'Three-tab navigation bar',
    description:
      'Standard mobile navigation scaffold with Home, Dashboard, and Notifications fragments, bottom menu XML, and live tab switching in preview.',
    category: 'Navigation',
    supportedLanguages: ['kotlin', 'java'],
    defaultLanguage: 'kotlin',
    defaultAppName: 'PulseNav',
    defaultPackage: 'com.example.pulsenav',
    minSdk: 24,
    fileCount: 12,
    highlights: ['3 Fragment views', 'bottom_nav_menu.xml', 'Tab state wiring'],
  },
  {
    id: 'master-detail',
    name: 'Master-Detail Flow',
    tagline: 'List view paired with detail screen',
    description:
      'Multi-activity list-to-detail flow using a structured dataset, clickable list items, Intent navigation, and full detail layout preview.',
    category: 'Responsive',
    supportedLanguages: ['kotlin', 'java'],
    defaultLanguage: 'kotlin',
    defaultAppName: 'FieldCatalog',
    defaultPackage: 'com.example.catalog',
    minSdk: 24,
    fileCount: 9,
    highlights: ['ItemListActivity', 'ItemDetailActivity', 'Intent extras'],
  },
  {
    id: 'error-demo',
    name: 'Error Diagnostics Demo',
    tagline: 'Sample bugs for live checker',
    description:
      'Pre-seeded project with unresolved references, missing imports, missing XML layout attributes, and manifest warnings to inspect squiggly highlights and quick fixes.',
    category: 'Diagnostics',
    supportedLanguages: ['kotlin'],
    defaultLanguage: 'kotlin',
    defaultAppName: 'DebugSandbox',
    defaultPackage: 'com.example.debugdemo',
    minSdk: 24,
    fileCount: 6,
    highlights: ['Unresolved symbols', 'Missing XML attrs', 'One-click fixes'],
  },
];

export function detectFileLanguage(path: string): FileLanguage {
  const lower = path.toLowerCase();
  if (lower.endsWith('.kt') && !lower.endsWith('.gradle.kts')) return 'kotlin';
  if (lower.endsWith('.java')) return 'java';
  if (lower.endsWith('.xml')) return 'xml';
  if (lower.endsWith('.gradle.kts') || lower.endsWith('.gradle')) return 'gradle';
  return 'kotlin';
}

export function sanitizePackageName(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_.]/g, '')
    .replace(/\.{2,}/g, '.')
    .replace(/^\.+|\.+$/g, '');
  if (!cleaned) return 'com.example.app';
  const segments = cleaned.split('.').map((s) => s.replace(/^[0-9]+/, 'app') || 'app');
  return segments.length >= 2 ? segments.join('.') : `com.example.${segments[0]}`;
}

export function sanitizeAppName(raw: string): string {
  const cleaned = raw.trim().replace(/[<>&"]/g, '');
  return cleaned || 'MyAndroidApp';
}

export function isValidPackageName(pkg: string): boolean {
  return /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(pkg.trim());
}

function pkgToPath(pkg: string): string {
  return pkg.replace(/\./g, '/');
}

function buildGradleKts(pkg: string): string {
  return `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "${pkg}"
    compileSdk = 35

    defaultConfig {
        applicationId = "${pkg}"
        minSdk = 24
        targetSdk = 35
        versionCode = 1
        versionName = "1.0"
    }

    buildFeatures {
        viewBinding = true
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("com.google.android.material:material:1.12.0")
    implementation("androidx.constraintlayout:constraintlayout:2.2.0")
}
`;
}

function colorsXml(): string {
  return `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="brand_primary">#059669</color>
    <color name="brand_primary_dark">#047857</color>
    <color name="brand_accent">#4F46E5</color>
    <color name="surface_bg">#F8FAFC</color>
    <color name="surface_card">#FFFFFF</color>
    <color name="text_primary">#0F172A</color>
    <color name="text_secondary">#475569</color>
    <color name="divider_line">#E2E8F0</color>
    <color name="white">#FFFFFF</color>
</resources>
`;
}

function buildEmptyActivity(
  appName: string,
  pkg: string,
  language: TemplateLanguage
): ProjectFile[] {
  const dir = `app/src/main/java/${pkgToPath(pkg)}`;
  const mainFile: ProjectFile =
    language === 'kotlin'
      ? {
          path: `${dir}/MainActivity.kt`,
          language: 'kotlin',
          content: `package ${pkg}

import android.os.Bundle
import android.util.Log
import android.widget.Button
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity

class MainActivity : AppCompatActivity() {

    private var tapCount = 0

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        val counterText = findViewById<TextView>(R.id.tv_counter)
        val incrementBtn = findViewById<Button>(R.id.btn_increment)
        val resetBtn = findViewById<Button>(R.id.btn_reset)

        counterText.text = getString(R.string.counter_label, tapCount)
        Log.d("MainActivity", "Initialized ${appName}")

        incrementBtn.setOnClickListener {
            tapCount += 1
            counterText.text = "Taps: $tapCount"
            Log.i("MainActivity", "Counter incremented to $tapCount")
            if (tapCount % 5 == 0) {
                Toast.makeText(this, "Milestone: $tapCount taps", Toast.LENGTH_SHORT).show()
            }
        }

        resetBtn.setOnClickListener {
            tapCount = 0
            counterText.text = "Taps: 0"
            Toast.makeText(this, "Counter reset", Toast.LENGTH_SHORT).show()
        }
    }
}
`,
        }
      : {
          path: `${dir}/MainActivity.java`,
          language: 'java',
          content: `package ${pkg};

import android.os.Bundle;
import android.util.Log;
import android.widget.Button;
import android.widget.TextView;
import android.widget.Toast;
import androidx.appcompat.app.AppCompatActivity;

public class MainActivity extends AppCompatActivity {

    private int tapCount = 0;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);

        TextView counterText = findViewById(R.id.tv_counter);
        Button incrementBtn = findViewById(R.id.btn_increment);
        Button resetBtn = findViewById(R.id.btn_reset);

        counterText.setText("Taps: " + tapCount);
        Log.d("MainActivity", "Initialized ${appName}");

        incrementBtn.setOnClickListener(view -> {
            tapCount += 1;
            counterText.setText("Taps: " + tapCount);
            Log.i("MainActivity", "Counter incremented to " + tapCount);
        });

        resetBtn.setOnClickListener(view -> {
            tapCount = 0;
            counterText.setText("Taps: 0");
            Toast.makeText(this, "Counter reset", Toast.LENGTH_SHORT).show();
        });
    }
}
`,
        };

  return [
    mainFile,
    {
      path: 'app/src/main/res/layout/activity_main.xml',
      language: 'xml',
      content: `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:orientation="vertical"
    android:gravity="center"
    android:padding="24dp"
    android:background="@color/surface_bg">

    <TextView
        android:id="@+id/tv_title"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:text="@string/app_name"
        android:textColor="@color/text_primary"
        android:textSize="24sp"
        android:textStyle="bold" />

    <TextView
        android:id="@+id/tv_subtitle"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_marginTop="8dp"
        android:text="@string/welcome_subtitle"
        android:textColor="@color/text_secondary"
        android:textSize="14sp" />

    <TextView
        android:id="@+id/tv_counter"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_marginTop="28dp"
        android:layout_marginBottom="20dp"
        android:text="@string/counter_initial"
        android:textColor="@color/brand_primary"
        android:textSize="32sp"
        android:textStyle="bold" />

    <Button
        android:id="@+id/btn_increment"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:text="@string/action_increment"
        android:backgroundTint="@color/brand_primary"
        android:textColor="@color/white" />

    <Button
        android:id="@+id/btn_reset"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginTop="10dp"
        android:text="@string/action_reset"
        android:backgroundTint="@color/surface_card"
        android:textColor="@color/text_primary" />

</LinearLayout>
`,
    },
    {
      path: 'app/src/main/res/values/strings.xml',
      language: 'xml',
      content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">${appName}</string>
    <string name="welcome_subtitle">Ready to build and inspect in real time</string>
    <string name="counter_label">Taps: %1$d</string>
    <string name="counter_initial">Taps: 0</string>
    <string name="action_increment">Increment Counter</string>
    <string name="action_reset">Reset</string>
</resources>
`,
    },
    {
      path: 'app/src/main/res/values/colors.xml',
      language: 'xml',
      content: colorsXml(),
    },
    {
      path: 'app/src/main/AndroidManifest.xml',
      language: 'xml',
      content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <application
        android:allowBackup="true"
        android:label="@string/app_name"
        android:supportsRtl="true"
        android:theme="@style/Theme.MaterialComponents.DayNight.NoActionBar">

        <activity
            android:name=".MainActivity"
            android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>

    </application>

</manifest>
`,
    },
    {
      path: 'app/build.gradle.kts',
      language: 'gradle',
      content: buildGradleKts(pkg),
    },
  ];
}

function buildBottomNavigation(
  appName: string,
  pkg: string,
  language: TemplateLanguage
): ProjectFile[] {
  const dir = `app/src/main/java/${pkgToPath(pkg)}`;
  const ext = language === 'kotlin' ? 'kt' : 'java';

  const mainActivity: ProjectFile =
    language === 'kotlin'
      ? {
          path: `${dir}/MainActivity.kt`,
          language: 'kotlin',
          content: `package ${pkg}

import android.os.Bundle
import android.util.Log
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import com.google.android.material.bottomnavigation.BottomNavigationView

class MainActivity : AppCompatActivity() {

    private var activeDestination = "home"

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        val navView = findViewById<BottomNavigationView>(R.id.bottom_navigation)
        Log.d("MainActivity", "${appName} mounted with Bottom Navigation")

        navView.setOnItemSelectedListener { item ->
            when (item.itemId) {
                R.id.navigation_home -> {
                    activeDestination = "home"
                    Toast.makeText(this, "Opened Home", Toast.LENGTH_SHORT).show()
                    true
                }
                R.id.navigation_dashboard -> {
                    activeDestination = "dashboard"
                    Log.i("MainActivity", "Switched to Dashboard")
                    true
                }
                R.id.navigation_notifications -> {
                    activeDestination = "notifications"
                    Log.i("MainActivity", "Switched to Notifications")
                    true
                }
                else -> false
            }
        }
    }
}
`,
        }
      : {
          path: `${dir}/MainActivity.java`,
          language: 'java',
          content: `package ${pkg};

import android.os.Bundle;
import android.util.Log;
import androidx.appcompat.app.AppCompatActivity;
import com.google.android.material.bottomnavigation.BottomNavigationView;

public class MainActivity extends AppCompatActivity {

    private String activeDestination = "home";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);

        BottomNavigationView navView = findViewById(R.id.bottom_navigation);
        Log.d("MainActivity", "${appName} mounted with Bottom Navigation");

        navView.setOnItemSelectedListener(item -> {
            int itemId = item.getItemId();
            if (itemId == R.id.navigation_home) {
                activeDestination = "home";
                return true;
            } else if (itemId == R.id.navigation_dashboard) {
                activeDestination = "dashboard";
                return true;
            } else if (itemId == R.id.navigation_notifications) {
                activeDestination = "notifications";
                return true;
            }
            return false;
        });
    }
}
`,
        };

  const makeFragment = (name: string, layout: string, label: string): ProjectFile =>
    language === 'kotlin'
      ? {
          path: `${dir}/ui/${name}.kt`,
          language: 'kotlin',
          content: `package ${pkg}.ui

import android.os.Bundle
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import androidx.fragment.app.Fragment
import ${pkg}.R

class ${name} : Fragment() {

    override fun onCreateView(
        inflater: LayoutInflater,
        container: ViewGroup?,
        savedInstanceState: Bundle?
    ): View? {
        return inflater.inflate(R.layout.${layout}, container, false)
    }

    fun destinationTitle(): String {
        return "${label}"
    }
}
`,
        }
      : {
          path: `${dir}/ui/${name}.java`,
          language: 'java',
          content: `package ${pkg}.ui;

import android.os.Bundle;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import androidx.fragment.app.Fragment;
import ${pkg}.R;

public class ${name} extends Fragment {

    @Override
    public View onCreateView(LayoutInflater inflater, ViewGroup container, Bundle savedInstanceState) {
        return inflater.inflate(R.layout.${layout}, container, false);
    }

    public String destinationTitle() {
        return "${label}";
    }
}
`,
        };

  return [
    mainActivity,
    makeFragment('HomeFragment', 'fragment_home', 'Home'),
    makeFragment('DashboardFragment', 'fragment_dashboard', 'Dashboard'),
    makeFragment('NotificationsFragment', 'fragment_notifications', 'Notifications'),
    {
      path: 'app/src/main/res/layout/activity_main.xml',
      language: 'xml',
      content: `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:app="http://schemas.android.com/apk/res-auto"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:orientation="vertical"
    android:background="@color/surface_bg">

    <FrameLayout
        android:id="@+id/nav_host_container"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_weight="1" />

    <com.google.android.material.bottomnavigation.BottomNavigationView
        android:id="@+id/bottom_navigation"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:background="@color/surface_card"
        app:menu="@menu/bottom_nav_menu" />

</LinearLayout>
`,
    },
    {
      path: 'app/src/main/res/layout/fragment_home.xml',
      language: 'xml',
      content: `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:orientation="vertical"
    android:padding="20dp"
    android:background="@color/surface_bg">

    <TextView
        android:id="@+id/tv_home_title"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:text="@string/title_home"
        android:textColor="@color/text_primary"
        android:textSize="22sp"
        android:textStyle="bold" />

    <TextView
        android:id="@+id/tv_home_body"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginTop="8dp"
        android:text="@string/home_summary"
        android:textColor="@color/text_secondary"
        android:textSize="14sp" />

    <Button
        android:id="@+id/btn_home_action"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_marginTop="20dp"
        android:text="@string/home_action"
        android:backgroundTint="@color/brand_primary"
        android:textColor="@color/white" />

</LinearLayout>
`,
    },
    {
      path: 'app/src/main/res/layout/fragment_dashboard.xml',
      language: 'xml',
      content: `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:orientation="vertical"
    android:padding="20dp"
    android:background="@color/surface_bg">

    <TextView
        android:id="@+id/tv_dashboard_title"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:text="@string/title_dashboard"
        android:textColor="@color/text_primary"
        android:textSize="22sp"
        android:textStyle="bold" />

    <TextView
        android:id="@+id/tv_dashboard_metric"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginTop="12dp"
        android:text="@string/dashboard_summary"
        android:textColor="@color/text_secondary"
        android:textSize="14sp" />

</LinearLayout>
`,
    },
    {
      path: 'app/src/main/res/layout/fragment_notifications.xml',
      language: 'xml',
      content: `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:orientation="vertical"
    android:padding="20dp"
    android:background="@color/surface_bg">

    <TextView
        android:id="@+id/tv_notifications_title"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:text="@string/title_notifications"
        android:textColor="@color/text_primary"
        android:textSize="22sp"
        android:textStyle="bold" />

    <TextView
        android:id="@+id/tv_notifications_empty"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginTop="12dp"
        android:text="@string/notifications_summary"
        android:textColor="@color/text_secondary"
        android:textSize="14sp" />

</LinearLayout>
`,
    },
    {
      path: 'app/src/main/res/menu/bottom_nav_menu.xml',
      language: 'xml',
      content: `<?xml version="1.0" encoding="utf-8"?>
<menu xmlns:android="http://schemas.android.com/apk/res/android">

    <item
        android:id="@+id/navigation_home"
        android:title="@string/title_home" />

    <item
        android:id="@+id/navigation_dashboard"
        android:title="@string/title_dashboard" />

    <item
        android:id="@+id/navigation_notifications"
        android:title="@string/title_notifications" />

</menu>
`,
    },
    {
      path: 'app/src/main/res/values/strings.xml',
      language: 'xml',
      content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">${appName}</string>
    <string name="title_home">Home</string>
    <string name="title_dashboard">Dashboard</string>
    <string name="title_notifications">Alerts</string>
    <string name="home_summary">Overview of recent builds, pinned modules, and quick actions.</string>
    <string name="home_action">Sync Feed</string>
    <string name="dashboard_summary">3 active releases · 99.4% crash-free sessions over the last 7 days.</string>
    <string name="notifications_summary">No unread alerts. Build pipeline notifications appear here.</string>
</resources>
`,
    },
    {
      path: 'app/src/main/res/values/colors.xml',
      language: 'xml',
      content: colorsXml(),
    },
    {
      path: 'app/src/main/AndroidManifest.xml',
      language: 'xml',
      content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <application
        android:allowBackup="true"
        android:label="@string/app_name"
        android:supportsRtl="true"
        android:theme="@style/Theme.MaterialComponents.DayNight.NoActionBar">

        <activity
            android:name=".MainActivity"
            android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>

    </application>

</manifest>
`,
    },
    {
      path: 'app/build.gradle.kts',
      language: 'gradle',
      content: buildGradleKts(pkg),
    },
  ];
}

function buildMasterDetail(
  appName: string,
  pkg: string,
  language: TemplateLanguage
): ProjectFile[] {
  const dir = `app/src/main/java/${pkgToPath(pkg)}`;

  const listActivity: ProjectFile =
    language === 'kotlin'
      ? {
          path: `${dir}/ItemListActivity.kt`,
          language: 'kotlin',
          content: `package ${pkg}

import android.content.Intent
import android.os.Bundle
import android.util.Log
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity

class ItemListActivity : AppCompatActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_item_list)

        val headerView = findViewById<TextView>(R.id.tv_list_header)
        headerView.text = getString(R.string.list_heading)
        Log.d("ItemListActivity", "Loaded ${appName} master catalog")
    }

    fun openDetail(itemId: String) {
        val intent = Intent(this, ItemDetailActivity::class.java)
        intent.putExtra("item_id", itemId)
        startActivity(intent)
    }
}
`,
        }
      : {
          path: `${dir}/ItemListActivity.java`,
          language: 'java',
          content: `package ${pkg};

import android.content.Intent;
import android.os.Bundle;
import android.util.Log;
import android.widget.TextView;
import androidx.appcompat.app.AppCompatActivity;

public class ItemListActivity extends AppCompatActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_item_list);

        TextView headerView = findViewById(R.id.tv_list_header);
        headerView.setText(getString(R.string.list_heading));
        Log.d("ItemListActivity", "Loaded ${appName} master catalog");
    }

    public void openDetail(String itemId) {
        Intent intent = new Intent(this, ItemDetailActivity.class);
        intent.putExtra("item_id", itemId);
        startActivity(intent);
    }
}
`,
        };

  const detailActivity: ProjectFile =
    language === 'kotlin'
      ? {
          path: `${dir}/ItemDetailActivity.kt`,
          language: 'kotlin',
          content: `package ${pkg}

import android.os.Bundle
import android.widget.Button
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity

class ItemDetailActivity : AppCompatActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_item_detail)

        val titleView = findViewById<TextView>(R.id.tv_detail_title)
        val bodyView = findViewById<TextView>(R.id.tv_detail_body)
        val backButton = findViewById<Button>(R.id.btn_back_list)

        val itemId = intent.getStringExtra("item_id")
        titleView.text = itemId ?: "Item Detail"
        bodyView.text = getString(R.string.detail_placeholder)

        backButton.setOnClickListener {
            finish()
        }
    }
}
`,
        }
      : {
          path: `${dir}/ItemDetailActivity.java`,
          language: 'java',
          content: `package ${pkg};

import android.os.Bundle;
import android.widget.Button;
import android.widget.TextView;
import androidx.appcompat.app.AppCompatActivity;

public class ItemDetailActivity extends AppCompatActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_item_detail);

        TextView titleView = findViewById(R.id.tv_detail_title);
        TextView bodyView = findViewById(R.id.tv_detail_body);
        Button backButton = findViewById(R.id.btn_back_list);

        String itemId = getIntent().getStringExtra("item_id");
        titleView.setText(itemId != null ? itemId : "Item Detail");
        bodyView.setText(getString(R.string.detail_placeholder));

        backButton.setOnClickListener(view -> finish());
    }
}
`,
        };

  const dataSource: ProjectFile =
    language === 'kotlin'
      ? {
          path: `${dir}/CatalogData.kt`,
          language: 'kotlin',
          content: `package ${pkg}

data class CatalogItem(
    val id: String,
    val title: String,
    val summary: String
)

object CatalogData {
    val items = listOf(
        CatalogItem("1", "Sensor Module A1", "Ambient humidity and barometric readout unit"),
        CatalogItem("2", "Battery Pack B4", "LiFePO4 12V storage enclosure with BMS"),
        CatalogItem("3", "Telemetry Relay", "Low-power BLE gateway for field sync"),
        CatalogItem("4", "Enclosure Gasket", "IP67 silicone weatherproof perimeter seal")
    )
}
`,
        }
      : {
          path: `${dir}/CatalogData.java`,
          language: 'java',
          content: `package ${pkg};

public class CatalogData {
    public static final String[] ITEMS = new String[] {
        "Sensor Module A1",
        "Battery Pack B4",
        "Telemetry Relay",
        "Enclosure Gasket"
    };
}
`,
        };

  return [
    listActivity,
    detailActivity,
    dataSource,
    {
      path: 'app/src/main/res/layout/activity_item_list.xml',
      language: 'xml',
      content: `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:orientation="vertical"
    android:padding="16dp"
    android:background="@color/surface_bg">

    <TextView
        android:id="@+id/tv_list_header"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:text="@string/list_heading"
        android:textColor="@color/text_primary"
        android:textSize="22sp"
        android:textStyle="bold" />

    <TextView
        android:id="@+id/tv_list_hint"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_marginTop="4dp"
        android:text="@string/list_hint"
        android:textColor="@color/text_secondary"
        android:textSize="13sp" />

</LinearLayout>
`,
    },
    {
      path: 'app/src/main/res/layout/activity_item_detail.xml',
      language: 'xml',
      content: `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:orientation="vertical"
    android:padding="20dp"
    android:background="@color/surface_bg">

    <TextView
        android:id="@+id/tv_detail_title"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:text="@string/detail_title_default"
        android:textColor="@color/text_primary"
        android:textSize="22sp"
        android:textStyle="bold" />

    <TextView
        android:id="@+id/tv_detail_body"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginTop="12dp"
        android:text="@string/detail_placeholder"
        android:textColor="@color/text_secondary"
        android:textSize="14sp" />

    <Button
        android:id="@+id/btn_back_list"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_marginTop="24dp"
        android:text="@string/action_back"
        android:backgroundTint="@color/brand_primary"
        android:textColor="@color/white" />

</LinearLayout>
`,
    },
    {
      path: 'app/src/main/res/values/strings.xml',
      language: 'xml',
      content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">${appName}</string>
    <string name="list_heading">Field Catalog</string>
    <string name="list_hint">Select any item to open its detail view</string>
    <string name="detail_title_default">Selected Item</string>
    <string name="detail_placeholder">Specifications, serial history, and field notes.</string>
    <string name="action_back">Back to List</string>
</resources>
`,
    },
    {
      path: 'app/src/main/res/values/colors.xml',
      language: 'xml',
      content: colorsXml(),
    },
    {
      path: 'app/src/main/AndroidManifest.xml',
      language: 'xml',
      content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <application
        android:allowBackup="true"
        android:label="@string/app_name"
        android:supportsRtl="true"
        android:theme="@style/Theme.MaterialComponents.DayNight.NoActionBar">

        <activity
            android:name=".ItemListActivity"
            android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>

        <activity
            android:name=".ItemDetailActivity"
            android:exported="false" />

    </application>

</manifest>
`,
    },
    {
      path: 'app/build.gradle.kts',
      language: 'gradle',
      content: buildGradleKts(pkg),
    },
  ];
}

function buildErrorDemo(appName: string, pkg: string): ProjectFile[] {
  const dir = `app/src/main/java/${pkgToPath(pkg)}`;
  return [
    {
      path: `${dir}/MainActivity.kt`,
      language: 'kotlin',
      content: `package ${pkg}

import android.os.Bundle
import android.widget.Button
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity

class MainActivity : AppCompatActivity() {

    private val tapCount = 0

    override fun onCreate(savedInstanceState: Bundle?) {
        setContentView(R.layout.activity_main)

        val counterText = findViewById<TextView>(R.id.tv_counter)
        val submitBtn = findViewById<Button>(R.id.btn_missing_id)

        submitBtn.setOnClickListener {
            tapCount = tapCount + 1
            counterText.text = "Count: $tapCount"
            Toast.makeText(this, "Saved!", Toast.LENGTH_SHORT).show()
            updateBanner()
        }
    }
}
`,
    },
    {
      path: 'app/src/main/res/layout/activity_main.xml',
      language: 'xml',
      content: `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:orientation="vertical"
    android:padding="24dp"
    android:background="@color/surface_bg">

    <TextView
        android:id="@+id/tv_counter"
        android:layout_height="wrap_content"
        android:text="@string/missing_title"
        android:textColor="@color/text_primary"
        android:textSize="20dp" />

    <Button
        android:id="@+id/btn_save"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginTop="16dp"
        android:text="@string/action_save" />

</LinearLayout>
`,
    },
    {
      path: 'app/src/main/res/values/strings.xml',
      language: 'xml',
      content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">${appName}</string>
    <string name="action_save">Save Changes</string>
</resources>
`,
    },
    {
      path: 'app/src/main/res/values/colors.xml',
      language: 'xml',
      content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="surface_bg">#F8FAFC</color>
    <color name="text_primary">#0F172A</color>
    <color name="broken_hex">#GGGGGG</color>
</resources>
`,
    },
    {
      path: 'app/src/main/AndroidManifest.xml',
      language: 'xml',
      content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <application
        android:label="@string/app_name">

        <activity android:name=".MainActivity">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>

    </application>

</manifest>
`,
    },
    {
      path: 'app/build.gradle.kts',
      language: 'gradle',
      content: buildGradleKts(pkg),
    },
  ];
}

export function generateProjectFromTemplate(
  templateId: TemplateId,
  options?: {
    appName?: string;
    packageName?: string;
    language?: TemplateLanguage;
  }
): GeneratedProject {
  const meta =
    PROJECT_TEMPLATES.find((t) => t.id === templateId) ?? PROJECT_TEMPLATES[0];
  const appName = sanitizeAppName(options?.appName ?? meta.defaultAppName);
  const packageName = sanitizePackageName(
    options?.packageName ?? meta.defaultPackage
  );
  const language: TemplateLanguage = meta.supportedLanguages.includes(
    options?.language ?? meta.defaultLanguage
  )
    ? (options?.language ?? meta.defaultLanguage)
    : meta.defaultLanguage;

  let files: ProjectFile[];
  switch (templateId) {
    case 'bottom-navigation':
      files = buildBottomNavigation(appName, packageName, language);
      break;
    case 'master-detail':
      files = buildMasterDetail(appName, packageName, language);
      break;
    case 'error-demo':
      files = buildErrorDemo(appName, packageName);
      break;
    case 'empty-activity':
    default:
      files = buildEmptyActivity(appName, packageName, language);
      break;
  }

  return {
    templateId,
    appName,
    packageName,
    language,
    files,
  };
}

export const MASTER_DETAIL_ITEMS = [
  {
    id: '1',
    title: 'Sensor Module A1',
    subtitle: 'Environmental · Calibrated',
    category: 'Hardware',
    details:
      'Ambient humidity, temperature, and barometric pressure readout unit with I2C telemetry bus and low-drift MEMS die.',
    updatedAt: 'Updated 2h ago',
  },
  {
    id: '2',
    title: 'Battery Pack B4',
    subtitle: 'Power · 12V LiFePO4',
    category: 'Power',
    details:
      'Rechargeable 12V lithium iron phosphate enclosure featuring integrated cell balancing, thermal cutoff, and Coulomb counter.',
    updatedAt: 'Updated 5h ago',
  },
  {
    id: '3',
    title: 'Telemetry Relay',
    subtitle: 'Radio · BLE 5.3',
    category: 'Comms',
    details:
      'Ultra-low-power Bluetooth gateway bridging field diagnostics packets into offline mobile cache storage.',
    updatedAt: 'Updated 1d ago',
  },
  {
    id: '4',
    title: 'Enclosure Gasket',
    subtitle: 'Mechanical · IP67',
    category: 'Chassis',
    details:
      'Compression-molded silicone perimeter seal rated for dust ingress protection and 1-meter temporary immersion.',
    updatedAt: 'Updated 3d ago',
  },
];
